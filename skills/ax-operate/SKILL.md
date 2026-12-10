---
name: ax-operate
description: 내 사용량과 원문 수집 상태를 확인하고 수집 설정(OTel 환경 변수, 원문 훅)을 안내한다. "내 사용량", "수집 확인", "ax-operate"라고 하면 쓴다.
---

# ax-operate
- 사용량 조회: `curl -s -H "Authorization: Bearer $(bash "${CLAUDE_PLUGIN_ROOT}/scripts/run-py.sh" ax-login.py --token)" "${AX_API_URL:-<config.json의 api_url>}/usage"`(로그인이 안 되어 있으면 `ax-login` 스킬의 절차로 바로 로그인을 실행) 결과를 한국어 표로 요약한다(모델별 토큰, 비용, `sessions_missing_transcript`가 있으면 원문 누락 후보로 알린다).
- 원문 수집은 이 플러그인의 SessionEnd 훅이 한다. 실패하면 ~/.ax/queue에 쌓았다가 다음 세션 시작 때 재전송한다.
- 사용량 계측(OTel)은 아래 환경 변수로 켠다(값은 플랫폼 담당자가 준다. 토큰을 대신 입력하지 않는다).
  `CLAUDE_CODE_ENABLE_TELEMETRY=1 OTEL_METRICS_EXPORTER=otlp OTEL_EXPORTER_OTLP_PROTOCOL=http/json OTEL_EXPORTER_OTLP_ENDPOINT=$AX_INGEST_URL OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer%20$AX_INGEST_TOKEN"`
- 원문은 본인, 같은 부서 팀장, 사유를 남긴 감사 담당만 열람할 수 있고 열람은 모두 기록된다고 안내한다.
