# 기차 경영 (첫 웹 버전: 동아시아)

설계: `docs/train/game-design.md`, 역·노선: `docs/train/stations.md`

```
npm install          # 처음 한 번 (.npmrc에 legacy-peer-deps 설정이 있음)
npm run dev          # 개발 서버
npm test             # 규칙 테스트 (src/core)
npm run build        # dist/ 에 배포용 파일
```

화면 확인: `npm run build && npx vite preview --port 4173` 을 띄운 뒤 `node scripts/smoke.mjs`.

- 게임 규칙: `src/core/` (화면과 무관, Vitest로 테스트)
- 밸런스 수치: `src/core/config.ts` 의 `CFG`
- 지도·기차 그리기: `src/render/`, 화면 패널: `src/ui/`, 문구: `src/ui/text.ts`
- 저장: 브라우저 localStorage (`train-save`)
