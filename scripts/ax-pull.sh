#!/usr/bin/env bash
# 서버에 저장된 내 도구의 최신 소스를 받아 온다(컴퓨터를 바꾸었거나 폴더를 잃었을 때).
# 사용: ax-pull.sh ax-my-tool   (현재 폴더 아래 ax-my-tool/ 에 받는다. 폴더가 이미 있으면 ax-my-tool-받은소스/ 에 따로 받는다)
set -euo pipefail
. "$(dirname "$0")/lib.sh"
id="${1:-}"; [ -n "$id" ] || die "사용법: ax-pull.sh <tool_id>"; valid_tool_id "$id"
dest="${AX_TOOL_DIR:-./$id}"
if [ -e "$dest" ] && [ -n "$(ls -A "$dest" 2>/dev/null)" ] && [ -z "${AX_FORCE:-}" ]; then
  dest="./$id-받은소스"
  [ ! -e "$dest" ] || die "$dest 폴더도 이미 있습니다. 지우거나 이름을 바꾼 뒤 다시 실행하세요"
  echo "내 폴더가 이미 있어서 덮어쓰지 않고 $dest 에 받습니다. 두 폴더를 비교해 합친 뒤 배포하세요."
fi
resp=$(api GET "/tools/$id/source" ""); st=$(api_status)
case "$st" in
  200) ;;
  404) die "내 도구가 아니거나 서버에 없습니다: $id" ;;
  409) die "아직 저장소가 준비되지 않은 도구입니다. 먼저 ax-create $id 를 실행하세요" ;;
  413) die "소스가 너무 커서 받을 수 없습니다. 플랫폼 담당자에게 문의하세요" ;;
  *) die "$(explain_error "$st" "$resp")" ;;
esac
mkdir -p "$dest"
pyx - "$dest" "$resp" <<'PY'
import base64, json, os, sys
dest, raw = sys.argv[1], sys.argv[2]
d = json.loads(raw)
n = 0
for f in d["files"]:
    rel = os.path.normpath(f["path"])
    if rel.startswith("..") or os.path.isabs(rel):
        sys.exit("오류: 안전하지 않은 경로가 있어 중단했습니다: " + f["path"])
    p = os.path.join(dest, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "wb") as fh:
        fh.write(base64.b64decode(f["content_base64"]))
    n += 1
open(os.path.join(dest, ".ax-sync"), "w").write(d["commit"])
print("받았습니다: 파일 %d개 → %s" % (n, dest))
PY
