import { build } from 'vite';

// 운영 서버에서는 pnpm이나 소스 체크아웃 없이 Node만으로 수집기를 실행한다.
await build({
    configFile: false,
    publicDir: false,
    ssr: { noExternal: true },
    build: {
        ssr: 'scripts/apartments/run.mjs',
        outDir: 'bootstrap/apartments',
        license: { fileName: 'THIRD-PARTY.md' },
        minify: false,
    },
});
