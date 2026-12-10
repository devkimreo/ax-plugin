'use client';
// 여러 조각을 묶은 화면 덩어리: 메모 목록(entities) + 메모 추가(features).
import { useEffect, useState } from 'react';
import { listMemos, MemoList, type Memo } from '@/entities/memo';
import { AddMemoForm } from '@/features/add-memo';

export function MemoBoard() {
  const [memos, setMemos] = useState<Memo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMemos().then(setMemos).catch((e: unknown) => setError(e instanceof Error ? e.message : '불러오지 못했습니다'));
  }, []);

  return (
    <section>
      <AddMemoForm onAdded={(m) => setMemos((prev) => [...prev, m])} />
      {error ? <p className="error">{error}</p> : <MemoList memos={memos} />}
    </section>
  );
}
