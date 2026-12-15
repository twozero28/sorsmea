# Sorsmea

회원가입 없이 이용하는 생활 도구와 학습 공간입니다. [날짜 계산기](http://localhost:8000/tools/date-calculator)에서 날짜 차이, 더하기·빼기, 디데이, 기념일과 나이를 계산할 수 있습니다. 날짜는 한국 시간을 기준으로 하며 입력값은 브라우저 안에서 처리합니다.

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

`mise run check`로 Rust 포맷, Clippy, 테스트와 날짜 계산 테스트, 프론트엔드 타입, 린트, SSR 빌드를 검사합니다. 테스트에는 PostgreSQL이 필요합니다.

운영용 빌드를 로컬에서 확인할 때는 개발 서버를 먼저 종료합니다.

```sh
mise exec -- cargo build --release --locked
mise exec -- pnpm run build:ssr
mise exec -- pnpm run ssr
```

SSR 서버를 실행해 둔 채 다른 터미널에서 `APP_DEBUG=false INERTIA_SSR=true ./target/release/sorsmea`를 실행합니다.
`curl -fsS http://localhost:8000/`으로 초기 HTML의 제목과 본문을 확인합니다. SSR 서버에 연결할 수 없어도 응답은 200일 수 있습니다.

[디자인 가이드](DESIGN.md) · [Laravel Rust 설치](https://laravel.com/rust/docs/installation) · [Inertia SSR](https://laravel.com/rust/docs/inertia#server-side-rendering)

## 라이선스와 브랜드 이용

소스 코드와 기술 문서에는 [MIT 라이선스](LICENSE.md)를 적용합니다. 코드를 수정하거나 상업적으로 이용할 수 있습니다. 코드의 사본이나 상당 부분을 배포할 때는 기존 저작권 고지와 라이선스 전문을 함께 제공해 주세요.

Sorsmea 이름과 워드마크, [파비콘](public/favicon.svg), [날짜 계산기 삽화](resources/images/valley.webp)는 MIT 라이선스 적용 대상에서 제외합니다. 저장소를 포크하거나 로컬에서 실행하고 기여하는 과정에서는 그대로 사용할 수 있습니다. 프로젝트를 소개하거나 출처를 표시할 때도 Sorsmea 이름을 사용할 수 있습니다.

별도 서비스를 공개하거나 재배포할 때는 자체 이름과 이미지로 교체해 주세요. 브랜드나 삽화를 그대로 사용하려면 먼저 [저장소 소유자](https://github.com/twozero28)의 허락을 받아 주세요. 법령이나 GitHub 이용약관에서 허용하는 이용에는 이 제한을 적용하지 않습니다.

[Pretendard](public/licenses/pretendard.txt)와 [나눔명조](public/licenses/nanum-myeongjo.txt)는 각각 SIL Open Font License 1.1을 따릅니다. 그 밖의 외부 라이브러리와 아이콘에는 각 프로젝트의 라이선스가 적용됩니다.
