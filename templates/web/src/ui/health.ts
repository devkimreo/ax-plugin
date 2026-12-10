// 상태 확인: 로드밸런서와 접근 게이트가 앱이 떴는지 볼 때 쓴다(신원 확인 없이 공개되는 유일한 경로).
import { loadConfig } from '../config';

export async function healthHandler(): Promise<Response> {
  const config = loadConfig();
  return Response.json({ ok: true, tool: config.toolId, version: config.appVersion });
}
