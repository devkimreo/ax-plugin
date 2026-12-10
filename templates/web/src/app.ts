// 조립(Composition root): 서버 계층을 한곳에서 연결한다. app/api 의 route.ts 가 여기서 서비스를 받아 간다.
import { loadConfig } from './config';
import { createMemoRepository } from './repositories/memoRepository';
import { createMemoService, type MemoService } from './services/memoService';

let service: MemoService | null = null;

// 처음 부를 때 한 번만 만든다(빌드할 때가 아니라 요청이 올 때 DB에 연결한다).
export function memoService(): MemoService {
  service ??= createMemoService(createMemoRepository(loadConfig()));
  return service;
}
