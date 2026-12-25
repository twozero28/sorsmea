import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const outDir = 'bootstrap/apartments';

// 운영 서버에서는 pnpm이나 소스 체크아웃 없이 Node만으로 수집기를 실행한다.
await build({
    configFile: false,
    publicDir: false,
    ssr: { noExternal: true },
    build: {
        ssr: 'scripts/apartments/run.mjs',
        outDir,
        license: { fileName: 'licenses.json' },
        minify: false,
    },
});

const licenses = JSON.parse(readFileSync(`${outDir}/licenses.json`, 'utf8'));
if (!licenses.length) throw Error('수집기 의존성의 라이선스 목록이 비어 있습니다.');

const notices = licenses.map(({ name, version, identifier, text }) => {
    // 이 버전의 npm 배포본에는 LICENSE가 없어 같은 커밋의 원문을 사용한다.
    if (!text && name === '@nodable/entities' && version === '3.1.0' && identifier === 'MIT') {
        text = readFileSync('public/licenses/nodable-entities-3.1.0.txt', 'utf8');
    }
    if (!text?.trim()) throw Error(`${name}@${version}의 라이선스 원문을 확인하세요.`);

    const license = identifier ? ` (${identifier})` : '';
    return `## ${name} - ${version}${license}\n\n${text.trim()}\n`;
});
writeFileSync(`${outDir}/THIRD-PARTY.md`, '# Licenses\n\n' + notices.join('\n'));
