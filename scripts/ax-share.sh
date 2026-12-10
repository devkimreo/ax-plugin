#!/usr/bin/env bash
# 내 도구를 같이 쓸 사람을 정한다(공유). 공유받은 사람은 도구 화면만 열 수 있고, 소스 수정·배포·삭제·공유 변경은 할 수 없다.
# 사용:
#   ax-share.sh <tool_id> list                      지금 공유된 사람 보기
#   ax-share.sh <tool_id> add <이메일> [이메일...]    사람 추가
#   ax-share.sh <tool_id> remove <이메일> [이메일...] 사람 빼기
#   ax-share.sh <tool_id> clear                     공유 모두 해제(나와 관리자만)
set -euo pipefail
. "$(dirname "$0")/lib.sh"
id="${1:-}"; cmd="${2:-}"; [ -n "$id" ] && [ -n "$cmd" ] || die "사용법: ax-share.sh <tool_id> list|add|remove|clear [이메일...]"
valid_tool_id "$id"; shift 2

cur=$(api GET "/tools/$id/share" ""); st=$(api_status)
case "$st" in
  200) ;;
  404) die "내 도구가 아니거나 서버에 없습니다: $id (공유는 도구를 만든 사람만 바꿀 수 있습니다)" ;;
  *) die "$(explain_error "$st" "$cur")" ;;
esac

show() {
  pyx - "$1" <<'PY'
import json, sys
emails = json.loads(sys.argv[1]).get("emails", [])
if not emails:
    print("공유된 사람이 없습니다. 지금은 만든 사람과 관리자만 열 수 있습니다.")
else:
    print("공유된 사람(%d명):" % len(emails))
    for e in emails:
        print("  - " + e)
PY
}

if [ "$cmd" = "list" ]; then show "$cur"; exit 0; fi

case "$cmd" in
  add|remove) [ "$#" -ge 1 ] || die "이메일을 하나 이상 적어 주세요" ;;
  clear) ;;
  *) die "알 수 없는 명령입니다: $cmd (list, add, remove, clear 중 하나)" ;;
esac

body=$(pyx - "$cmd" "$cur" "$@" <<'PY'
import json, sys
cmd, cur, args = sys.argv[1], json.loads(sys.argv[2]).get("emails", []), [a.strip().lower() for a in sys.argv[3:] if a.strip()]
if cmd == "add":
    new = cur + [a for a in args if a not in cur]
elif cmd == "remove":
    new = [e for e in cur if e not in args]
else:
    new = []
print(json.dumps({"emails": new}))
PY
)

resp=$(api PUT "/tools/$id/share" "$body"); st=$(api_status)
case "$st" in
  200) ;;
  400) die "공유하지 못했습니다: $(jget "$resp" hint)$(jget "$resp" error | sed 's/^/ (/;s/$/)/')" ;;
  404) die "내 도구가 아니거나 서버에 없습니다: $id" ;;
  502) echo "공유 목록은 저장했지만 도구에 바로 적용하지 못했습니다. 다음 배포 때 적용됩니다." ; exit 0 ;;
  *) die "$(explain_error "$st" "$resp")" ;;
esac

show "$resp"
if [ "$(jget "$resp" applied)" = "True" ] || [ "$(jget "$resp" applied)" = "true" ]; then
  echo "도구에 바로 적용했습니다. 반영에는 보통 2~4분이 걸립니다."
else
  echo "아직 배포 전인 도구라 목록만 저장했습니다. 첫 배포 때 적용됩니다."
fi
