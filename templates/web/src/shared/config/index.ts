// 화면 코드가 읽는 설정. 환경 변수는 여기서만, NEXT_PUBLIC_ 로 시작하는 것(비밀이 아닌 값)만 읽는다.
// 서버 설정(DB 주소 등)은 src/config.ts 에 있고 화면 코드에서 가져오지 않는다.
export const apiBase: string = process.env.NEXT_PUBLIC_API_BASE ?? '';
