import type { Language } from '../../i18n/languages.ts';
import { storyNumber, type Game } from './core/game.ts';
import speakers from '../../../data/dwtd/speakers.json' with { type: 'json' };

const replies: Record<string, string> = speakers;
export type Texts = Record<string, string>;

const dialogue: Record<string, string[]> = {
    D01: ['*', 'dan'],
    D02: ['*', 'bern'],
    D03: ['*', 'king', 'bern'],
    D04: ['*', 'dan'],
    M001: ['*', 'dan'],
    M002: ['*', 'king', 'keeper'],
    F002: ['*', 'mir'],
    E001: ['*', 'dan'],
    E002: ['*', '*'],
    E200: ['king', 'lea', '*'],
    F001: ['*', 'dan'],
    LAST: ['*', 'mir', 'mir'],
    HAND: ['*', 'mir', '*'],
    VISIT: ['*', 'mir'],
    H1: ['*', 'attendant', '*'],
    H2: ['*', 'mir'],
    P05: ['*', 'king', 'bern'],
    P06: ['isa', 'king', 'isa'],
    P07: ['*', 'or', 'king'],
    P08: ['bern', '*'],
    P09: ['mir', 'king', 'mir'],
    P10: ['*', 'mir', '*'],
    P11: ['*', 'bern', 'veteran'],
    P12: ['*', 'dan', 'king'],
    P13: ['*', 'veteran'],
    P14: ['or', '*'],
    P15: ['*', 'citizen'],
    P16: ['citizen', '*'],
    P17: ['king', 'veteran', '*'],
};
const lines = {
    keeper: ['창고지기', 'Granary keeper', '蔵番', '管粮人', 'Responsable del granero'],
    attendant: ['시종', 'Attendant', '侍従', '侍从', 'Ayudante'],
    names: [
        '여기 백열일곱 분은 잘 계십니다. 맨 아랫칸은 아직 비워 뒀고요.',
        'All 117 are still here. I left the bottom space blank.',
        '百十七人、皆ご無事です。一番下は空けてあります。',
        '一百一十七位都在。最下一格还空着。',
        'Aquí siguen los ciento diecisiete. El último hueco sigue libre.',
    ],
    plank: [
        '이 문엔 이름 대신 발자국이 남았습니다. 광장 아이들이 매일 타고 놀거든요.',
        'Footprints instead of names. The children in the square ride it every day.',
        '名前の代わりに足跡が。広場の子供たちが毎日乗って遊ぶんです。',
        '没刻名字，倒印满了脚丫。广场上的孩子天天骑着玩。',
        'En vez de nombres hay huellas. Los niños de la plaza se suben a diario.',
    ],

    isa: ['이사', 'Isa', 'イサ', '伊莎', 'Isa'],
    or: ['오르', 'Or', 'オル', '奥尔', 'Or'],
    veteran: ['병사', 'Soldier', '兵士', '士兵', 'Soldado'],
    guest: ['백성', 'Petitioner', '民', '百姓', 'Súbdito'],
    lea: ['레아', 'Lea', 'レア', '莉娅', 'Lea'],

    king: ['왕', 'King', '王', '国王', 'Rey'],
    bern: ['베른', 'Bern', 'ベルン', '贝恩', 'Bern'],
    dan: ['단', 'Dan', 'ダン', '丹', 'Dan'],
    mother: ['베른의 어머니', 'Bern’s mother', 'ベルンの母', '贝恩的母亲', 'Madre de Bern'],
    villager: ['마을 주민', 'Villager', '村人', '村民', 'Vecina'],
    parent: ['병사의 어머니', 'A soldier’s mother', '兵士の母', '士兵的母亲', 'Madre de un soldado'],
    citizen: ['문밖의 목소리', 'A voice outside', '扉の向こう', '门外的声音', 'Una voz tras la puerta'],
    mir: ['미르', 'Mir', 'ミル', '米尔', 'Mir'],
    start: ['……무슨 소리냐?', '…What’s that racket?', '……何の騒ぎだ？', '……外面什么动静？', '¿Qué… qué es ese ruido?'],
    crowd: [
        '폐하, 백성들이 찾아왔습니다.',
        'Your subjects are here, Sire.',
        '陛下。民が参っております。',
        '陛下，百姓们来见您了。',
        'Majestad, su pueblo ha venido a verlo.',
    ],
    how: [
        '이 아침부터? 몇 명이나?',
        'At this hour? How many?',
        'こんな朝早くに？ 何人だ？',
        '一大清早的？来了几个？',
        '¿A estas horas? ¿Cuántos son?',
    ],
    count: [
        '……백열일곱 명입니다.',
        '…One hundred and seventeen.',
        '……百十七人でございます。',
        '……一百一十七位。',
        '…Ciento diecisiete.',
    ],
    what: ['뭐?', 'How many?!', '何だと？', '多少？！', '¡¿Cuántos?!'],
    oath: [
        '어제 대관식에서 그러셨잖습니까. 억울한 일이 있는 자는 누구든 찾아오라고요.',
        'At your coronation yesterday, you invited anyone with a grievance to come and see you.',
        '昨日の戴冠式で、無念なことがあれば誰でも訪ねてこいと仰せに。',
        '您昨天在加冕礼上说，谁受了委屈，尽管来找您。',
        'Ayer, en la coronación, dijo que viniera a verlo todo aquel que tuviera alguna queja.',
    ],
    door: [
        '침실 문이 안쪽으로 휘었다. 경첩이 두 번 삐걱거렸다.',
        'The bedroom door bows inward. The hinges creak twice.',
        '寝室の扉が内側にたわみ、蝶番が二度きしんだ。',
        '寝室的门往里一弯，合页吱呀响了两声。',
        'La puerta del dormitorio cede un poco. Las bisagras chirrían dos veces.',
    ],
    first: [
        '참고로 첫 번째 손님은 목수입니다. 저 문이 곧 떨어질 것 같답니다.',
        'Our first visitor is a carpenter, incidentally. He says that door’s about to come off.',
        'ちなみに先頭は大工です。あの扉がもうすぐ外れそうだと。',
        '巧了，排头一位是木匠。他说那扇门快掉了。',
        'Por cierto, el primero es carpintero. Dice que esa puerta está a punto de caerse.',
    ],
    wake: [
        '쿵, 쿵, 쿵. 로엔의 스물두 살 왕은 왕관보다 먼저 슬리퍼를 찾았다.',
        'Bang, bang, bang. At twenty-two, the king of Roen reaches for his slippers before his crown.',
        'ドンドンドン。二十二歳のロエン王がまず探したのは、王冠よりも履き物だった。',
        '咚，咚，咚。罗恩二十二岁的国王醒来，先找拖鞋，再找王冠。',
        'Toc, toc, toc. A sus veintidós años, el rey de Roen busca las zapatillas antes que la corona.',
    ],
    remove: [
        '문도 데려오라셨죠? 자, 내려놓습니다. 발 조심하십시오.',
        'You asked me to bring the door, too. Mind your toes.',
        '扉もご一緒に、と。では下ろしますよ。お足元にご注意を。',
        '您说把门也带上。那我放下了，当心脚。',
        'Pidió que trajera también la puerta. Cuidado con los pies.',
    ],
    ink: [
        '일흔다섯…… 폐하, 장부가 다 찼습니다.',
        'Seventy-five… Sire, that’s the last page.',
        '七十五……陛下、帳面がいっぱいです。',
        '七十五……陛下，簿子写满了。',
        'Setenta y cinco… Majestad, ya no me queda papel.',
    ],
    carve: [
        '저, 제가 일흔여섯 번째인데요. 저 문에 제 이름을 새겨도 될까요?',
        'Excuse me, I’m number seventy-six. Could I carve my name on the door?',
        'あの、七十六番です。そこにある扉に名前を彫ってもいいですか？',
        '那个，我是第七十六个。能把名字刻在门上吗？',
        'Perdón, soy el setenta y seis. ¿Puedo grabar mi nombre en la puerta?',
    ],
    hand: [
        '글을 모르면…… 손바닥으로 써도 돼요?',
        'I can’t write. Can I use my hand instead?',
        '字が書けないんだけど……手のひらでもいい？',
        '我不会写字……按个手印行吗？',
        'No sé escribir… ¿Vale la huella de mi mano?',
    ],
    basin: [
        '제 아들이 새치기를 한 건 맞습니다. 헌데 물이 줄을 서겠습니까?',
        'Yes, my son jumped the queue. Do you suppose the river will wait its turn?',
        'うちの息子が割り込んだのは確かです。ですが、水は順番を待ってくれますかね？',
        '我儿子是插了队。可您说，河水肯排队吗？',
        'Sí, mi hijo se ha colado. Pero ¿cree que el río va a esperar su turno?',
    ],
};
export const extra = {
    skip: ['읽은 대사 넘기기', 'Skip read dialogue', '既読部分をスキップ', '跳过已读对话', 'Saltar diálogo leído'],
    current: ['현재 기록', 'Current records', '現在の記録', '当前记录', 'Registros actuales'],
    temporary: [
        '저장소를 읽지 못해 임시로 진행합니다. 종료 전 백업을 저장하세요.',
        'Storage unavailable. Export a backup before leaving.',
        '保存できません。終了前にバックアップしてください。',
        '存储不可用，退出前请导出备份。',
        'No se puede guardar. Exporta una copia antes de salir.',
    ],
    site: ['사이트 언어 사용', 'Use site language', 'サイトに合わせる', '跟随网站', 'Idioma del sitio'],
    backup: ['백업 저장', 'Export backup', 'バックアップ保存', '导出备份', 'Exportar copia'],
    restore: ['백업 복원', 'Restore backup', '復元', '恢复备份', 'Restaurar copia'],
    replace: [
        '현재 기록 전체를 이 백업으로 바꿀까요?',
        'Replace all records with this backup?',
        'このデータで全記録を上書きしますか？',
        '用此备份替换全部记录吗？',
        '¿Sustituir todos los registros por esta copia?',
    ],
    stale: [
        '다른 탭에서 저장했어요. 새로고침해 주세요.',
        'Another tab saved changes. Reload this page.',
        '別のタブで保存されました。再読み込みしてください。',
        '其他标签页已保存。请刷新。',
        'Otra pestaña guardó cambios. Actualiza la página.',
    ],
    no3d: [
        '3D를 불러올 수 없어 글로 진행해요.',
        '3D unavailable. Continue in text mode.',
        '3Dを表示できないため文章で続けます。',
        '3D 不可用，继续文字模式。',
        'No se pudo cargar el 3D. Puedes seguir leyendo.',
    ],
    reveal: ['결말 공개', 'Reveal ending', '結末を公開', '公开结局', 'Mostrar desenlace'],
    save: ['이미지 저장', 'Save image', '画像を保存', '保存图片', 'Guardar imagen'],
    link: ['게임 링크 복사', 'Copy game link', 'リンクをコピー', '复制游戏链接', 'Copiar enlace'],
    copied: ['복사했어요', 'Copied', 'コピーしました', '已复制', 'Copiado'],
    share: ['공유', 'Share', '共有', '分享', 'Compartir'],
};
export function localize(lang: Language, values: Record<string, string[]>) {
    const i = ['ko', 'en', 'ja', 'zh-Hans', 'es'].indexOf(lang);
    return Object.fromEntries(Object.entries(values).map(([k, row]) => [k, row[i]]));
}
export function speakerKind(lang: Language, name: string) {
    const labels = localize(lang, lines);
    if (name === labels.villager || name === labels.parent) return 'mother';
    for (const role of ['king', 'dan', 'mir', 'bern', 'lea', 'or', 'isa', 'veteran', 'mother']) {
        if (name === labels[role]) return role;
    }
    return [labels.citizen, labels.guest, labels.attendant, labels.keeper].includes(name) ? 'citizen' : '';
}
export function say(t: Texts, id: string) {
    const [prefix, target] = id.split('-');
    if (prefix === 'HAND' || prefix === 'VISIT')
        return t[prefix + '.say'].replace('{0}', t['M' + storyNumber(target) + '.title']);
    return t[id + '.say'] ?? t[id];
}
export function heading(t: Texts, key: string) {
    return t[key + '.title'] ?? t[key];
}
export function reaction(t: Texts, id: string) {
    return t[id + '.after'] ?? (id.startsWith('HAND-') ? t['HAND.after'] : '');
}
// 과거에 내린 왕명과 방금 고른 답을 구분한다. 임종에 불러온 약속은 방문 선택보다 앞선다.
function recalled(game: Game) {
    if (game.k === 'E098') return game.log.find((e) => e.k === 'P09')?.id;
    if (game.from) return game.from.quote;
    const latest = game.log.at(-1);
    if (latest?.dest === game.k && (game.done || /^(LM|LF|X)/.test(game.k))) return latest.id;
    return undefined;
}
function signedDoor(game: Game) {
    return game.k === 'D01' && game.log.find((e) => e.k === 'P02')?.id;
}

