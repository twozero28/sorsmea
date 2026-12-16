# Sorsmea

- 한국어로 응답한다. 기존 변경을 보존하고 명시적 요청 없이 커밋하거나 푸시하지 않는다.
- 커밋은 Conventional Commits 형식을 따르고 영어 타입과 한국어 제목·본문을 쓴다.
- 시작과 검증은 [개발 가이드](DEVELOPMENT.md), 화면과 접근성은 [DESIGN.md](DESIGN.md)를 따른다.
- Laravel Rust의 버전별 문서는 `mise exec -- node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs`로 찾는다. [공식 문서](https://laravel.com/rust/docs)와 설치 버전이 다르면 설치 버전을 우선한다.
- 작업에 해당하는 `.agents/skills/*/SKILL.md`를 읽는다. 라우트는 `src/routes/`, 핸들러는 `src/http/handlers/`, Inertia 페이지는 `resources/js/pages/`에 둔다.
- 핸들러는 입력부터 응답까지 짧게 유지한다. 테스트는 `tests/`에서 사용자가 관찰하는 결과를 검증한다.
- React Aria Components와 CSS Modules를 사용한다. 공통 색상은 `resources/css/app.css`의 변수를 쓴다. SSR 초기 출력은 브라우저와 동일하게 유지한다.
- 의존성은 Cargo와 pnpm으로 관리하고 두 잠금 파일을 유지한다. 완료 전 `mise run check`를 실행한다.
