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

## 오프라인과 날짜 자료

운영용 빌드에서 [생성 스크립트](scripts/offline.mjs)가 빌드 목록과 [서비스 워커](resources/offline.js)를 합쳐 `public/sw.js`를 만듭니다. 이 파일은 Git에서 제외하고 [배포 패키지](deploy/package.sh)에 포함합니다. 앱 스크립트 경로를 `/sw.js`의 `app` 쿼리로 전달하므로 CDN 캐시 키에 이 쿼리를 포함합니다. 공개 파일과 도구 목록만 캐시합니다. 서버가 보낸 HTML이나 세션 정보는 저장하지 않습니다.

- 운영용 빌드를 띄운 뒤 `mise exec -- pnpm run test:browser`로 [오프라인 동작](tests/browser/offline.test.mjs)과 [접근성](tests/browser/accessibility.test.mjs)을 검사합니다. 개발용 Vite 서버에서는 오프라인 검사를 건너뜁니다. 검증용 브라우저 프로필을 분리하면 개발 서버와 캐시가 섞이지 않습니다.
- 공휴일이 추가되거나 변경되면 `@hyunbinseo/holidays-kr`의 연도별 자료를 확인하고 pnpm으로 갱신합니다. [영업일 계산](resources/js/date-calculator/business.ts)의 적용 범위와 기준일, README와 경계일 테스트를 함께 갱신합니다. 현재 자료 기준일은 2026년 9월 11일입니다.
- `korean-lunar-calendar`를 변경하면 [한국천문연구원 월별 음양력](https://astro.kasi.re.kr/kor/life/pageView/5)과 [연도별 표본](tests/fixtures/kasi-lunar.txt)을 대조합니다. 오른쪽 음력 날짜의 `L`은 윤달입니다. [계산 테스트](tests/expansion.test.ts)는 표본 151건과 지원 기간의 모든 날짜에 대한 양방향 변환을 검사합니다.

## 검색과 링크 미리보기

[도구 목록](src/tools.rs)에 도구를 추가하면 홈과 `/sitemap.xml`에 함께 반영됩니다. 도구의 짧은 설명은 목록과 공유 이미지에, 상세 설명은 검색·공유 메타 태그와 구조화 데이터에 쓰입니다. 검색어와 분류는 대표 주소에서 제외합니다.

- 도구 이름이나 삽화, [공유 카드](scripts/share.html)를 바꾼 뒤에는 로컬 서버와 Chrome이 있는 환경에서 `mise exec -- pnpm run seo:assets`를 실행합니다. 기본 홈 주소는 `http://localhost:8000/`이며 마지막 인수로 변경할 수 있습니다. 생성한 [공유 이미지](public/share/)와 아이콘은 저장소에 포함합니다.
- 운영에서는 `APP_URL=https://sorsmea.com`, `APP_ENV=production`, `APP_DEBUG=false`, `INERTIA_SSR=true`를 설정합니다. `public/`에 개발용 `hot` 파일이 없어야 합니다.
- DNS로 소유권을 확인한 경우 기존 TXT 레코드를 유지합니다. HTML 인증을 쓸 때만 [환경 변수](.env.example) `GOOGLE_SITE_VERIFICATION`, `NAVER_SITE_VERIFICATION`에 각 서비스의 공개 메타 태그 `content` 값을 넣고 앱을 재시작합니다. 비어 있으면 태그를 생략합니다.
- `sorsmea.com`은 구글 DNS 인증을 유지합니다. [Rust 앱 서비스](deploy/systemd/sorsmea.service)가 `/etc/sorsmea/verification.env`에서 네이버 인증 값을 읽습니다. 홈 HTML에 `naver-site-verification`이 한 번만 출력되는지 확인합니다.

Chrome이 설치된 환경에서 `mise exec -- pnpm run seo:check`를 실행하면 현재 로컬 사이트맵의 모든 페이지와 공유 이미지, 아이콘, Inertia 이동을 검사합니다. 배포 후에는 `mise exec -- pnpm run seo:check https://sorsmea.com/`으로 실제 응답을 확인합니다.

## 운영 배포

`mise run check`를 통과한 커밋에 `v메이저.마이너.패치` 형식의 새 태그를 붙입니다. [git-cliff 설정](cliff.toml)에 따라 직전 태그 이후의 커밋 제목을 유형별로 묶어 [GitHub Releases](https://github.com/twozero28/sorsmea/releases)에 게시합니다. 태그를 푸시하기 전에 릴리스 노트를 미리 확인할 수 있습니다.

```sh
git tag -a v0.1.3 -m 'Sorsmea v0.1.3'
mise exec -- pnpm exec git-cliff --no-exec --latest --use-branch-tags
git push --atomic origin main refs/tags/v0.1.3
```

1. [Release 워크플로](.github/workflows/release.yml)가 Ubuntu ARM64에서 테스트와 빌드를 실행합니다. [배포 패키지](deploy/package.sh)의 SHA-256 체크섬에 GitHub `production` 환경의 `RELEASE_SIGNING_KEY`로 서명하고 GitHub Releases에 게시합니다. 서명 키는 Ed25519 PKCS#8 PEM 형식입니다.
2. 게시 직후 Actions의 `deploy` 작업이 배포 전용 SSH 계정으로 `deploy <태그> <커밋 SHA>`를 요청합니다. [배포 명령](deploy/sorsmea-deploy)은 요청 형식을 검사하고 [해당 버전의 systemd 서비스](deploy/systemd/sorsmea-update@.service)를 시작합니다. 주기적으로 릴리스를 조회하지 않습니다.
3. [업데이트 스크립트](deploy/sorsmea-update)는 지정한 태그에서 파일을 다운로드합니다. `/etc/sorsmea/release.pub`로 서명을 검증하고 체크섬, 태그와 커밋을 대조합니다. 같은 릴리스를 재요청하면 재시작을 생략하고 낮은 버전은 거부합니다.
4. 앱과 SSR을 전환하고 버전과 홈의 초기 HTML을 검사합니다. 활성화에 실패하면 직전 앱 버전이 있을 때 해당 버전으로 복귀합니다. DB 마이그레이션은 자동으로 되돌리지 않으므로 직전 버전과 호환되도록 작성합니다.
5. Actions가 [운영 버전](https://sorsmea.com/release.txt)의 태그와 커밋을 확인하고 SEO 및 브라우저 테스트를 실행합니다. 공개 사이트 검사는 배포 후에 실행되며 자동 복귀 대상에 포함되지 않습니다. 게시 후 배포만 재시도하려면 GitHub Actions의 Release에서 Run workflow를 선택하고 해당 릴리스의 태그를 지정합니다.

### 운영 서버 설정

서버는 Ubuntu 24.04 ARM64, PostgreSQL 16, Node 26을 사용합니다. 앱은 `/srv/sorsmea/current`에서 일반 사용자 `sorsmea`로 실행합니다. `/etc/sorsmea/app.env`에 운영 환경과 DB 연결 정보를 두고 `/srv/sorsmea/storage`를 릴리스 간 공유합니다. [Caddy](deploy/Caddyfile.sorsmea)는 `127.0.0.1:8000`으로 요청을 전달하고 `www`와 `care`를 경로와 쿼리를 보존해 대표 도메인으로 리디렉션합니다.

GitHub `production` 환경은 `v*` 태그만 허용합니다. `DEPLOY_HOST`에는 서버 주소, `DEPLOY_SSH_KEY`에는 전용 Ed25519 개인 키, `DEPLOY_KNOWN_HOSTS`에는 신뢰하는 경로에서 확인한 서버 공개 키를 `sorsmea-production ssh-ed25519 <공개 키>` 형식으로 등록합니다.

서버의 `sorsmea-deploy` 계정은 관리자와 분리합니다. 루트 소유의 `.ssh/authorized_keys`에는 `restrict,command="/usr/local/bin/sorsmea-deploy"` 옵션을 붙인 배포 공개 키만 등록합니다. [명령 스크립트](deploy/sorsmea-deploy)는 `/usr/local/bin/sorsmea-deploy`에 설치하고, [sudo 규칙](deploy/sorsmea-deploy.sudoers)은 `visudo -cf`로 검사한 뒤 `/etc/sudoers.d/sorsmea-deploy`에 0440 모드로 설치합니다.

서버의 서비스 정의와 프록시 설정은 앱 패키지와 분리합니다. [systemd 파일](deploy/systemd/)은 `/etc/systemd/system/`, 업데이트 스크립트는 `/usr/local/sbin/sorsmea-update`, Caddy 설정은 `/etc/caddy/Caddyfile`에 설치합니다. 서비스 정의를 변경하면 `sudo systemctl daemon-reload`를 실행합니다.

```sh
sudo systemctl status sorsmea sorsmea-ssr
sudo journalctl -u 'sorsmea-update@*' -u sorsmea -u sorsmea-ssr -n 80 --no-pager
```
