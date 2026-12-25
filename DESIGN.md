---
name: Sorsmea
description: 누구나 편하게 읽고 바로 쓸 수 있는 생활 도구와 배움의 공간
colors:
  paper: "#FCF9EE"
  primary: "#103F33"
  body: "#294C40"
  description: "#355348"
  accent: "#B33816"
  mark: "#DE4923"
  emphasis: "#943217"
  rule: "#BDC5B5"
  field: "#FFFDF6"
  field-border: "#637D6E"
  focus: "#0C568C"
  result: "#F8EDD7"
  hover: "#F3EFDE"
  peach: "#F4D7B9"
  sage: "#D5E6CE"
  on-primary: "#FFFFFF"
typography:
  display:
    fontFamily: Nanum Myeongjo
    fontSize: 3.35rem
    fontWeight: 800
    lineHeight: 1.26
    letterSpacing: -0.065em
  section:
    fontFamily: Nanum Myeongjo
    fontSize: 2.12rem
    fontWeight: 800
  tool:
    fontFamily: Pretendard
    fontSize: 1.625rem
    fontWeight: 720
    letterSpacing: -0.035em
  body:
    fontFamily: Pretendard
    fontSize: 1.25rem
    fontWeight: 500
    lineHeight: 1.55
    letterSpacing: -0.022em
  action:
    fontFamily: Pretendard
    fontSize: 1.375rem
    fontWeight: 650
    lineHeight: 1.4
rounded:
  field: 6px
  button: 8px
  dialog: 12px
spacing:
  inline: 0.5rem
  compact: 1rem
  row: 1.25rem
  section: 2.5rem
components:
  page:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.body}"
    typography: "{typography.body}"
  focus-ring:
    backgroundColor: "{colors.focus}"
    width: 4px
  logo-dot:
    backgroundColor: "{colors.mark}"
  nav-active:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.accent}"
  tool-row-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.description}"
  row-divider:
    backgroundColor: "{colors.rule}"
    height: 1px
  icon-warm:
    backgroundColor: "{colors.peach}"
    textColor: "{colors.primary}"
  icon-cool:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.primary}"
  search-outline:
    backgroundColor: "{colors.field-border}"
    width: 1.5px
  search-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.primary}"
    rounded: "{rounded.button}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.button}"
    typography: "{typography.action}"
  tool-result:
    backgroundColor: "{colors.result}"
    textColor: "{colors.emphasis}"
---

# Sorsmea 디자인 가이드

## 방향

Sorsmea는 회원가입 없이 필요한 도구를 찾아 바로 쓰는 생활·학습 사이트다. 잘 편집한 생활 잡지처럼 미색 지면 위에 큰 제목과 또렷한 본문을 놓는다. 처음 온 사람도 무엇을 누르면 어떤 결과를 얻는지 알 수 있어야 한다.

**읽기와 조작을 먼저 확보한다.** 공간이 부족하면 장식을 덜고 열을 줄인다. 글씨를 줄이거나 설명을 말줄임표로 자르지 않는다. 홈에는 지금 쓸 수 있는 도구와 분류만 노출한다.

## 색상과 그림

| 역할 | 토큰과 사용법 |
| --- | --- |
| 지면과 활자 | 전체 배경은 `paper`, 제목과 주요 동작은 짙은 녹색 `primary`, 본문과 도구 설명은 각각 `body`, `description`을 쓴다. |
| 주홍색 | `accent`는 현재 메뉴의 글자와 밑줄, 추천 표제에 쓴다. 밝은 `mark`는 워드마크 끝의 작은 점에만 쓴다. |
| 구분선 | 큰 영역은 `primary` 3px, 도구 행 사이는 `rule` 1px로 나눈다. 입력란 경계에는 더 진한 `field-border`를 쓴다. |
| 결과 | `result` 바탕에 핵심 값과 단위를 `emphasis`로 함께 표시한다. 오류는 별도 설명과 아이콘으로 구분한다. |

