# 표준 1. 기술 스택 규칙

대상: AX 공통 플랫폼에서 만드는 **모든 도구**. 목적은 도구가 나중에 개발팀으로 넘어와도 같은 방식으로 읽고 고치고 운영할 수 있게 하는 것입니다. 자동 점검은 `npm run lint`(`scripts/check-standards.mjs`)가 하고, 위반하면 CI가 실패해 **배포되지 않습니다**.

## 기본 스택(승인된 템플릿 기준)
| 영역 | 표준 | 점검 규칙 |
|---|---|---|
| 언어 | TypeScript(strict) | R4: `tsconfig.json`의 `strict: true`, `npm run typecheck` 통과 |
| 런타임 | Node.js LTS(지원 중인 22 이상) | R4: `engines.node >= 22` |
| 웹 | Next.js(화면이 필요한 도구) 또는 위 템플릿의 최소 HTTP 서버 | 도구가 화면을 가지면 Next.js 템플릿(`templates/web`, `ax-create --web`)을 쓴다. 화면 구조 규칙은 [표준 4](04-frontend.md) |
| DB | PostgreSQL. 도구별 **schema(또는 DB)와 전용 실행 역할** | 레포에 DB 관리자 계정·공용 비밀번호 금지(R8·gitleaks) |
| 파일 | S3(비공개, 암호화, 서비스별 권한) | 라이브러리는 repositories/adapters에서만(R6) |
| 컨테이너 | Docker, `node:22` 계열 기반, **비루트 USER**, 원격 `ADD` 금지 | R5 |
| 배포 | Helm/Kustomize 틀을 쓰는 `ax-deploy`(digest 고정) | `latest` 태그·직접 `kubectl` 금지 |

## 버전·의존성
- 지원 중인 LTS만 쓰고 정확한 버전으로 고정합니다. `package.json` 의존성은 `^ ~ * latest git` 금지(R4), `package-lock.json` 필수(R1).
- 사용 금지 패키지: `moment`, `request`, `left-pad` 등(R4). 새 패키지는 필요성·유지 상태·라이선스를 PR 설명에 적습니다.
- 의존성 취약점(`npm audit`, high 이상)과 비밀 유출(gitleaks)은 CI가 막습니다.

## 설정·비밀·로그
- 환경 변수는 `src/config.ts`에서만 읽습니다(R6). 환경 변수 예시 파일에는 **이름만** 두고 값(비밀)은 두지 않습니다(R1·R8). 비밀은 플랫폼이 필요한 실행 역할에만 주입합니다.
- 로그는 한 줄 JSON을 권장하고, 비밀·개인정보·요청 본문 전체를 남기지 않습니다.
- 건강 검사 `GET /healthz`를 반드시 제공합니다(배포·롤백 판단에 쓰입니다).

## DB 변경(마이그레이션)
- 파일은 `db/migrations/`에 번호 순으로 두고 이력을 남깁니다. **호환 가능한 확장 변경을 우선**(열·표 추가)하고, 삭제·이름 변경은 2단계로 나눕니다(앱 롤백이 DB 롤백을 보장하지 않기 때문).
- 마이그레이션은 실행 계정과 분리된 역할로 돌립니다.

## 예외
- 다른 런타임(예: Python)은 **개발팀이 승인한 예외 템플릿**으로만 추가합니다. 승인 없이 Dockerfile 기반 이미지를 바꾸면 R5에서 막힙니다.
- 규칙을 끄거나 CI 단계를 지우는 방식으로 우회하지 않습니다(조직 단위 필수 워크플로 강제는 유료 플랜 도입 후 서버에서 집행 예정).
