// 서버 호출 도우미. fetch 는 이런 api 구역에서만 쓴다(표준 4).
import { apiBase } from '@/shared/config';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    cache: 'no-store',
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    let message = `요청에 실패했습니다(${res.status})`;
    try { message = ((await res.json()) as { error?: string }).error ?? message; } catch { /* 본문이 JSON 이 아니면 기본 문구를 쓴다 */ }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}