- 워드마크는 Georgia Bold로 조판한 **Sorsmea**와 주홍색 점으로 구성한다. 누르면 홈으로 이동한다.
- 추천 그림은 주제와 연결된 일상 풍경을 빈티지 판화풍으로 표현한다. 가로 약 2:1 구도에 인쇄 질감을 살리고 글자는 그림 밖에 둔다. 잘리는 가장자리에는 중요한 사물을 배치하지 않는다.
- 도구 아이콘은 짙은 녹색 선으로 그리고, 뒤에 살구색이나 연녹색 원을 살짝 비껴 놓는다. 같은 기능에는 같은 아이콘을 쓴다. 본문 배경에는 질감이나 장식 무늬를 넣지 않는다.

## 글꼴과 큰 글씨

제목에는 나눔명조 ExtraBold, 메뉴·설명·입력·숫자에는 Pretendard Variable을 쓴다. 한글은 어절 단위로 줄을 바꾸고 긴 문자열은 영역 안에서 끊는다. 줄 수를 고정하지 않는다.

| 역할 | 넓은 화면 | 모바일 |
| --- | ---: | ---: |
| 대표 제목 | 3.35rem | 1.95rem |
| 구역 제목 | 2.12rem | 1.85rem |
| 도구 이름 | 1.625rem | 1.5rem |
| 본문·도구 설명·입력 | 1.25rem | 1.25rem |
| 메뉴 | 1.3125rem | 1.125rem |
| 주요 버튼 | 1.375rem | 1.3125rem |

헤더에 **글자 크기**와 **가− / 가+**를 둔다. 브라우저 기본 글꼴 크기를 기준으로 100% → 115% → 130% 세 단계를 제공한다. 기본값이 16px이면 도구 설명은 20 → 23 → 26px이다. 브라우저 확대도 허용한다.

- 선택한 단계를 이 기기에 저장하고 다음 방문과 화면 이동에 유지한다. 저장할 수 없어도 현재 화면에서는 조절할 수 있어야 한다.
- 조절 버튼에 ‘글자 작게’, ‘글자 크게’라는 이름을 부여한다. 변경한 비율을 보조 기술에 알리고 양 끝에서 해당 버튼의 비활성 상태를 표시한다.
- 확대 시 입력값과 키보드 초점을 보존한다. 대화상자와 계산 결과에도 같은 배율을 적용한다.

## 화면 구성

모바일 한 열을 기준으로 설계한 뒤 공간이 넉넉할 때 열과 설명을 추가한다. 본문은 너비 91%, 최대 1232px로 가운데 정렬한다. 큰 구역 사이에는 약 40px, 도구 행 안에는 위아래 16~20px을 둔다. 제목과 여백, 구분선으로 위계를 만든다. 모든 항목을 그림자 있는 카드로 감싸지 않는다.

1. **헤더**에 워드마크, 분류 메뉴, 화면 테마와 글자 크기 조절을 둔다. 기본 테마는 기기 설정을 따르며 밝게 또는 어둡게 고정할 수 있다. 현재 위치는 글자색과 밑줄로 함께 표시한다.
2. **홈 추천**은 한 번에 하나만 보여 준다. 왼쪽 그림 55%, 간격 5%, 오른쪽은 짧은 표제·명조 제목·설명·주요 버튼 순이다. 추천할 도구가 없으면 목록부터 시작한다.
3. **도구 목록**은 ‘전체 도구’, ‘보관함’, ‘도구 검색’ 다음에 배치한다. 각 행은 아이콘, 도구 이름, 한 문장 설명, 이동 표시로 구성한다. 행 전체를 하나의 조작 영역으로 만든다.
4. **검색·분류·보관함**에서는 추천을 접고 결과를 먼저 보여 준다. 결과가 없으면 이유와 ‘전체 보기’를 제공한다. 도구에서 돌아오면 이전 검색어와 목록 위치를 복원한다.
5. **최근 사용**은 기본 홈의 검색란 아래에만 보여 주고 기록을 따로 지울 수 있게 한다.

