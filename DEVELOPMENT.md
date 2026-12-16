# Sorsmea 개발 가이드

## 로컬 실행

Git, mise, rustup, Docker Compose가 필요합니다. 저장소 루트에서 실행합니다.

```sh
mise trust
mise install
mise run setup
mise run dev
```

[로컬 홈](http://localhost:8000)에서 확인합니다. 개발 중에는 Vite가 Inertia SSR을 담당합니다.
개발 서버는 Ctrl+C로 종료합니다. PostgreSQL은 `docker compose stop postgres`로 별도 중지합니다.

- Node 26과 pnpm 12는 [mise.toml](mise.toml), Rust 1.100은 [rust-toolchain.toml](rust-toolchain.toml)에서 선택합니다.
- mise로 전역 Rust를 관리한다면 `mise settings add idiomatic_version_file_enable_tools rust`로 프로젝트 툴체인 파일을 인식시킵니다. `mise exec -- rustup show active-toolchain`으로 확인합니다.
- `setup`은 없는 환경 파일만 만들고 의존성 설치, PostgreSQL 기동, 비어 있는 앱 키 생성, 마이그레이션을 실행합니다. 로컬 DB 접속 정보는 [compose.yaml](compose.yaml)과 [.env.example](.env.example)에 있습니다. 운영 환경에는 별도 값을 사용합니다.
- 개발 DB는 `127.0.0.1:54328/sorsmea`입니다. 테스트는 [.env.testing.example](.env.testing.example)에서 복사한 `.env.testing`을 읽고 `sorsmea_test_1` 같은 전용 DB를 자동 생성합니다.
- 큐 작업이 필요할 때는 별도 터미널에서 `mise exec -- pnpm run dev:queue`를 실행합니다.

## 검증

`mise run check`로 Rust 포맷, Clippy, 테스트와 도구별 계산·입력 테스트, 프론트엔드 타입, 린트, SSR 빌드를 검사합니다. 테스트에는 PostgreSQL이 필요합니다.

Chrome이 설치된 환경에서 로컬 앱을 실행한 뒤 다른 터미널에서 `mise exec -- pnpm run test:browser`로 [브라우저 회귀 테스트](tests/browser/tools.test.mjs)를 실행합니다. 키보드와 마우스로 입력을 바꿀 때의 결과 초기화, 분류·검색·보관함·스크롤·초점 복원을 확인합니다. 기본 주소는 `http://localhost:8000`이며 `BROWSER_BASE_URL`로 바꿀 수 있습니다.

운영용 빌드를 로컬에서 확인할 때는 개발 서버를 먼저 종료합니다.

```sh
mise exec -- cargo build --release --locked
mise exec -- pnpm run build:ssr
mise exec -- pnpm run ssr
```

SSR 서버는 `127.0.0.1:13714`에서만 연결을 받습니다. 서버를 실행해 둔 채 다른 터미널에서 `APP_DEBUG=false INERTIA_SSR=true ./target/release/sorsmea`를 실행합니다.
`curl -fsS http://localhost:8000/`으로 초기 HTML의 제목과 본문을 확인합니다. SSR 서버에 연결할 수 없어도 응답은 200일 수 있습니다.

[디자인 가이드](DESIGN.md) · [Laravel Rust 설치](https://laravel.com/rust/docs/installation) · [Inertia SSR](https://laravel.com/rust/docs/inertia#server-side-rendering)

## 검색과 링크 미리보기

[도구 목록](src/tools.rs)에 도구를 추가하면 홈과 `/sitemap.xml`에 함께 반영됩니다. 도구의 짧은 설명은 목록과 공유 이미지에, 상세 설명은 검색·공유 메타 태그와 구조화 데이터에 쓰입니다. 검색어와 분류는 대표 주소에서 제외합니다.

- 도구 이름이나 삽화, [공유 카드](scripts/share.html)를 바꾼 뒤에는 로컬 서버와 Chrome이 있는 환경에서 `mise exec -- pnpm run seo:assets`를 실행합니다. 기본 홈 주소는 `http://localhost:8000/`이며 마지막 인수로 변경할 수 있습니다. 생성한 [공유 이미지](public/share/)와 아이콘은 저장소에 포함합니다.
- 운영에서는 `APP_URL=https://sorsmea.com`, `APP_ENV=production`, `APP_DEBUG=false`, `INERTIA_SSR=true`를 설정합니다. `public/`에 개발용 `hot` 파일이 없어야 합니다.
- DNS로 소유권을 확인한 경우 기존 TXT 레코드를 유지합니다. HTML 인증을 쓸 때만 [환경 변수](.env.example) `GOOGLE_SITE_VERIFICATION`, `NAVER_SITE_VERIFICATION`에 각 서비스의 공개 메타 태그 `content` 값을 넣고 앱을 재시작합니다. 비어 있으면 태그를 생략합니다.
- `sorsmea.com`은 구글 DNS 인증을 유지합니다. 운영 배포 시 Rust 앱의 systemd 서비스 `[Service]` 섹션에 `EnvironmentFile=/etc/sorsmea/verification.env`를 추가해 네이버 인증 값을 불러옵니다. 홈 HTML에 `naver-site-verification`이 한 번만 출력되는지 확인합니다.

Chrome이 설치된 환경에서 `mise exec -- pnpm run seo:check`를 실행하면 현재 로컬 사이트맵의 모든 페이지와 공유 이미지, 아이콘, Inertia 이동을 검사합니다. 배포 후에는 `mise exec -- pnpm run seo:check https://sorsmea.com/`으로 실제 응답을 확인합니다.

### 도메인 전환

앱이 같은 서버의 `127.0.0.1:8000`에서 준비되면 기존 불멍 블록에 `care.sorsmea.com`만 남기고 [Caddy 설정](deploy/Caddyfile.sorsmea)을 별도 사이트 블록으로 가져옵니다. 기존 불멍의 `X-Robots-Tag`와 전체 경로를 `index.html`로 보내는 규칙은 새 사이트에 적용하지 않습니다. Caddy 설정을 검증한 뒤 전환합니다.

1. `www` 주소는 경로와 쿼리를 유지해 대표 도메인으로 이동합니다. 이전 언어별 홈은 `/`로 이동하고 대체 콘텐츠가 없는 주소는 404로 응답합니다.
2. 홈과 도구의 초기 HTML에서 본문, 대표 주소, 공유 이미지와 JSON-LD를 확인합니다. HTTP 헤더와 HTML에 `noindex`가 없어야 합니다.
3. `/robots.txt`는 텍스트, `/sitemap.xml`은 XML로 응답하는지 확인한 뒤 [Google Search Console](https://search.google.com/search-console)과 [네이버 서치어드바이저](https://searchadvisor.naver.com/)에서 소유권을 확인하고 `https://sorsmea.com/sitemap.xml`을 제출합니다.
