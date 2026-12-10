// 상태 확인 경로(접근 게이트와 로드밸런서가 쓴다). 내용은 src/ui/health.ts 에 있다.
import { healthHandler } from '@/ui/health';

export const dynamic = 'force-dynamic';
export const GET = healthHandler;
