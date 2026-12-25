# Sorsmea 라이선스와 브랜드 이용

소스 코드와 기술 문서에는 [MIT 라이선스](LICENSE.md)를 적용합니다. 코드를 수정하거나 상업적으로 이용할 수 있습니다. 코드의 사본이나 상당 부분을 배포할 때는 기존 저작권 고지와 라이선스 전문을 함께 제공해 주세요.

## 브랜드와 이미지

Sorsmea 이름과 워드마크, [파비콘](public/favicon.svg)과 파생 아이콘, [홈 및 분류별 삽화](https://github.com/twozero28/sorsmea/tree/main/resources/images), [공유 이미지](public/share/)는 MIT 라이선스 적용 대상에서 제외합니다. 저장소를 포크하거나 로컬에서 실행하고 기여하는 과정에서는 그대로 사용할 수 있습니다. 프로젝트를 소개하거나 출처를 표시할 때도 Sorsmea 이름을 사용할 수 있습니다.

별도 서비스를 공개하거나 재배포할 때는 자체 이름과 이미지로 교체해 주세요. 브랜드나 삽화를 그대로 사용하려면 먼저 [저장소 소유자](https://github.com/twozero28)의 허락을 받아 주세요. 법령이나 GitHub 이용약관에서 허용하는 이용에는 이 제한을 적용하지 않습니다.

`resources/images/`의 삽화 6종은 모두 Sorsmea 프로젝트를 위해 AI로 생성했습니다. 홈에는 `train.webp`와 `train-mobile.webp`를, 도구 화면에는 `valley.webp`, `market.webp`, `desk.webp`, `festival.webp`를 사용합니다.

[이미지 생성 스크립트](https://github.com/twozero28/sorsmea/blob/main/scripts/seo-assets.mjs)는 도구 삽화와 제목으로 공유 이미지를 만들고 파비콘 SVG에서 앱 아이콘을 만듭니다. 원본을 교체하면 공유 이미지와 아이콘도 다시 생성해 주세요.

## 일본어 합성 음성

`public/kana/v2/`의 MP3 파일에는 [VOICEVOX Nemo 이용 약관](https://voicevox.hiroshiba.jp/nemo/term/)과 [VOICEVOX 소프트웨어 이용 약관](https://voicevox.hiroshiba.jp/term/)이 적용됩니다. 음성을 이용할 때는 VOICEVOX Nemo를 사용했다고 표시해야 하며 기계학습에 사용할 수 없습니다. 다른 사람에게 이용을 허락할 때는 [음성 고지](public/kana/NOTICE.txt)에 명시된 의무도 함께 전달하고 지키도록 해야 합니다.

## 글꼴과 외부 라이브러리

[Pretendard](public/licenses/pretendard.txt)와 [나눔명조](public/licenses/nanum-myeongjo.txt)는 각각 SIL Open Font License 1.1을 따릅니다. 그 밖의 외부 라이브러리와 아이콘에는 각 프로젝트의 라이선스가 적용됩니다.

배포 패키지에는 Rust 의존성 고지 `THIRD-PARTY-RUST.txt`와 클라이언트, SSR, 아파트 수집기별 `THIRD-PARTY.md`가 들어 있습니다. 수집기에 포함된 `@nodable/entities` 3.1.0의 [MIT 고지](public/licenses/nodable-entities-3.1.0.txt)는 [해당 버전의 소스 커밋](https://github.com/nodable/val-parsers/blob/ac48e7ea591da372be023a481875c747535812b3/LICENSE)에서 가져왔습니다.
