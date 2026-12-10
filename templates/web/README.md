# __TOOL_ID__ (AX 화면 도구 템플릿)

화면이 있는 AX 도구의 시작 틀입니다(Next.js + TypeScript). 새 도구는 이 틀을 복사해 만들어지며(`ax-create --web`), **개발팀 표준**(서버 코드는 표준 2, 화면 코드는 표준 4)을 따라야 배포됩니다.

## 실행
```
npm ci
npm run typecheck && npm run lint && npm test
npm run dev          # http://localhost:3000
```

## 구조
```
app/            Next.js 라우팅 전용(얇게). 화면은 src/views 를 연결만 한다
src/
  views/        화면 한 장(예: home)
  widgets/      여러 조각을 묶은 화면 덩어리(예: memo-board)
  features/     사용자 행동 하나(예: add-memo)
  entities/     업무 대상과 그 표시·조회(예: memo)
  shared/       어디서나 쓰는 것(api: 서버 호출, config: 화면 설정, ui: 공용 부품)
  ui/ services/ repositories/ adapters/ domain/   서버 코드(표준 2)
```
- 화면은 위에서 아래로만 가져옵니다: `views → widgets → features → entities → shared`. 같은 층의 다른 조각은 가져오지 않고, 다른 조각은 `index.ts`로만 가져옵니다.
- 서버 호출(`fetch`)은 `api/` 구역에서만 합니다. 화면 코드는 `NEXT_PUBLIC_` 환경 변수만 읽고, 그것도 `src/shared/config`에서만 읽습니다.
- 서버 규칙(DB·비밀값)은 `src/` 서버 코드에서만 다룹니다. `app/api/**/route.ts`는 `src/ui`의 핸들러를 연결만 합니다.
- 자세한 규칙: `docs/ARCHITECTURE.md`, 표준 문서(ax-plugin 저장소 `standards/04-frontend.md`).

## 새 화면 넣는 순서
`entities`(업무 대상) → `features`(행동) → `widgets`(묶음, 필요할 때만) → `views`(화면 한 장) → `app/`(라우트 연결) → 테스트

## 데이터 저장
- 배포하면 플랫폼이 도구마다 **전용 Postgres 스키마와 계정**을 만들고 `DATABASE_URL`을 환경 변수로 넣어 줍니다(비밀값이라 레포에 두지 않습니다).
- 코드는 `src/repositories/`에서만 DB에 접속합니다. 표는 `db/migrations/NNN_이름.sql`에 쓰고, 서버가 처음 요청을 받을 때 번호 순서로 한 번씩 적용합니다(이미 적용한 파일은 고치지 말고 새 번호 파일을 추가).
- `DATABASE_URL`이 없으면(로컬·테스트) 메모리에 저장하므로 재시작하면 사라집니다.
- 시험 서버에는 개인정보·급여·계약 정보를 넣지 않습니다.

## 누가 열 수 있나
- 만든 도구는 기본적으로 **만든 사람(과 관리자)만** 열 수 있습니다. 같이 쓸 사람은 `ax-share`로 추가합니다.
- (개발자용) 컨테이너 앞단의 `platform/gate.mjs`(보호 파일)가 3000 포트를 받아 신원을 확인하고, 앱(Next.js `server.js`)은 3001 포트에서 따로 뜹니다. 앱은 검증된 이메일을 `x-ax-user` 헤더로만 받습니다.

## 새 도구로 쓸 때 꼭 고칠 것
1. `ax-tool.json`(도구 ID·담당자·목적·다루는 데이터·외부 연결)과 `OWNERS`
2. `docs/ARCHITECTURE.md`, `docs/RUNBOOK.md` 내용
3. 샘플(메모) 화면은 지우고 내 업무에 맞는 대상·행동으로 바꾸기
4. 비밀값은 코드·레포에 넣지 않기(환경 변수 예시 파일에는 이름만)
