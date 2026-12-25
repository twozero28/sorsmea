import { readFile, writeFile, rename } from 'node:fs/promises';
import { readBuildings, surroundings } from './environment.mjs';

export async function prepareEnvironment(dir) {
    const environment = JSON.parse(await readFile(dir + '/sources.json', 'utf8'));
    const buildings = await readBuildings(dir);
    console.log('아파트', buildings.length, '건물 좌표 대조', buildings.filter((b) => b.location).length);
    await surroundings(dir, buildings);
    console.log('좌표 확인', buildings.filter((b) => b.location).length);
    await writeFile(dir + '/buildings.tmp', JSON.stringify({ environment, buildings }));
    await rename(dir + '/buildings.tmp', dir + '/buildings.json');
}
