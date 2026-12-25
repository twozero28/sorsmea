# Sorsmea 개발 가이드

## 로컬 실행

Git, mise, rustup이 필요합니다. 저장소 루트에서 실행합니다.

```sh
mise trust
mise install
mise run setup
mise run dev
```

[로컬 홈](http://localhost:8000)에서 확인합니다. 개발 중에는 Vite가 Inertia SSR을 담당합니다.
개발 서버는 Ctrl+C로 종료합니다.

- Node 26과 pnpm 12는 [mise.toml](mise.toml), Rust 1.100은 [rust-toolchain.toml](rust-toolchain.toml)에서 선택합니다.
- mise로 전역 Rust를 관리한다면 `mise settings add idiomatic_version_file_enable_tools rust`로 프로젝트 툴체인 파일을 인식시킵니다. `mise exec -- rustup show active-toolchain`으로 확인합니다.
- `setup`은 없는 환경 파일만 만들고 의존성 설치, 앱 키 생성, SQLite 마이그레이션을 실행합니다. 기존 환경은 [.env.example](.env.example)의 `DB_CONNECTION`과 `DATABASE_URL`을 적용합니다.
- 세션·캐시·큐는 `storage/app/app.sqlite`, 아파트 자료는 `storage/app/apartments.sqlite`를 사용합니다. 둘 다 로컬 디스크에 두고 Git에서 제외합니다. 테스트는 [테스트 설정](src/testing.rs)에서 별도 메모리 DB로 격리합니다.
- 큐 작업이 필요할 때는 별도 터미널에서 `mise exec -- pnpm run dev:queue`를 실행합니다.

## 검증

`mise run check`로 Rust 포맷, Clippy, 테스트와 도구별 계산·입력 테스트, 프론트엔드 타입, 린트, SSR 및 수집기 빌드를 검사합니다.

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

## 온라인 전환과 날짜 자료

이전 버전의 등록을 해제하기 위해 [전환 스크립트](public/sw.js)를 배포 패키지에 유지합니다. CDN에서는 과거 `/sw.js?app=…` 주소까지 캐시를 무효화하고 새 파일을 반환하도록 설정합니다. 첫 온라인 재방문에 앱 전용 캐시만 지웁니다. 홈 화면 아이콘과 도구 기록은 유지합니다.

- 운영 빌드에서 [온라인 도구](tests/browser/online.test.mjs) 및 [접근성](tests/browser/accessibility.test.mjs)을 검사합니다.
- 공휴일이 추가되거나 변경되면 `@hyunbinseo/holidays-kr`의 연도별 자료를 확인하고 pnpm으로 갱신합니다. [영업일 계산](resources/js/date-calculator/business.ts)의 적용 범위와 기준일, README와 경계일 테스트를 함께 갱신합니다. 현재 자료 기준일은 2026년 9월 11일입니다.
- `korean-lunar-calendar`를 변경하면 [한국천문연구원 월별 음양력](https://astro.kasi.re.kr/kor/life/pageView/5)과 [연도별 표본](tests/fixtures/kasi-lunar.txt)을 대조합니다. 오른쪽 음력 날짜의 `L`은 윤달입니다. [계산 테스트](tests/expansion.test.ts)는 표본 151건과 지원 기간의 모든 날짜에 대한 양방향 변환을 검사합니다.

## 아파트 궁합

### 단지 자료 준비와 갱신

로컬에서 `mise exec -- pnpm run apartments:update`를 실행하면 처음에는 전국 자료를 받고 이후에는 갱신 시기를 확인합니다. 즉시 다시 받으려면 `apartments:refresh`, 이미 가공한 자료로 발행만 하려면 `apartments:publish`를 실행합니다. Node 26, pnpm 개발 의존성, curl과 unzip이 필요합니다.

원본과 중간 파일은 `APARTMENT_DIR`(기본 `storage/app/apartment-sources`), 단지 DB는 `APARTMENT_DATABASE`(기본 `storage/app/apartments.sqlite`)에 둡니다. [스키마](database/apartments.sql)는 앱과 수집기가 공유합니다. 새 원본과 기존 파일, SQLite 변경 기록을 함께 보관할 공간이 필요합니다. 배포 패키지에는 수집기와 스키마를 넣고 데이터는 제외합니다.

1. [다운로더](scripts/apartments/download.mjs)가 [한국부동산원 단지 식별정보](https://www.data.go.kr/data/15106861/fileData.do), [승강기 설치 건물 좌표](https://www.data.go.kr/data/15156424/fileData.do), [상가 정보](https://www.data.go.kr/data/15083033/fileData.do), [공원](https://www.data.go.kr/data/15012890/standard.do), [버스정류장](https://www.data.go.kr/data/15067528/fileData.do)을 가져옵니다.
2. [전처리](scripts/apartments/environment.mjs)에서 아파트 유형만 남기고 시군구·도로명·건물번호를 대조합니다. 승강기 좌표가 없으면 먼저 도로명, 다음으로 주소의 본번과 부번까지 일치하는 필지에서 상가 좌표를 찾습니다. 미정차 지점과 명칭이 없는 행은 제외하고, 이름과 좌표가 모두 같은 정류장은 한 번만 셉니다. 대표 지점과 실제 출입구가 다를 수 있습니다. 반경 2km 안의 공원과 600m 안의 정류장을 확인하지 못하면 각각 미확인으로 둡니다. 다른 지역 노선이 경유하는 것만으로 시군구 전체가 조사됐다고 판단하지 않습니다.
3. [발행](scripts/apartments/publish.mjs)은 [시도별 포함 여부](scripts/apartments/districts.mjs), 최소 3만 단지, 좌표 연결률 70%를 검사합니다. 광주와 전남은 통합 전후 명칭을 모두 인식합니다. 단지 수, 좌표 확인 수, 매매 연결 단지 수가 직전의 95% 미만이면 중단합니다. SQLite WAL 모드에서 수집기 하나만 쓰기 잠금을 잡고 기존 공개본은 계속 읽을 수 있습니다. 정상 완료하면 최근 두 버전을 남기고 실패하면 트랜잭션을 취소합니다. 같은 원본을 다시 발행할 때는 `mise exec -- pnpm run apartments:publish`만 실행합니다. 자료가 없는 설치에서는 순위 API가 503을 반환합니다.

### 운영 자동 갱신

[웹 서버](src/app.rs)가 시작될 때와 이후 1분마다 Laravel Rust의 [update-apartments Tick](src/apartments/update.rs)이 SQLite의 실행 기록을 확인합니다. 웹 서버 한 프로세스를 기준으로 하며 별도 타이머, cron, 큐 워커를 설치할 필요가 없습니다.

- 한국 시간 매월 5일 04시 이후 첫 확인 때 수집기를 실행합니다. 처음 시작하거나 점검으로 일정을 놓쳤으면 가장 최근 회차를 한 번 실행합니다. 완료한 회차는 서버를 다시 시작해도 반복하지 않습니다.
- 단지와 환경 자료는 처음이거나 분기가 바뀌었을 때 갱신합니다. 첫 환경 자료는 매매 수집 전에 발행해 매매 API 장애 중에도 추천을 제공합니다. `MOLIT_SERVICE_KEY`가 있으면 매달 이번 계약월과 직전 두 달을 다시 수집합니다. 중단된 수집부터 마치고, 놓친 회차의 정정 기간까지 포함합니다. 과거 수집 범위에서 새 행정구역 코드나 빠진 계약월이 발견되면 없는 파일만 보충합니다. 키가 없고 환경도 최신이면 새 자료를 발행하지 않습니다. 매매 수집이 중단된 상태에서 키 없이 환경을 갱신할 때는 직전 공개본의 단지별 거래와 집계 기준일을 유지합니다. 과거 거래 전체를 채우는 초기 수집은 별도로 진행합니다.
- 수집 중에는 다음 Tick이 겹치지 않습니다. 한 번에 최대 4시간 실행하고 실패하면 30분씩 기다려 두 번 더 시도합니다. 실패 횟수와 종료 시각은 `apartments.sqlite`의 `apartment_updates`에 남습니다. 마지막 시도도 실패하면 로그를 확인한 뒤 [운영 수동 갱신](#운영-환경에서-아파트-자료-수집)을 실행합니다.
- `APP_ENV=production`에서 기본으로 켜집니다. `APARTMENT_AUTO_UPDATE=false`로 끌 수 있습니다. 로컬에서 시험하려면 `mise exec -- pnpm run apartments:build`로 수집기를 빌드하고 `APARTMENT_AUTO_UPDATE=true`로 웹 서버를 시작합니다. 수집기는 갱신할 때만 Node 26으로 실행합니다.
- 자동·수동 수집이 공통으로 쓰는 키는 [웹 서비스](deploy/systemd/sorsmea.service)가 읽는 `/etc/sorsmea/apartments.env`에 둡니다. 운영 로그는 `sudo journalctl -u sorsmea -n 80 --no-pager`로 확인합니다.

### 매매 자료 연결

[국토교통부 상세 API](https://www.data.go.kr/data/15126468/openapi.do) 사용 권한이 있으면 작업 환경의 `MOLIT_SERVICE_KEY`에 키를 설정합니다. 시작과 종료 계약월을 YYYYMM으로 지정합니다.

```sh
mise exec -- pnpm run apartments:publish collect 202611 202612
```

- 과거 계약월은 제공 기간과 호출 한도에 맞춰 나누어 수집합니다. 중단되면 같은 기간을 다시 실행합니다. 초기 수집에서 이미 받은 지역·월은 날짜와 무관하게 건너뛰려면 마지막에 `--resume`을 붙입니다. 정정 확인 시에는 이 옵션을 빼고 실행합니다. 자동 갱신은 중단된 초기 수집과 정정 기간이 겹쳐도 정정 대상 월을 다시 확인합니다. 정정 수집 도중 날짜가 바뀌어도 이번 작업 시작일 이후 받은 파일은 재사용합니다.
- [수집기](scripts/apartments/sales.mjs)는 응답에 페이지 번호가 있으면 요청 번호와 대조하고 지역·계약월의 건수를 확인한 뒤 파일을 교체합니다. 수집 중에는 발행을 막고 실패하면 직전 공개본을 유지합니다. 해제 거래를 빼고 법정동 코드, 지번, 단지명 또는 건축물대장·도로명 별칭이 일치하는 단지를 연결합니다. [개편 지역](scripts/apartments/districts.mjs)은 과거 계약도 API의 현재 코드로 조회하며 법정동 이름으로 대조합니다. 화성시 오산동에서 여울동으로 바뀐 경우는 이전 법정동 코드까지 확인합니다. 단지명을 대조할 때 XML 기본 엔터티는 한 번만 복원합니다. 시군구를 넘나드는 신고는 다른 거래로 단지가 확인된 식별자에 지번과 이름까지 일치해야 합칩니다. 중복 후보나 식별자 충돌은 보류합니다. 정확한 전용면적별 마지막 계약일에 거래가 여러 건이면 모두 보존합니다.
- 일부 시군구 파일이 빠진 계약월 수는 결과 화면에 별도로 표시합니다. 미연결은 거래가 없다는 뜻이 아닙니다. 전체 과거 자료가 갖춰져야 마지막 거래가 오래된 면적도 비교할 수 있습니다. 매매가는 궁합에 영향을 주지 않습니다.

### 추천 규칙 1

[주거 희망과 실제 환경의 차이 연구](https://www.sciencedirect.com/science/article/pii/S0272494414000395)와 [국내 교통 소음 민감도 연구](https://www.mdpi.com/1660-4601/14/3/322)에서 선호와 환경의 차이, 개인별 민감도를 고려하는 방향을 참고했습니다. 아래 연결, 점수, 종료 기준은 서비스에서 정한 가설입니다. 주점 수는 소음 측정치로 해석할 수 없습니다.

| [문항](resources/js/apartments/questions.ts) 번호 | 첫 보기에서 추정하는 성향 | 주로 비교하는 값 |
| --- | --- | --- |
| 0~9 | 자연에 대한 관심 | 공원까지의 직선거리 |
| 10~19 | 이동의 자유 | 600m 내 정류장 수 |
| 20~29 | 여럿이 어울리는 즐거움 | 350m 내 상가 수 |
| 30~39 | 새로운 경험에 대한 관심 | 800m 내 업종 수 |
| 40~49 | 직접 참여하는 활동 선호 | 800m 내 여가 시설 수 |
| 50~59 | 자극에 대한 민감도 | 350m 내 주점 수 |

첫 보기는 코드에 적힌 순서이며 실제 표시 순서는 섞습니다. [브라우저](resources/js/apartments/adaptive.ts)가 각 성향을 두 번 이상 묻고, 모든 축에서 다음 답이 일으킬 예상 변화가 6.8 미만이면 종료합니다. 엇갈린 응답은 변화 가능성을 높이고 중요도를 낮춥니다. 20문항에서 종료하며 응답은 화면을 떠나면 사라집니다.

[서버](src/apartments.rs)는 상권 밀도는 과잉과 부족을 모두 반영하고 나머지 지표는 원하는 수준에 못 미칠수록 감점합니다. 확인한 지표의 가중평균을 궁합으로, 전체 중요도 중 확인한 비중을 단지의 상세 정보에 표시합니다. 좌표가 없거나 확인한 비중이 80% 미만이면 검색만 허용합니다. 순위는 반올림 전 점수와 단지 식별자로 정합니다. 원본과 규칙의 버전이 일치해야 페이지를 이어 볼 수 있습니다.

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
5. Actions가 [운영 버전](https://sorsmea.com/release.txt)의 태그와 커밋을 확인하고 SEO 및 브라우저 테스트를 실행합니다. 이어서 [운영 API 검사](deploy/check-apartments.mjs)가 전국 순위와 같은 버전의 단지 매매 내역을 직접 조회합니다. 가격 필터를 적용해 거래가 있는 단지의 최근 매매와 실제 내역을 대조합니다. 순위나 거래가 아직 준비되지 않았거나 자료 버전이 바뀌면 30초 간격으로 최대 15분간 기다립니다. 실거래가를 수집하지 않는 별도 설치에서만 검사 명령 끝에 `--allow-unpriced`를 추가합니다. 공개 사이트 검사 실패는 자동 복귀 대상에 포함되지 않습니다. 수집 로그를 확인하고 자료가 준비되면 실패한 검사 작업을 다시 실행합니다. 게시 후 배포만 재시도하려면 GitHub Actions의 Release에서 Run workflow를 선택하고 해당 릴리스의 태그를 지정합니다.

### 운영 서버 설정

서버는 Ubuntu 24.04 ARM64, Node 26, curl, unzip을 사용합니다. 앱은 `/srv/sorsmea/current`에서 일반 사용자 `sorsmea`로 실행합니다. `/etc/sorsmea/app.env`에 운영 환경과 DB 연결 정보를 두고 `/srv/sorsmea/storage`를 릴리스 간 공유합니다. [Caddy](deploy/Caddyfile.sorsmea)는 `127.0.0.1:8000`으로 요청을 전달하고 `www`와 `care`를 경로와 쿼리를 보존해 대표 도메인으로 리디렉션합니다.

첫 SQLite 배포 전에 기존 DB와 환경 파일을 백업하고 `/srv/sorsmea/storage/app`에 `sorsmea` 계정의 쓰기 권한을 부여합니다. 아래의 [웹 서비스 정의](deploy/systemd/sorsmea.service)를 먼저 설치하고 `sudo systemctl daemon-reload`를 실행합니다. 새 DB 마이그레이션은 빈 테이블을 만듭니다. 이전 세션과 미처리 작업을 유지하려면 전환 전에 별도 이관이 필요합니다.

자동 복귀 대상에 PostgreSQL 버전이 있는 동안은 기존 `app.env`의 DB 설정과 PostgreSQL 서비스를 유지합니다. 웹 서비스는 `current/database/sqlite.conf`가 있을 때만 [릴리스의 SQLite 설정](deploy/sqlite.conf)을 마지막에 적용합니다. 구버전으로 복귀하면 이 파일이 없어 다시 기존 DB로 연결합니다. 신규 설치는 `app.env`에 DB 설정을 추가할 필요가 없습니다.

실행 중인 DB는 SQLite 백업 기능으로 복사합니다. 복구 후에도 재수집과 해제 거래 반영에 필요한 `apartment-sources`를 보관합니다.

GitHub `production` 환경은 `v*` 태그만 허용합니다. `DEPLOY_HOST`에는 서버 주소, `DEPLOY_SSH_KEY`에는 전용 Ed25519 개인 키, `DEPLOY_KNOWN_HOSTS`에는 신뢰하는 경로에서 확인한 서버 공개 키를 `sorsmea-production ssh-ed25519 <공개 키>` 형식으로 등록합니다.

서버의 `sorsmea-deploy` 계정은 관리자와 분리합니다. 루트 소유의 `.ssh/authorized_keys`에는 `restrict,command="/usr/local/bin/sorsmea-deploy"` 옵션을 붙인 배포 공개 키만 등록합니다. [명령 스크립트](deploy/sorsmea-deploy)는 `/usr/local/bin/sorsmea-deploy`에 설치하고, [sudo 규칙](deploy/sorsmea-deploy.sudoers)은 `visudo -cf`로 검사한 뒤 `/etc/sudoers.d/sorsmea-deploy`에 0440 모드로 설치합니다.

서버의 서비스 정의와 프록시 설정은 앱 패키지와 분리합니다. [systemd 파일](deploy/systemd/)은 `/etc/systemd/system/`, 업데이트 스크립트는 `/usr/local/sbin/sorsmea-update`, Caddy 설정은 `/etc/caddy/Caddyfile`에 설치합니다. 서비스 정의를 변경하면 `sudo systemctl daemon-reload`를 실행합니다.

```sh
sudo systemctl status sorsmea sorsmea-ssr
sudo journalctl -u 'sorsmea-update@*' -u sorsmea -u sorsmea-ssr -n 80 --no-pager
```

### 운영 환경에서 아파트 자료 수집

운영 패키지에는 Node로 실행하는 수집기가 포함됩니다. 웹 서버의 자동 갱신이 끝난 뒤 서버에서 아래 함수를 정의하면 같은 계정과 작업 경로로 한 번 실행합니다. `APARTMENT_DATABASE`, `APARTMENT_DIR`, `MOLIT_SERVICE_KEY`를 지정할 때는 웹 서비스와 수동 수집이 함께 읽는 `/etc/sorsmea/apartments.env`에 둡니다. 설정을 바꾸면 웹 서비스도 재시작합니다.

```sh
collect_sorsmea_apartments() {
    sudo systemd-run --wait --pipe --collect --uid=sorsmea --gid=sorsmea \
        --working-directory=/srv/sorsmea/current --property=UMask=0027 \
        --property=EnvironmentFile=-/etc/sorsmea/apartments.env \
        /usr/local/bin/node --max-old-space-size=4096 bootstrap/apartments/run.js "$@"
}

# 첫 환경 자료 준비 또는 자동 갱신 실패 후 수동 갱신
collect_sorsmea_apartments scheduled

# 환경 자료 준비 후 과거 계약월을 호출 한도에 맞춰 나눠 수집
collect_sorsmea_apartments publish collect 202607 202609 --resume
```

중단된 과거 수집은 같은 시작월과 종료월로 다시 실행합니다. `--resume`은 기존 지역별 파일을 재사용하므로 정정·해제 확인 시에는 생략합니다. 수동 수집은 웹 서버의 월별 실행 기록을 변경하지 않습니다.
