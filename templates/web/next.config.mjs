// Next.js 설정. 컨테이너에서는 standalone 빌드(실행에 필요한 파일만 모은 server.js)를 쓴다.
// pg 는 서버 전용 라이브러리라 번들하지 않고 그대로 불러 쓴다.
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['pg'],
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default nextConfig;
