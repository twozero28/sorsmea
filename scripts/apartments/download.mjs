import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
async function portal(path, ...args) {
    const { stdout } = await run(
        'curl',
        ['-fsSL', '--retry', '2', '--max-time', '300', 'https://www.data.go.kr/' + path, ...args],
        { maxBuffer: 4 * 1024 * 1024 },
    );
    return stdout;
}

async function download(id, name, temp, metadata, names) {
    const page = await portal('data/' + id + '/fileData.do');
    const key = page.match(new RegExp("fn_fileDataDown\\('" + id + "',\\s*'([^']+)'"))?.[1];
    if (!key) throw Error('공개 파일을 찾을 수 없습니다. ' + id);
    const params = new URLSearchParams({
        publicDataDetailPk: key,
        publicDataPk: id,
        atchFileId: '',
        fileDetailSn: '1',
        publicDataTyCode: 'PR0051',
    });
    const file = JSON.parse(await portal('tcs/dss/selectFileDataDownload.do', '-d', params.toString()));
    if (!file.status || !file.atchFileId || !file.fileDetailSn) throw Error('공개 파일 확인 실패 ' + id);
    const query = new URLSearchParams({ atchFileId: file.atchFileId, fileDetailSn: file.fileDetailSn });
    await portal('cmm/cmm/fileDownload.do?' + query, '-o', temp + '/' + name);
    metadata[id] = file.dataSetFileDetailInfo.dataNm;
    names.push(name);
    console.log(metadata[id]);
}

async function parks(temp, metadata, names) {
    const id = '15012890';
    const header = await portal('download/columList.json?pk=' + id + '&ext=JSON');
    const { totalCount, tableVO, fileName } = JSON.parse(header);
    if (!(totalCount > 0)) throw Error('전국 공원 자료를 확인하세요.');
    await writeFile(temp + '/header.json', header);
    names.push('header.json');
    const query = new URLSearchParams({ publicDataPk: id });
    for (const column of tableVO.colNmList) query.append('colNmList', column);
    query.set('totalCount', totalCount);
    query.set('svcTableNm', tableVO.svcTableNm);
    query.set('perPage', '10000');
    for (let page = 1; page <= Math.ceil(totalCount / 10000); page++) {
        const name = 'park' + page + '.json';
        query.set('page', page);
        await portal('download/standard.json?' + query, '-o', temp + '/' + name);
        names.push(name);
    }
    metadata[id] = fileName;
    console.log(fileName, totalCount);
}

export async function downloadEnvironment(dir) {
    await mkdir(dir, { recursive: true });
    const temp = await mkdtemp(dir + '/download-');
    const names = [];
    const metadata = {};
    try {
        await parks(temp, metadata, names);
        await download('15106861', 'reb.csv', temp, metadata, names);
        for (const id of ['15067528', '15156424', '15083033']) await download(id, id + '.data', temp, metadata, names);
        await writeFile(temp + '/sources.json', JSON.stringify({ downloaded: new Date(), files: metadata }));
        for (const name of [...names, 'sources.json']) await rename(temp + '/' + name, dir + '/' + name);
    } finally {
        await rm(temp, { recursive: true, force: true });
    }
}