| 조건 | 배치 변화 |
| --- | --- |
| 1220px 이하 또는 글자 확대 시 | 워드마크와 글자 조절 아래로 분류 메뉴를 옮긴다. |
| 1000px 이하 또는 글자 크기 130% | 도구 목록을 두 열에서 한 열로 바꾼다. |
| 840px 이하 | 추천 그림 아래에 내용을 놓고 검색란은 독립된 한 줄로 펼친다. |
| 800px 이하 | 도구 화면에서는 분류 메뉴 양끝에 목록으로 돌아가기와 보관함 버튼을 둔다. 제목 옆 그림은 공간이 부족하면 생략한다. |
| 600px 이하 | 홈 추천 버튼은 본문 너비로 펼친다. 도구의 실행과 초기화는 나란히 놓고, 글자가 길거나 커지면 세로로 쌓는다. |
| 465px 이하에서 글자 확대 | 분류 메뉴를 두 열로 줄바꿈하고 도구 행의 장식 아이콘을 생략한다. 워드마크로 홈에 돌아갈 수 있게 한다. |

## 도구와 상호작용

- **도구 화면**은 이름과 용도 → 입력 → 실행 → 결과 순으로 읽히게 한다. 검색을 통해 바로 들어온 사람도 필요한 단위와 계산 기준을 알 수 있게 한다.
- **날짜 계산기**는 기본 글자 크기에서 너비 360px부터 여섯 탭을 한 줄에 놓는다. 더 좁거나 글자를 키워 공간이 부족하면 세 개씩 두 줄로 놓는다.
- **입력**에는 항상 보이는 이름과 단위를 붙인다. 예시는 ‘정가(원)’, ‘할인율(%)’이다. 한글 조합 중에는 Enter로 검색이나 제출을 실행하지 않는다.
- **실행**은 ‘할인가 계산하기’처럼 결과를 예측할 수 있는 동사로 쓴다. 주요 버튼은 높이 58px 이상, 일반 조작 영역은 너비 44px·높이 48px 이상 확보한다.
- **결과**는 입력 가까이에 유지한다. 예를 들어 ‘결제 금액 20,000원’을 크게, ‘5,000원 절약’을 그 아래에 둔다. 결과 변경은 초점을 뺏지 않고 알린다.
- **오류**가 나면 입력을 보존하고 해당 항목 아래에 ‘할인율은 0부터 100 사이로 입력해 주세요’처럼 고치는 방법을 적는다.
- **키보드**로 본문 건너뛰기, 검색, 도구 실행, 결과 확인이 가능해야 한다. 초점은 `focus` 4px 외곽선과 4px 간격으로 표시한다. 대화상자를 닫으면 실행한 곳으로 초점을 돌린다.
- **광고**를 넣을 때는 ‘광고’라고 표시하고 공간을 미리 확보한다. 입력과 결과 사이, 버튼 바로 옆, 본문을 가리는 위치에는 넣지 않는다.

## 화면 검수

- [ ] 320px, 390px, 1440px에서 글자 크기 세 단계와 브라우저 200% 확대를 확인한다. 가로 스크롤, 겹침, 잘린 글자나 버튼이 없어야 한다.
- [ ] 키보드만으로 도구를 검색하고 실행한 뒤 목록으로 돌아온다. 검색 결과 없음, 잘못된 입력, 긴 결과도 확인한다.
- [ ] 일반 글자 대비는 4.5:1 이상, 조작에 필요한 경계와 초점 표시는 인접 배경과 3:1 이상 확보한다. 색상 없이도 현재 위치와 오류를 구분할 수 있어야 한다.
- [ ] 글자 크기를 바꾸고 새로고침한 뒤 설정이 유지되는지 확인한다. 화면 낭독기로 버튼 이름, 배율, 결과와 오류가 전달되는지 점검한다.
