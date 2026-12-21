export const scripts = ['히라가나', '가타카나'] as const;
export type Script = (typeof scripts)[number];
export const stages = ['기본 문자', '탁음', '반탁음', '요음', '촉음', '장음', '외래어 표기'] as const;
export type Stage = (typeof stages)[number];

export interface Item {
    glyph: string;
    roman: string;
    korean: string;
    sound: string;
    skill: string;
    script: Script;
    stage: Stage;
}

export interface Lesson {
    id: string;
    script: Script;
    stage: Stage;
    title: string;
    keys: string[];
}

export const items: Record<string, Item> = {};
export const lessons: Lesson[] = [];

function katakana(text: string) {
    return Array.from(text, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).join('');
}

function row(stage: Stage, glyphs: string, korean: string, roman: string, only?: Script) {
    const kana = glyphs.includes(' ') ? glyphs.split(' ') : Array.from(glyphs);
    const readings = roman.split(' ');
    const hints = korean.includes(' ') ? korean.split(' ') : Array.from(korean);
    for (const script of only ? [only] : scripts) {
        const keys = script === '가타카나' && !only ? kana.map(katakana) : kana;
        const rule = stage === '촉음' || stage === '장음';
        const title = rule ? stage + ' 읽기' : keys[0] + (stage === '요음' || stage === '외래어 표기' ? ' 묶음' : '행');
        const id = script + '-' + (rule ? stage : keys[0]);
        lessons.push({ id, script, stage, title, keys });
        keys.forEach((glyph, i) => {
            const sound = readings[i];
            items[glyph] = { glyph, script, stage, roman: sound, korean: hints[i], sound, skill: rule ? id : glyph };
        });
    }
}

row('기본 문자', 'あいうえお', '아이우에오', 'a i u e o');
row('기본 문자', 'かきくけこ', '카키쿠케코', 'ka ki ku ke ko');
row('기본 문자', 'さしすせそ', '사시스세소', 'sa shi su se so');
row('기본 문자', 'たちつてと', '타치츠테토', 'ta chi tsu te to');
row('기본 문자', 'なにぬねの', '나니누네노', 'na ni nu ne no');
row('기본 문자', 'はひふへほ', '하히후헤호', 'ha hi fu he ho');
row('기본 문자', 'まみむめも', '마미무메모', 'ma mi mu me mo');
row('기본 문자', 'やゆよ', '야유요', 'ya yu yo');
row('기본 문자', 'らりるれろ', '라리루레로', 'ra ri ru re ro');
row('기본 문자', 'わをん', '와오응', 'wa o n');
row('탁음', 'がぎぐげご', '가기구게고', 'ga gi gu ge go');
row('탁음', 'ざじずぜぞ', '자지즈제조', 'za ji zu ze zo');
row('탁음', 'だぢづでど', '다지즈데도', 'da ji zu de do');
row('탁음', 'ばびぶべぼ', '바비부베보', 'ba bi bu be bo');
row('반탁음', 'ぱぴぷぺぽ', '파피푸페포', 'pa pi pu pe po');

for (const [base, ko, stem] of [
    ['き', '캬큐쿄', 'ky'],
    ['し', '샤슈쇼', 'sh'],
    ['ち', '챠츄쵸', 'ch'],
    ['に', '냐뉴뇨', 'ny'],
    ['ひ', '햐휴효', 'hy'],
    ['み', '먀뮤묘', 'my'],
    ['り', '랴류료', 'ry'],
    ['ぎ', '갸규교', 'gy'],
    ['じ', '쟈쥬죠', 'j'],
    ['び', '뱌뷰뵤', 'by'],
    ['ぴ', '퍄퓨표', 'py'],
]) {
    row('요음', base + 'ゃ ' + base + 'ゅ ' + base + 'ょ', ko, stem + 'a ' + stem + 'u ' + stem + 'o');
}

