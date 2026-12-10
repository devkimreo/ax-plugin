# __TOOL_ID__ (AX 도구 템플릿)

AX 공통 플랫폼의 도구 템플릿입니다. 새 도구는 이 레포를 복사해 만들어지며(`ax-create`), **개발팀 표준**을 따라야 배포됩니다.

## 실행
```
npm ci
npm run typecheck && npm test
npm start            # http://localhost:3000/healthz
```

## 구조(계층 경계)
`ui → services → repositories → domain` (자세한 규칙: docs/ARCHITECTURE.md, 표준 문서: ax-agent-kit 레포 `standards/`)

## 데이터 저장
- 배포하면 플랫폼이 도구마다 **전용 Postgres 스키마와 계정**을 만들고 `DATABASE_URL`, `DB_SCHEMA` 환경 변수로 넣어 줍니다(비밀값이라 레포에 두지 않습니다).
- 코드는 `src/repositories/`에서만 DB에 접속합니다. 표는 `db/migrations/NNN_이름.sql`에 쓰고, 서버가 시작할 때 번호 순서로 한 번씩 자동 적용됩니다(이미 적용한 파일은 고치지 말고 새 번호 파일을 추가).
- `DATABASE_URL`이 없으면(로컬·테스트) 메모리에 저장하므로 재시작하면 사라집니다.
- 시험 서버에는 개인정보·급여·계약 정보를 넣지 않습니다.
- 확인: `POST /api/products` `{"name":"..."}` 로 추가, `GET /api/products` 로 목록.

## 누가 열 수 있나
- 만든 도구는 기본적으로 **만든 사람(과 관리자)만** 열 수 있습니다. 다른 사람과 함께 쓰려면 개발팀에 공유를 요청하세요.
- (개발자용) 컨테이너 앞단의 `platform/gate.mjs`(보호 파일)가 ALB의 `x-amzn-oidc-data`를 검증해 허용 목록(`AX_TOOL_ALLOWED`)에 있는 사람만 앱으로 넘깁니다. 앱은 검증된 이메일을 `x-ax-user` 헤더로 받습니다. 설정이 비어 있으면 닫힌 채로 403입니다.

## 새 도구로 쓸 때 꼭 고칠 것
1. `ax-tool.json`(도구 ID·담당자·목적·다루는 데이터·외부 연결)과 `OWNERS`
2. `docs/ARCHITECTURE.md`, `docs/RUNBOOK.md` 내용
3. 비밀값은 코드·레포에 넣지 않기(환경 변수 예시 파일에는 이름만)

`npm run lint`(표준 점검)가 통과해야 CI가 통과하고 배포됩니다.
