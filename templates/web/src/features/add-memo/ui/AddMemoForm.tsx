'use client';
// 사용자 행동 하나: 메모 추가.
import { useState, type FormEvent } from 'react';
import type { Memo } from '@/entities/memo';
import { addMemo } from '../api/addMemo';
import { validateMemo } from '../model/validate';

export function AddMemoForm({ onAdded }: { onAdded: (memo: Memo) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = validateMemo(text);
    if (problem) return setError(problem);
    try {
      onAdded(await addMemo(text.trim()));
      setText('');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했습니다');
    }
  }

  return (
    <form onSubmit={submit}>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="메모를 입력하세요" aria-label="메모" />
      <button type="submit">추가</button>
      {error ? <p className="error">{error}</p> : null}
    </form>
  );
}
