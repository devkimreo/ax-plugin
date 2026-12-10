// 설정은 이 파일에서만 환경 변수를 읽는다(다른 파일에서 process.env 직접 사용 금지: check:standards가 막는다).
export interface Config {
  port: number;
  toolId: string;
  appVersion: string;
  // 플랫폼이 도구마다 발급한 전용 DB 주소. 없으면(로컬·테스트) 메모리 저장소를 쓴다.
  databaseUrl: string | null;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    toolId: env.TOOL_ID ?? 'unknown',
    appVersion: env.APP_VERSION ?? 'dev',
    databaseUrl: env.DATABASE_URL || null,
  };
}
