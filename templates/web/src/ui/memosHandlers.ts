// 서버 ui 계층: HTTP 입출력만(요청 검증, 응답 모양). 업무 규칙은 services 에 둔다.
// app/api 의 route.ts 는 이 핸들러를 연결만 한다(표준 4: app/ 은 얇게).
import type { MemoService } from '../services/memoService';

export function createMemosHandlers(getService: () => MemoService) {
  return {
    async GET(): Promise<Response> {
      return Response.json({ rows: await getService().listMemos() });
    },
    async POST(req: Request): Promise<Response> {
      try {
        const body = (await req.json().catch(() => ({}))) as { text?: unknown };
        return Response.json(await getService().addMemo(body.text), { status: 201 });
      } catch (e) {
        return Response.json({ error: e instanceof Error ? e.message : '요청을 처리할 수 없습니다' }, { status: 400 });
      }
    },
  };
}
