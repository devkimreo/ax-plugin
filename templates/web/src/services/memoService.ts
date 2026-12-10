// 서비스 계층: 업무 규칙. 저장소 계층을 통해서만 데이터를 읽고, 화면(ui)을 알지 못한다.
import type { Memo } from '../domain/memo';
import type { MemoRepository } from '../repositories/memoRepository';

export function createMemoService(repo: MemoRepository) {
  return {
    async listMemos(): Promise<Memo[]> {
      return repo.list();
    },
    async addMemo(text: unknown): Promise<Memo> {
      const t = typeof text === 'string' ? text.trim() : '';
      if (t.length === 0 || t.length > 100) throw new Error('메모는 1~100자로 입력해 주세요');
      return repo.add(t);
    },
  };
}
export type MemoService = ReturnType<typeof createMemoService>;
