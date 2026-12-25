import { mkdir, readFile } from 'node:fs/promises';
import { downloadEnvironment } from './download.mjs';
import { prepareEnvironment } from './prepare.mjs';
import { buildCatalog, openCatalog, updateCatalog } from './publish.mjs';
import { collect } from './sales.mjs';
import { scheduledUpdate } from './schedule.mjs';

const dir = process.env.APARTMENT_DIR ?? 'storage/app/apartment-sources';
const key = process.env.MOLIT_SERVICE_KEY;
const [mode, action, from, to, resume] = process.argv.slice(2);
if (!['scheduled', 'refresh', 'publish'].includes(mode) || (action && (mode !== 'publish' || action !== 'collect')))
    throw Error('scheduled, refresh, publish 또는 publish collect YYYYMM YYYYMM을 사용하세요.');

await mkdir(dir, { recursive: true });
const db = openCatalog(process.env.APARTMENT_DATABASE ?? 'storage/app/apartments.sqlite');
try {
    if (mode === 'scheduled' && !key) console.log('매매 인증키가 없어 실거래가 수집을 건너뜁니다.');
    const sources =
        mode === 'scheduled'
            ? await scheduledUpdate(db, dir, key, loadEnvironment)
            : await updateCatalog(db, manualUpdate);
    if (sources) console.log('전국 자료 교체 완료', sources);
    else console.log('이번 분기 환경 자료가 이미 최신입니다.');
} finally {
    db.close();
}

async function manualUpdate() {
    const data = await loadEnvironment(mode === 'refresh');
    if (action === 'collect') await collect(dir, data.buildings, key, from, to, resume === '--resume');
    return buildCatalog(dir, data);
}

async function loadEnvironment(refresh) {
    if (refresh) {
        await downloadEnvironment(dir);
        await prepareEnvironment(dir);
    }
    return JSON.parse(await readFile(dir + '/buildings.json', 'utf8'));
}
