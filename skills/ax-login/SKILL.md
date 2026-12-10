---
name: ax-login
description: 회사 계정(슬랙)으로 로그인한다. "로그인", "ax-login", "로그인이 필요합니다" 오류가 났을 때 쓴다.
---

# ax-login
1. 상태 확인: `bash "${CLAUDE_PLUGIN_ROOT}/scripts/run-py.sh" ax-login.py --status`. 이미 로그인되어 있으면 다시 할 필요가 없다고 알린다(만료되면 자동으로 갱신된다).
2. 로그인이 필요하면 사용자가 **직접** 하게 한다. 로그인은 **브라우저에서** 한다(회사 로그인 화면). 비밀번호를 Claude 대화창에 적게 하지 않고, 대신 입력하지도 않는다. Claude Code 입력창에 아래를 그대로 붙여 넣게 안내한다(맨 앞의 `!`가 중요하다).
   `! bash "${CLAUDE_PLUGIN_ROOT}/scripts/run-py.sh" ax-login.py`
   (`${CLAUDE_PLUGIN_ROOT}`는 실제 경로로 풀어서 알려 준다.)
   - 잠시 뒤 브라우저가 열리고 회사 로그인(슬랙) 화면이 나온다. 이미 로그인된 상태이면 바로 완료된다. 로그인하면 "로그인되었습니다. 이 창을 닫고 Claude Code로 돌아가세요"가 보이고, Claude Code 쪽에도 "로그인되었습니다"가 나온다.
   - 브라우저가 자동으로 안 열리면 화면에 나온 주소를 직접 열게 한다. 5분 안에 끝내야 한다.
3. 개발팀이 따로 준 시험 계정이 있는 경우에만 `! bash "${CLAUDE_PLUGIN_ROOT}/scripts/run-py.sh" ax-login.py --password` 로 로그인한다(회사 계정 사용자는 해당 없음). 브라우저를 쓸 수 없는 환경이면 `! bash "${CLAUDE_PLUGIN_ROOT}/scripts/run-py.sh" ax-login.py --password`(비밀번호는 화면에 보이지 않게 입력).
4. 로그인되면 다음 단계(`ax-create`)를 안내한다. 계정이 없거나 안 되면 플랫폼 담당자에게 요청하라고 안내한다.
