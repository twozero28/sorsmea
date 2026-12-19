import { draw } from './draw.ts';

// 먼저 도착 순서를 균등하게 뽑고, 이웃한 두 줄을 바꾸는 가로선으로 그 순서를 만든다.
export function ladder(size: number, order = draw(size, size, false)) {
    const lanes = Array.from({ length: size }, (_, i) => i);
    const rungs = draw(size - 1, Math.max(5, size), true);
    function swap(left: number) {
        [lanes[left], lanes[left + 1]] = [lanes[left + 1], lanes[left]];
    }
    rungs.forEach(swap);
    for (const [destination, player] of order.entries()) {
        for (let lane = lanes.indexOf(player); lane > destination; lane--) {
            rungs.push(lane - 1);
            swap(lane - 1);
        }
    }
    return rungs;
}

export function trace(start: number, rungs: number[]) {
    let index = start;
    const points = [[index, 0]];
    rungs.forEach((left, i) => {
        if (index !== left && index !== left + 1) return;
        points.push([index, i + 1]);
        index = index === left ? left + 1 : left;
        points.push([index, i + 1]);
    });
    points.push([index, rungs.length + 1]);
    return { index, points };
}
