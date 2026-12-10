import { requestJson } from '@/shared/api';
import type { Memo } from '@/entities/memo';

export async function addMemo(text: string): Promise<Memo> {
  return requestJson<Memo>('/api/memos', { method: 'POST', body: JSON.stringify({ text }) });
}
