import { requestJson } from '@/shared/api';
import type { Memo } from '../model/types';

export async function listMemos(): Promise<Memo[]> {
  return (await requestJson<{ rows: Memo[] }>('/api/memos')).rows;
}
