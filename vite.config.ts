import inertia from '@inertiajs/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, lazyPlugins } from 'vite-plus';

export default defineConfig(({ isSsrBuild }) => ({
    build: { minify: true, ssrManifest: false, license: { fileName: 'THIRD-PARTY.md' } },
    // 배포 서버에서 node_modules 없이 SSR을 실행한다.
    ssr: isSsrBuild ? { noExternal: true } : undefined,
    lint: {
        ignorePatterns: ['public/**', 'bootstrap/ssr/**', 'bootstrap/apartments/**', 'storage/**', 'target/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        ignorePatterns: ['**/*.md', 'resources/views/**'],
    },
    plugins: lazyPlugins(() => [
        laravel({
            input: 'resources/js/app.tsx',
            refresh: ['resources/views/**'],
            // The Rust server uses HTTP by default.
            detectTls: false,
        }),
        inertia({ ssr: { host: '127.0.0.1', sourcemap: false } }),
        react(),
    ]),
    server: {
        host: 'localhost',
        // The app writes to storage/ and Cargo to target/: neither is a change to the frontend.
        watch: { ignored: ['**/storage/**', '**/target/**'] },
    },
}));
