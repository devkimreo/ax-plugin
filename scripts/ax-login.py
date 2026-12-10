#!/usr/bin/env python3
"""회사 로그인(Cognito). 이메일·비밀번호를 한 번 입력하면 ~/.ax/credentials(권한 600)에 토큰을 저장하고,
만료가 가까우면 refresh 토큰으로 알아서 갱신한다. 비밀번호는 화면에 보이지 않게(getpass) 받고 저장하지 않는다.

사용:
  ax-login.py            로그인(브라우저가 열립니다. 회사 로그인 화면에서 로그인하면 끝. 토큰 저장)
  ax-login.py --password [이메일]   브라우저 없이 이메일·비밀번호로 로그인(시험 계정용)
  ax-login.py --token    유효한 ID 토큰을 출력(필요하면 갱신). 없으면 종료 코드 1
  ax-login.py --email    저장된 로그인 이메일을 출력
  ax-login.py --status   로그인 상태를 한글로 출력
설정값(region, client_id)은 .claude-plugin/config.json 에서 읽는다. 환경 변수 AX_REGION, AX_API_CLIENT_ID가 있으면 그것이 우선.
환경 변수 AX_API_TOKEN 이 있으면 --token 은 그 값을 그대로 낸다.
"""
import base64, getpass, hashlib, http.server, json, os, pathlib, secrets, sys, threading, time, urllib.error, urllib.parse, urllib.request, webbrowser

ROOT = pathlib.Path(__file__).resolve().parent.parent
CRED = pathlib.Path(os.environ.get("AX_CREDENTIALS", str(pathlib.Path.home() / ".ax" / "credentials")))
SKEW = 300  # 만료 5분 전이면 갱신


def config():
    try:
        return json.loads((ROOT / ".claude-plugin" / "config.json").read_text())
    except Exception:
        return {}


def settings():
    c = config()
    region = os.environ.get("AX_REGION") or c.get("region") or "ap-northeast-2"
    client = os.environ.get("AX_API_CLIENT_ID") or c.get("client_id") or ""
    return region, client


def cognito(target, body, region):
    req = urllib.request.Request(
        f"https://cognito-idp.{region}.amazonaws.com/", method="POST", data=json.dumps(body).encode(),
        headers={"Content-Type": "application/x-amz-json-1.1", "X-Amz-Target": "AWSCognitoIdentityProviderService." + target})
    try:
        return json.load(urllib.request.urlopen(req, timeout=15))
    except urllib.error.HTTPError as e:
        try:
            msg = json.load(e).get("message") or str(e)
        except Exception:
            msg = str(e)
        raise RuntimeError(msg)
    except Exception as e:
        raise RuntimeError("로그인 서버에 연결하지 못했습니다: %s" % e)


def jwt_exp(tok):
    try:
        p = tok.split(".")[1]
        p += "=" * (-len(p) % 4)
        return int(json.loads(base64.urlsafe_b64decode(p))["exp"])
    except Exception:
        return 0


def load():
    try:
        return json.loads(CRED.read_text())
    except Exception:
        return None


