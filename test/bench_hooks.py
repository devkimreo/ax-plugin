#!/usr/bin/env python3
"""훅 시간 측정(합성 데이터만). 가짜 서버(정지·1바이트씩 흘림·닫힌 포트·정상)를 띄우고 ax-ingest.py 훅을 실제 프로세스로 돌려 걸린 시간을 잰다.
사용: python3 test/bench_hooks.py <시나리오> [시나리오...]   |   목록: python3 test/bench_hooks.py --list
진짜 ~/.ax 는 건드리지 않는다(상태·큐·HOME 모두 임시 폴더). 세션 이름은 ax-verify- 로 시작한다. 토큰은 합성 값이다.
"""
import json, os, pathlib, shutil, socket, socketserver, subprocess, sys, tempfile, threading, time

HERE = pathlib.Path(__file__).resolve().parent
SCRIPT = HERE.parent / "scripts" / "ax-ingest.py"
CAP = float(os.environ.get("BENCH_CAP", "700"))   # 이보다 오래 걸리면 끊고 '이상'으로 적는다(초)


class _Hang(socketserver.BaseRequestHandler):
    def handle(self):
        try:
            self.request.recv(65536)
            time.sleep(3600)
        except Exception:
            pass


class _Drip(socketserver.BaseRequestHandler):
    def handle(self):
        try:
            self.request.recv(65536)
            self.request.sendall(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 100000\r\n\r\n")
            for _ in range(100000):
                self.request.sendall(b" ")
                time.sleep(1)
        except Exception:
            pass


class _Ok(socketserver.BaseRequestHandler):
    def handle(self):
        try:
            time.sleep(float(os.environ.get("BENCH_LATENCY", "0")))   # 실제 서버처럼 요청마다 걸리는 시간(초)
            buf = b""
            while b"\r\n\r\n" not in buf:
                d = self.request.recv(65536)
                if not d:
                    return
                buf += d
            head, _, body = buf.partition(b"\r\n\r\n")
            n = 0
            for l in head.split(b"\r\n"):
                if l.lower().startswith(b"content-length:"):
                    n = int(l.split(b":")[1])
            while len(body) < n:
                body += self.request.recv(1 << 20)
            out = b'{"ok":true}'
            self.request.sendall(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: %d\r\nConnection: close\r\n\r\n%s" % (len(out), out))
        except Exception:
            pass


class _Srv(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def serve(handler):
    s = _Srv(("127.0.0.1", 0), handler)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return "http://127.0.0.1:%d" % s.server_address[1]


def closed_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close()
    return "http://127.0.0.1:%d" % p


def transcript(path, sid, n_lines, pad=0):
    with open(path, "w") as f:
        for i in range(n_lines):
            d = {"type": "assistant", "sessionId": sid, "cwd": "/work/ax-verify", "requestId": "req_%s_%d" % (sid, i),
                 "timestamp": "2026-12-01T00:00:00.000Z",
                 "message": {"id": "msg_%d" % i, "model": "ax-verify-model", "role": "assistant",
                             "content": [{"type": "text", "text": "ax-verify " + "x" * pad}],
                             "usage": {"input_tokens": 3, "output_tokens": 5, "cache_read_input_tokens": 7, "cache_creation_input_tokens": 1}}}
            f.write(json.dumps(d) + "\n")


def run(cmd, url, tmp, stdin_obj=None, extra_env=None):
    env = dict(os.environ, HOME=str(tmp / "home"), AX_INGEST_URL=url, AX_INGEST_TOKEN="ax-verify-token",
               AX_STATE_DIR=str(tmp / "state"), AX_QUEUE_DIR=str(tmp / "queue"), AX_HOME=str(tmp / "axhome"),
               AX_CLAUDE_DIR=str(tmp / "claude"), PYTHONUTF8="1")
    env.update(extra_env or {})
    t = time.time()
    try:
        p = subprocess.run([sys.executable, str(SCRIPT), cmd], input=json.dumps(stdin_obj or {}), capture_output=True, text=True, timeout=CAP, env=env)
        return time.time() - t, p.returncode
    except subprocess.TimeoutExpired:
        return CAP, "timeout"


def tmpdir():
    d = pathlib.Path(tempfile.mkdtemp(prefix="ax-verify-bench-"))
    for n in ("home", "state", "queue", "axhome", "claude"):
        (d / n).mkdir()
    return d


def hook_stop(url, end=False, lines=3, pad=0):
    tmp = tmpdir()
    sid = "ax-verify-bench-" + ("end" if end else "stop")
    tp = tmp / "t.jsonl"; transcript(tp, sid, lines, pad)
    r = run("session-end" if end else "usage-sync", url, tmp, {"transcript_path": str(tp), "session_id": sid, "cwd": str(tmp)})
    shutil.rmtree(tmp, ignore_errors=True)
    return r


def flush_q(url, n):
    tmp = tmpdir()
    for i in range(n):
        (tmp / "queue" / ("ax-verify-%03d.json" % i)).write_text(json.dumps({"events": [{"kind": "usage", "session_id": "ax-verify-q", "provider": "anthropic",
            "provider_request_id": "q%d" % i, "model": "ax-verify-model", "purpose": "claude_code", "input_tokens": 1, "output_tokens": 1}]}))
    r = run("flush", url, tmp)
    left = len(list((tmp / "queue").glob("*.json")))
    shutil.rmtree(tmp, ignore_errors=True)
    return r + (left,)


def big_first_stop(url, mb):
    tmp = tmpdir()
    sid = "ax-verify-bench-big"
    tp = tmp / "t.jsonl"
    transcript(tp, sid, mb * 1024 * 1024 // 2200, pad=1500)   # 한 줄 약 2.2KB
    r = run("usage-sync", url, tmp, {"transcript_path": str(tp), "session_id": sid, "cwd": str(tmp)})
    sent = json.loads((tmp / "state" / (sid + ".json")).read_text()) if (tmp / "state" / (sid + ".json")).exists() else {}
    shutil.rmtree(tmp, ignore_errors=True)
    return r + ("offset=%s t_offset=%s size=%d" % (sent.get("offset"), sent.get("t_offset"), mb * 1024 * 1024),)


SCEN = {
    "stop-hang": lambda: hook_stop(serve(_Hang)),
    "end-hang": lambda: hook_stop(serve(_Hang), end=True),
    "stop-drip": lambda: hook_stop(serve(_Drip)),
    "flush-q20-down": lambda: flush_q(closed_port(), 20),
    "flush-q100-closed": lambda: flush_q(closed_port(), 100),
    "flush-q20-hang": lambda: flush_q(serve(_Hang), 20),
    "stop-big100": lambda: big_first_stop(serve(_Ok), int(os.environ.get("BENCH_MB", "100"))),
}

if __name__ == "__main__":
    names = sys.argv[1:]
    if not names or names == ["--list"]:
        print("\n".join(SCEN)); sys.exit(0)
    for n in names:
        res = SCEN[n]()
        print("%s\t%.1f초\t%s" % (n, res[0], " ".join(str(x) for x in res[1:])), flush=True)
