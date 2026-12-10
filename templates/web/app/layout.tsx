// Next.js 라우팅 전용(얇게). 화면 내용은 src/views 에 둔다.
import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'AX 도구' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
