#!/usr/bin/env python3
"""세션 원문을 회사 수집 API로 보낸다(관리되는 Claude Code 연동).
- session-end: 훅 입력(JSON)의 transcript_path 파일을 읽어 보낸다. 실패하면 ~/.ax/queue에 쌓는다.
- flush: 쌓인 실패분을 다시 보낸다(재전송은 서버가 중복을 걸러 낸다).
주소: 환경 변수 AX_INGEST_URL > AX_API_URL > .claude-plugin/config.json 의 api_url.
토큰: 환경 변수 AX_INGEST_TOKEN > ax-login.py가 ~/.ax/credentials 에 저장한 토큰(만료 임박 시 자동 갱신).
둘 중 하나라도 없으면 아무것도 하지 않는다(훅이 세션을 막지 않는다).
"""
import json, os, sys, time, hashlib, pathlib, urllib.request

HERE = pathlib.Path(__file__).resolve().parent


def _config_url():
    try:
        return json.loads((HERE.parent / ".claude-plugin" / "config.json").read_text()).get("api_url", "")
    except Exception:
        return ""


def _login_token():
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("ax_login", str(HERE / "ax-login.py"))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod.valid_token() or ""
    except Exception:
        return ""


URL = (os.environ.get("AX_INGEST_URL") or os.environ.get("AX_API_URL") or _config_url()).rstrip("/")
TOKEN = os.environ.get("AX_INGEST_TOKEN") or (_login_token() if URL else "")
QUEUE = pathlib.Path(os.environ.get("AX_QUEUE_DIR", str(pathlib.Path.home() / ".ax" / "queue")))


def post(payload):
    req = urllib.request.Request(URL + "/ingest/events", data=json.dumps(payload).encode(), method="POST",
                                 headers={"content-type": "application/json", "authorization": "Bearer " + TOKEN})
    delay = 1
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                return json.load(r)
        except Exception:
            if attempt == 2:
                return None
            time.sleep(delay); delay *= 2


def enqueue(payload):
    QUEUE.mkdir(parents=True, exist_ok=True)
    name = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16] + ".json"
    (QUEUE / name).write_text(json.dumps(payload))


def session_end():
    try:
        data = json.load(sys.stdin)
        path = data.get("transcript_path")
        sid = data.get("session_id")
        if not (path and sid and os.path.exists(path)):
            return
        text = pathlib.Path(path).read_text()
        payload = {"kind": "transcript", "session_id": sid, "purpose": "build", "text": text}
        if post(payload) is None:
            enqueue(payload)
    except Exception:
        pass


def flush():
    if not QUEUE.exists():
        return
    for f in sorted(QUEUE.glob("*.json")):
        try:
            if post(json.loads(f.read_text())) is not None:
                f.unlink()
        except Exception:
            pass


if __name__ == "__main__":
    if not URL or not TOKEN:
        sys.exit(0)
    {"session-end": session_end, "flush": flush}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: None)()
