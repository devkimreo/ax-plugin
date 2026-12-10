// 서버 설정은 이 파일에서만 환경 변수를 읽는다(다른 서버 파일에서 process.env 직접 사용 금지: 표준 점검 R6이 막는다).
// 화면 코드가 읽는 NEXT_PUBLIC_ 변수는 src/shared/config 에서만 읽는다(표준 4).
import path from 'node:path';

export interface Config {
  toolId: string;
  appVersion: string;
  // 플랫폼이 도구마다 발급한 전용 DB 주소. 없으면(로컬·테스트) 메모리 저장소를 쓴다.
  databaseUrl: string | null;
  // 표 변경 파일 위치. 컨테이너에서는 실행 폴더(/app) 아래 db/migrations 다.
  migrationsDir: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    toolId: env.TOOL_ID ?? 'unknown',
    appVersion: env.APP_VERSION ?? 'dev',
    databaseUrl: env.DATABASE_URL || null,
    migrationsDir: path.join(process.cwd(), 'db', 'migrations'),
  };
}
