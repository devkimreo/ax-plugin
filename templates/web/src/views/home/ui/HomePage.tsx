// 화면 한 장: 첫 화면. app/page.tsx 가 이 화면을 연결한다.
import { MemoBoard } from '@/widgets/memo-board';

export function HomePage() {
  return (
    <main>
      <h1>메모</h1>
      <MemoBoard />
    </main>
  );
}