export function beatCount(game: Game) {
    const start: Record<string, number> = { P01: 9, P02: 3, P03: 2, P04: 2 };
    if (start[game.k]) return start[game.k];
    const count = dialogue[game.k]?.length ?? (replies[game.k] ? 2 : 1);
    return count + game.echo.length + Number(!!recalled(game)) + (signedDoor(game) ? 2 : 0);
}
export function scene(game: Game, lang: Language, t: Texts): string[][] {
    const d = localize(lang, lines);
    const body = t[game.k + '.body'];
    switch (game.k) {
        case 'P01':
            return [
                ['', d.wake],
                [d.king, d.start],
                [d.bern, d.crowd],
                [d.king, d.how],
                [d.bern, d.count],
                [d.king, d.what],
                [d.bern, d.oath],
                ['', d.door],
                [d.bern, d.first],
            ];
        case 'P02':
            return [
                [d.dan, d.remove],
                [d.mir, d.ink],
                [d.citizen, d.carve],
            ];
        case 'P03':
            return [
                ['', body],
                [d.citizen, d.hand],
            ];
        case 'P04':
            return [
                ['', body],
                [d.mother, d.basin],
            ];
    }
    const quote = recalled(game);
    const beats = game.echo.map((id) => [t.echo, t[game.k + '.echo.' + id]]);
    const choice = signedDoor(game);
    if (choice) beats.unshift([t.former, say(t, choice)], [d.dan, choice === 'P02-1' ? d.names : d.plank]);
    if (quote) {
        const speaker = game.from || game.k === 'E098' ? t.former : d.king;
        beats.unshift([speaker, say(t, quote)]);
    }
    function speaker(actor: string) {
        if (actor === 'mother' && game.k === 'D37') return d.parent;
        if (actor === 'mother' && (game.k === 'D17' || game.k === 'D62')) return d.villager;
        const role = actor === 'bern' && game.flags.has('bern_gone') ? 'mir' : actor;
        return role === '*' ? '' : role === 'citizen' ? d.guest : d[role];
    }
    const script = dialogue[game.k];
    if (script) {
        for (const [i, actor] of script.entries()) beats.push([speaker(actor), t[game.k + '.line.' + i]]);
    } else {
        beats.push(['', body]);
        const actor = replies[game.k];
        if (actor) beats.push([speaker(actor), t[game.k + '.reply']]);
    }
    return beats;
}
