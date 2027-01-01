import { forForm } from '../i18n/translate.ts';
import { amount as readAmount, money } from '../regions/amount.ts';
import type { Result } from '../types/tools.ts';
import { InputError, text } from './input.ts';

export function settle(data: FormData): Result {
    const won = money(data);
    const t = forForm(data);
    const ids = data.getAll('member').filter((id) => typeof id === 'string');
    const labels = ids.map((id, i) => text(data, 'member' + id).normalize('NFC') || t('참석자 ' + (i + 1)));
    const numbered = new Set(labels).size !== labels.length;
    const people = labels.map((label, i) => ({
        name: numbered ? i + 1 + '. ' + label : label,
        paid: 0,
        share: 0,
    }));
    const details: Result['rows'] = [];
    const rounds: number[] = [];
    for (const [index, id] of data
        .getAll('round')
        .filter((id) => typeof id === 'string')
        .entries()) {
        const key = 'amount' + id;
        const total = readAmount(data, key, 1, 1e12);
        const payer = people[ids.indexOf(text(data, 'payer' + id))];
        if (!payer) throw new InputError(key, '이 차수의 결제자를 선택해 주세요.');
        const present = people.filter((_, i) => data.has('present' + id + '-' + ids[i]));
        if (!present.length) throw new InputError(key, '이 차수에 참석한 사람을 선택해 주세요.');
        payer.paid += total;
        rounds.push(details.length);
        details.push([t(index + 1 + '차') + ' · ' + payer.name + ' ' + t('결제'), won(total)]);
        present.forEach((person, i) => {
            const amount = Math.floor(total / present.length) + Number(i < total % present.length);
            person.share += amount;
            details.push([person.name, won(amount)]);
        });
    }

    // 각자의 선결제액을 먼저 빼고 남은 금액만 주고받는다.
    const transfers: Result['rows'] = [];
    const balances = people.map((person) => ({ name: person.name, balance: person.paid - person.share }));
    const creditors = balances.filter((item) => item.balance > 0);
    let next = 0;
    for (const debtor of balances) {
        while (debtor.balance < 0) {
            const creditor = creditors[next];
            const amount = Math.min(-debtor.balance, creditor.balance);
            creditor.balance -= amount;
            debtor.balance += amount;
            transfers.push([debtor.name + ' → ' + creditor.name, won(amount)]);
            if (!creditor.balance) next++;
        }
    }
    const totals: Result['rows'] = people.map((p) => [p.name + ' ' + t('부담액'), won(p.share)]);
    return {
        value: transfers.length ? transfers.length + '건' : '정산 완료',
        label: '최종 송금',
        literal: { rowNames: true },
        rows: [...transfers, ...totals, ...details],
        dividers: [transfers.length, ...rounds.map((start) => transfers.length + totals.length + start)],
    };
}
