import type { Answer, Preference } from './adaptive.ts';
import { questions } from './questions.ts';

export const dimensions = ['공원 접근성', '버스 정류장', '상권의 활기', '업종 다양성', '여가 활동', '주점이 적은 환경'];
const titles = [
    '계절을 모으는 산책가',
    '발길 따라 떠나는 여행자',
    '사람 사이를 걷는 이야기꾼',
    '골목마다 새로움을 찾는 탐험가',
    '가만히 있기 힘든 모험가',
    '고요한 시간을 지키는 관찰자',
];
const stories = [
    '작은 풍경의 변화에 자주 마음이 움직였어요. 일상에서 초록을 만날 수 있게 공원과의 거리를 살폈어요.',
    '한곳에 오래 머무는 것보다 바로 움직일 수 있는 자유를 골랐어요. 가까운 버스 정류장이 얼마나 많은지 살폈어요.',
    '여럿이 어울리는 장면에 끌렸어요. 사람을 만나기 좋은 상권이 가까운 곳을 찾았어요.',
    '익숙한 길에서도 처음 보는 장면을 찾는 편이에요. 서로 다른 업종이 모인 곳을 눈여겨봤어요.',
    '구경보다 직접 해 보는 즐거움을 골랐어요. 몸을 움직이고 취미를 즐길 시설을 살폈어요.',
    '내 리듬을 방해받지 않는 순간을 좋아했어요. 밤의 분위기를 가늠할 단서로 주변 주점 수를 살폈어요.',
];
export function describe(preferences: Preference[], answers: Answer[]) {
    const order = preferences.map((p, i) => ({ i, priority: p.weight })).sort((a, b) => b.priority - a.priority);
    const main = order[0].i;
    // 추천에는 여러 성향을 섞지만 선택을 설명할 때는 해당 문항의 실제 답을 따른다.
    const direction = answers.reduce((sum, a) => sum + (questions[a.id].axis === main ? a.value : 0), 0);
    if (order[0].priority < 37 || direction === 0 || (direction < 0 && main !== 2)) {
        return {
            title: '나만의 균형을 찾는 여행자',
            story: '서로 다른 장면을 고르게 골랐어요. 어느 한 가지보다 여러 조건의 균형을 살폈어요.',
        };
    }
    if (direction < 0) {
        return {
            title: '한적한 골목을 좋아하는 산책가',
            story: '마음 맞는 몇 사람과 보내는 시간을 자주 골랐어요. 가게가 너무 빽빽하지 않은 곳을 찾았어요.',
        };
    }
    return { title: titles[main], story: stories[main] };
}
export function facts(index: number, value: number | null, park?: string, t: (s: string) => string = (s) => s) {
    if (value === null) return t('자료 미확인');
    switch (index) {
        case 0:
            return (park ?? t('공원')) + ' ' + t('약') + ' ' + value.toLocaleString('ko-KR') + 'm';
        case 1:
            return t('반경 600m 안에 정류장') + ' ' + value + t('곳');
        case 2:
            return t('반경 350m 안에 상가') + ' ' + value + t('곳');
        case 3:
            return t('800m 안에') + ' ' + value + t('개 업종');
        case 4:
            return t('800m 안에 관련 시설') + ' ' + value + t('곳');
        default:
            return t('350m 안에 주점') + ' ' + value + t('곳');
    }
}
export function money(amount: number) {
    const units = Math.floor(amount / 10000);
    const rest = amount % 10000;
    return (
        [units ? units + '억' : '', rest ? rest.toLocaleString('ko-KR') + '만' : ''].filter(Boolean).join(' ') + ' 원'
    );
}
export function oldSale(date: string, today: string) {
    return String(Number(date.slice(0, 4)) + 1) + date.slice(4) <= today;
}

// 상권은 원하는 정도보다 붐빌 때와 한산할 때를 구분한다.
export function matchReason(index: number, value: number, target: number, good: boolean) {
    if (index === 2 && !good) {
        return value > 850 * (target / 100) ** 2 ? '기대한 것보다 번잡할 수 있어요' : '기대한 것보다 한산할 수 있어요';
    }
    const messages = good
        ? [
              '공원까지 거리가 취향에 잘 맞아요',
              '가까운 곳에서 버스를 탈 수 있어요',
              '동네의 활기가 취향에 잘 맞아요',
              '다양한 가게를 둘러보기 좋아요',
              '가까이에서 즐길 거리를 찾기 좋아요',
              '주변에 주점이 적은 편이에요',
          ]
        : [
              '산책할 공원이 조금 멀 수 있어요',
              '가까운 버스 정류장이 적을 수 있어요',
              '',
              '가게 종류가 기대보다 적을 수 있어요',
              '여가 시설이 조금 부족할 수 있어요',
              '근처에 주점이 생각보다 많을 수 있어요',
          ];
    return messages[index];
}
