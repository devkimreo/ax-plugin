# 표준 2. 계층 경계 규칙

도구가 개발팀으로 넘어왔을 때 **구조 때문에 읽기 어렵거나 고치기 위험한 일이 없도록** 최소 구조를 정합니다. 자동 점검은 R6입니다.

## 계층과 의존 방향
```
ui ──► services ──► repositories ──► domain
              └───► adapters    ──► domain
(조립: app.ts, server.ts)     (설정: config.ts = 환경 변수를 읽는 유일한 곳)
```
| 계층 | 위치 | 한다 | 하지 않는다 |
|---|---|---|---|
| ui | `src/ui` | HTTP 입출력, 입력 검증, 응답 모양 | 업무 규칙, DB·S3 직접 접근 |
| services | `src/services` | 업무 규칙, 권한 판단에 필요한 흐름 | HTTP 객체 사용, 화면 가져오기 |
| repositories | `src/repositories` | DB·S3·회사 데이터 API 접근 | 업무 규칙, HTTP 응답 |
| adapters | `src/adapters` | 외부 서비스 호출(메신저, 결제 등) | 업무 규칙 |
| domain | `src/domain` | 타입, 순수 규칙 | 다른 계층 가져오기, 입출력 |

## 금지 규칙(위반하면 CI 실패)
1. 다른 계층은 `ui`를 가져오지 않는다. `ui`는 `repositories`를 직접 가져오지 않는다. `domain`은 어떤 계층도 가져오지 않는다.
2. DB·S3·외부 SDK 라이브러리(`pg`, `@aws-sdk/*`, `redis`, `prisma` 등)는 `repositories`/`adapters`에서만 쓴다.
3. 외부 호출(`fetch` 등)은 `adapters`/`repositories`에서만 한다.
4. `process.env`는 `src/config.ts`에서만 읽는다.
5. `src` 바로 아래에는 위 계층 폴더와 `app.ts`, `server.ts`, `config.ts`만 둔다.

## 도구 자체 데이터 저장
- 플랫폼이 도구마다 전용 Postgres 스키마와 계정을 발급하고 환경 변수 `DATABASE_URL`, `DB_SCHEMA`로 주입한다(계정의 search_path가 그 스키마). 다른 도구의 스키마에는 접근할 수 없다.
- 접속 코드는 `src/repositories/`에서만 쓰고(R6), 환경 변수는 `src/config.ts`에서만 읽는다. TLS는 켜 두되 시험 단계에는 CA 검증이 꺼져 있다(운영에서 켠다).
- 표 변경은 `db/migrations/NNN_이름.sql`로 한다(확장 변경만, 적용된 파일은 수정 금지). 서버 시작 시 `pg_advisory_lock`으로 한 대씩 순서대로 적용된다.
- `DATABASE_URL`이 없으면 메모리 저장소로 동작한다(로컬·테스트). 시험 서버에는 개인정보·급여·계약 정보를 저장하지 않는다.

## 데이터 접근 원칙(권한)
- 사용자 데이터는 **요청한 사용자의 검증된 토큰**으로 회사 데이터 API를 통해 읽는다. 제작자의 넓은 권한·공용 계정·도구가 넘긴 사용자 ID만 믿는 방식은 금지.
- 캐시를 쓰면 키에 사용자·권한 범위를 포함하고, 권한 회수 시 만료되게 한다.
- 도구 사용 권한과 데이터 조회 권한은 별개다(공유받은 사람은 자기 권한 범위만 본다).
- 도구를 열 수 있는 사람은 앞단 게이트(`platform/gate.mjs`, 보호 파일)가 정한다. 기본은 만든 사람과 관리자뿐이다. 게이트는 ALB가 서명한 `x-amzn-oidc-data`를 검증하고, 앱에는 검증된 이메일을 `x-ax-user` 헤더로만 넘기며 방문자 토큰(`x-amzn-oidc-*`)은 넘기지 않는다. 앱은 이 헤더 외의 신원 정보를 믿지 않는다.

## 새 기능을 넣을 때 순서
도메인 타입 → 저장소 인터페이스 → 서비스 규칙 → ui 연결 → 테스트. 계층을 건너뛰는 지름길(ui에서 DB 직접 호출)은 만들지 않는다.

## 테스트
- 서비스는 저장소를 가짜로 바꿔 단위 시험하고, ui는 서버를 띄워 HTTP로 시험한다(템플릿 `test/` 참고).
- 테스트 파일이 없으면 R7에서 막힌다.
