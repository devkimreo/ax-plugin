// 서버 라우트 연결만: HTTP 처리는 src/ui, 업무 규칙은 src/services 에 있다.
import { memoService } from '@/app';
import { createMemosHandlers } from '@/ui/memosHandlers';

export const dynamic = 'force-dynamic';
export const { GET, POST } = createMemosHandlers(() => memoService());
