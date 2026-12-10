# 운영 안내 (인계 때 이 문서만 봐도 운영할 수 있게)

- 건강 검사: `GET /healthz` → `{"ok":true,...}` (앞단 게이트가 신원 없이 통과시킨다)
- 접근: 앞단 게이트(`platform/gate.mjs`)가 허용 목록(`AX_TOOL_ALLOWED`, 배포 때 서버가 넣음) 밖의 사람을 403으로 막는다. "열 수 없다"는 문의는 이 목록 확인부터.
- 실행 방식: 컨테이너는 게이트(3000)와 Next.js 단독 실행 파일 `server.js`(3001)를 함께 띄운다. 이미지는 `npm run build`(standalone) 결과만 담는다.
- 배포: `ax-deploy`(CI 통과 → 이미지 digest → 배포 저장소). 되돌리기: 배포 저장소에서 이전 digest로 복구.
- 장애 시 확인: 파드 상태, `/healthz`, 최근 배포 이력
- 담당자 연락: `OWNERS`
- 알려진 제한: (채우기)

`npm run lint`(표준 점검 R1~R9)가 통과해야 CI가 통과하고 배포됩니다.