def save(data):
    CRED.parent.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(CRED.parent, 0o700)
    except OSError:
        pass
    tmp = CRED.with_suffix(".tmp")
    fd = os.open(str(tmp), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(data, f)
    os.replace(tmp, CRED)
    os.chmod(CRED, 0o600)


def store(result, email, old_refresh=None):
    id_token = result["IdToken"]
    save({"email": email, "id_token": id_token,
          "refresh_token": result.get("RefreshToken") or old_refresh,
          "expires_at": jwt_exp(id_token) or int(time.time()) + int(result.get("ExpiresIn", 3600))})


def login(email):
    region, client = settings()
    if not client:
        sys.exit("로그인 설정(client_id)이 비어 있습니다. 플랫폼 담당자에게 문의하세요.")
    if not email:
        email = input("회사 이메일: ").strip()
    pw = os.environ.get("AX_PASSWORD") or getpass.getpass("비밀번호(입력해도 화면에 보이지 않습니다): ")
    try:
        r = cognito("InitiateAuth", {"AuthFlow": "USER_PASSWORD_AUTH", "ClientId": client,
                                     "AuthParameters": {"USERNAME": email, "PASSWORD": pw}}, region)
        if r.get("ChallengeName") == "NEW_PASSWORD_REQUIRED":
            print("처음 로그인입니다. 새 비밀번호를 정해 주세요.")
            new = getpass.getpass("새 비밀번호: ")
            r = cognito("RespondToAuthChallenge", {"ChallengeName": "NEW_PASSWORD_REQUIRED", "ClientId": client,
                        "Session": r["Session"], "ChallengeResponses": {"USERNAME": email, "NEW_PASSWORD": new}}, region)
        if "AuthenticationResult" not in r:
            sys.exit("추가 인증이 필요한 계정입니다(%s). 플랫폼 담당자에게 문의하세요." % r.get("ChallengeName", "알 수 없음"))
        store(r["AuthenticationResult"], email)
    except RuntimeError as e:
        sys.exit("로그인 실패: %s" % e)
    print("로그인되었습니다: %s" % email, file=sys.stderr)


PORTS = (53682, 53683, 53684, 53685)  # 로그인 서버에 등록된 돌아올 주소(http://localhost:<포트>/callback)와 같아야 한다


def login_domain():
    return os.environ.get("AX_LOGIN_DOMAIN") or config().get("login_domain") or ""


def _b64url(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def browser_login():
    """브라우저로 로그인(인증 코드 + PKCE). 로그인 화면은 회사 로그인(슬랙 등)이다. 비밀번호를 이 프로그램이 받지 않는다."""
    region, client = settings()
    domain = login_domain().rstrip("/")
    if not (client and domain):
        sys.exit("로그인 설정이 비어 있습니다. 플랫폼 담당자에게 문의하세요.")
    result = {}

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            u = urllib.parse.urlparse(self.path)
            if u.path != "/callback":
                self.send_response(404); self.end_headers(); return
            q = urllib.parse.parse_qs(u.query)
            ok = "code" in q and q.get("state", [""])[0] == state
            if ok or (q.get("state", [""])[0] == state and "error" in q):   # state가 맞는 응답만 받는다(다른 요청은 무시하고 계속 기다림)
                result.update({k: v[0] for k, v in q.items()})
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers()
            msg = "로그인되었습니다. 이 창을 닫고 Claude Code로 돌아가세요." if ok else "로그인에 실패했습니다. Claude Code로 돌아가 다시 시도하세요."
            self.wfile.write(("<meta charset=utf-8><body style='font-family:sans-serif;padding:3em'><h2>%s</h2>" % msg).encode())

    server = None
    for port in PORTS:
        try:
            server = http.server.HTTPServer(("127.0.0.1", port), H)
            break
        except OSError:
            continue
    if server is None:
        sys.exit("로그인 창을 열 수 있는 포트가 모두 사용 중입니다. 다른 로그인 창을 닫고 다시 시도하세요.")
    redirect = "http://localhost:%d/callback" % port
    verifier = _b64url(secrets.token_bytes(48))
    challenge = _b64url(hashlib.sha256(verifier.encode()).digest())
    state = _b64url(secrets.token_bytes(16))
    q = {
        "response_type": "code", "client_id": client, "redirect_uri": redirect, "scope": "openid email profile",
        "state": state, "code_challenge": challenge, "code_challenge_method": "S256"}
    # 회사 로그인(rizz-sso)으로 바로 보낸다. 설정이 비어 있으면 Cognito 로그인 화면(시험 계정)이 열린다.
    idp = os.environ.get("AX_IDENTITY_PROVIDER") or config().get("identity_provider") or ""
    if idp:
        q["identity_provider"] = idp
    url = domain + "/oauth2/authorize?" + urllib.parse.urlencode(q)
    if os.environ.get("AX_LOGIN_NO_BROWSER"):
        # 브라우저를 열지 않는다: 주소만 알려 주고, 본인 계정이 로그인된 브라우저에서 열게 한다
        print("아래 주소를 본인 계정이 로그인된 브라우저에서 여세요(5분 안에). 로그인하면 자동으로 돌아옵니다.", file=sys.stderr)
        print("LOGIN_URL=" + url, file=sys.stderr)
    else:
        print("브라우저에서 회사 로그인 화면이 열립니다. 로그인하면 자동으로 돌아옵니다.", file=sys.stderr)
        if not webbrowser.open(url):
            print("브라우저가 열리지 않으면 아래 주소를 직접 열어 주세요:\n" + url, file=sys.stderr)
    server.timeout = 1
    t0 = time.time()
    while "code" not in result and "error" not in result and time.time() - t0 < 300:
        server.handle_request()
    server.server_close()
    if result.get("state") != state or "code" not in result:
        sys.exit("로그인이 끝나지 않았습니다(%s). 다시 시도하세요." % (result.get("error_description") or result.get("error") or "시간 초과"))
    body = urllib.parse.urlencode({"grant_type": "authorization_code", "client_id": client, "code": result["code"],
                                   "redirect_uri": redirect, "code_verifier": verifier}).encode()
    try:
        tok = json.load(urllib.request.urlopen(urllib.request.Request(
            domain + "/oauth2/token", data=body, headers={"Content-Type": "application/x-www-form-urlencoded"}), timeout=20))
    except Exception as e:
        sys.exit("로그인 확인에 실패했습니다: %s" % e)
    idt = tok["id_token"]
    try:
        p = idt.split(".")[1]; p += "=" * (-len(p) % 4)
        email = json.loads(base64.urlsafe_b64decode(p)).get("email", "")
    except Exception:
        email = ""
    store({"IdToken": idt, "RefreshToken": tok.get("refresh_token"), "ExpiresIn": tok.get("expires_in", 3600)}, email)
    print("로그인되었습니다: %s" % (email or "(이메일 없음)"), file=sys.stderr)


def valid_token():
    """유효한 ID 토큰을 돌려준다. 환경 변수 우선, 만료 임박이면 refresh로 갱신. 없으면 None."""
    env = os.environ.get("AX_API_TOKEN")
    if env:
        return env
    d = load()
    if not d or not d.get("id_token"):
        return None
    if d.get("expires_at", 0) - time.time() > SKEW:
        return d["id_token"]
    rt = d.get("refresh_token")
    region, client = settings()
    if not (rt and client):
        return None
    try:
        r = cognito("InitiateAuth", {"AuthFlow": "REFRESH_TOKEN_AUTH", "ClientId": client,
                                     "AuthParameters": {"REFRESH_TOKEN": rt}}, region)["AuthenticationResult"]
        store(r, d.get("email", ""), rt)
        return r["IdToken"]
    except Exception:
        return None


def main():
    a = sys.argv[1:]
    if a and a[0] == "--token":
        t = valid_token()
        if not t:
            sys.exit(1)
        print(t)
    elif a and a[0] == "--email":
        d = load()
        if not d or not d.get("email"):
            sys.exit(1)
        print(d["email"])
    elif a and a[0] == "--status":
        d = load()
        if valid_token() and d:
            print("로그인됨: %s" % d.get("email", "(알 수 없음)"))
        else:
            print("로그인이 필요합니다. ax-login을 실행하세요.")
            sys.exit(1)
    elif a and a[0] == "--password":
        login(a[1] if len(a) > 1 else "")
    elif os.environ.get("AX_PASSWORD"):
        login(a[0] if a else "")   # 환경 변수로 비밀번호를 준 경우(시험 자동화)는 브라우저 없이
    else:
        browser_login()


if __name__ == "__main__":
    main()