row('촉음', 'きって きっぷ がっこう', '킷테 킷푸 각코오', 'kitte kippu gakkou', '히라가나');
row('촉음', 'ベッド カップ バッグ', '벳도 캇푸 박구', 'beddo kappu baggu', '가타카나');
row(
    '장음',
    'おかあさん とけい ひこうき こおり',
    '오카아상 토케에 히코오키 코오리',
    'okaasan tokee hikooki koori',
    '히라가나',
);
row('장음', 'コーヒー ケーキ タクシー', '코오히이 케에키 타쿠시이', 'koohii keeki takushii', '가타카나');

row('외래어 표기', 'シェ ジェ チェ', '셰제체', 'she je che', '가타카나');
row('외래어 표기', 'ティ トゥ テュ', '티투튜', 'ti tu tyu', '가타카나');
row('외래어 표기', 'ディ ドゥ デュ', '디두듀', 'di du dyu', '가타카나');
row('외래어 표기', 'イェ ウィ ウェ ウォ', '예위웨워', 'ye wi we wo', '가타카나');
row('외래어 표기', 'ファ フィ フェ フォ フュ', '파피페포퓨', 'fa fi fe fo fyu', '가타카나');
row('외래어 표기', 'ツァ ツィ ツェ ツォ', '차 치 체 초', 'tsa tsi tse tso', '가타카나');
row('외래어 표기', 'クァ クィ クェ クォ グァ', '콰퀴퀘쿼과', 'kwa kwi kwe kwo gwa', '가타카나');
row('외래어 표기', 'ヴァ ヴィ ヴ', '바비부', 'va vi vu', '가타카나');
row('외래어 표기', 'ヴェ ヴォ ヴュ', '베보뷰', 've vo vyu', '가타카나');

export const guide: Record<Stage, string> = {
    '기본 문자':
        '한 글자씩 소리 내어 읽어 보세요. 마지막 묶음의 を는 보통 お와 같은 소리가 나요. ん은 한 박자의 콧소리예요.',
    탁음: '오른쪽 위에 두 점이 붙어요. か와 が를 비교해 보세요. じ와 ぢ, ず와 づ는 보통 같은 소리가 나요.',
    반탁음: '오른쪽 위의 작은 동그라미를 찾아보세요. は・ば・ぱ처럼 표시가 바뀌면 소리도 달라져요.',
    요음: '작은 ゃ・ゅ・ょ는 앞 글자와 함께 한 박자로 읽어요. きや는 두 박자, きゃ는 한 박자예요. ぢゃ・ぢゅ・ぢょ는 드물게 쓰여요.',
    촉음: '작은 っ이나 ッ에서 한 박자 멈췄다가 다음 소리를 내세요. きって는 き・っ・て, 세 박자예요.',
    장음: '같은 모음을 한 박자 더 길게 읽어요. とけい의 い, ひこうき의 う와 コーヒー의 ー에 주목하세요.',
    '외래어 표기':
        '작은 글자와 앞 글자를 합쳐 한 박자로 읽어요. ミルクティー의 ティ처럼요. ヴ는 표기와 달리 バ행 소리로도 읽어요.',
};
export const pairs = [
    ['シ', 'ツ'],
    ['ソ', 'ン'],
    ['ク', 'ケ'],
    ['ぬ', 'め'],
    ['わ', 'れ'],
    ['さ', 'き'],
];
export function course(script: Script) {
    return lessons.filter((l) => l.script === script);
}
export function label(key: string) {
    return items[key].korean + ' · ' + items[key].roman;
}
export function soundGroup(key: string) {
    return items[key].sound.replace(/^v/, 'b');
}

// 박자 단위로 읽을 때 앞 모음을 연장하거나 한 박자 쉬는 위치
export const beats: Record<string, number[]> = {
    きって: [1],
    きっぷ: [1],
    がっこう: [1],
    ベッド: [1],
    カップ: [1],
    バッグ: [2],
    おかあさん: [2],
    とけい: [2],
    ひこうき: [2],
    こおり: [1],
    コーヒー: [1, 3],
    ケーキ: [1],
    タクシー: [3],
};
