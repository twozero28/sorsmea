import { useLocale } from '../i18n/useLocale';
import { useRef, useState, type FormEvent } from 'react';
import {
    Button,
    Dialog,
    DialogTrigger,
    Form,
    Heading,
    Input,
    Modal,
    ModalOverlay,
    TextField,
} from 'react-aria-components';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { money } from './describe';
import s from './Filters.module.css';

export type Filters = Record<string, string | number>;

interface Props {
    regions: string[];
    priced: boolean;
    filters: Filters;
    apply: (filters: Filters) => void;
}

const ranges = [
    { key: 'price', label: '매매가', unit: '만 원', valid: /^\d{1,9}$/, hint: '9자리 이내의 정수로 입력해 주세요.' },
    {
        key: 'area',
        label: '전용면적',
        unit: '㎡',
        valid: /^\d{1,4}(\.\d{1,4})?$/,
        hint: '9,999㎡ 이하로 소수점 넷째 자리까지 입력해 주세요.',
    },
    { key: 'year', label: '사용승인', unit: '년', valid: /^[1-9]\d{3}$/, hint: '연도를 네 자리로 입력해 주세요.' },
];

function summary(filters: Filters) {
    const labels = filters.region ? [String(filters.region)] : [];
    for (const { key, unit } of ranges) {
        const min = filters['min_' + key];
        const max = filters['max_' + key];
        if (min == null && max == null) continue;
        const format = (value: string | number) =>
            key === 'price' ? (value ? money(Number(value)) : '0원') : value + unit;
        if (min == null) labels.push(format(max) + ' 이하');
        else if (max == null) labels.push(format(min) + ' 이상');
        else labels.push(min === max ? format(min) : format(min) + ' ~ ' + format(max));
    }
    return labels;
}

function Conditions({ filters, regions, priced, apply }: Props) {
    const { t } = useLocale();

    const [error, setError] = useState<{ name: string; message: string }>();
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const values: Filters = {};
        const region = fields.get('region');
        if (typeof region === 'string' && region) values.region = region;
        function invalid(name: string, message: string) {
            setError({ name, message });
            form.querySelector<HTMLInputElement>('input[name="' + name + '"]')?.focus();
        }
        for (const { key, valid, hint } of ranges) {
            for (const name of ['min_' + key, 'max_' + key]) {
                const field = fields.get(name);
                const value = typeof field === 'string' ? field.trim() : '';
                if (!value) continue;
                if (!valid.test(value) || (key === 'area' && Number(value) > 9999)) return invalid(name, hint);
                values[name] = Number(value);
            }
            if (values['min_' + key] > values['max_' + key])
                return invalid('max_' + key, '최댓값을 최솟값 이상으로 입력해 주세요.');
        }
        apply(values);
    }
    return (
        <Form onSubmit={submit}>
            <div className={s.fields} onChange={() => setError(undefined)}>
                <label>
                    {t('시도')}
                    <select name="region" defaultValue={filters.region ?? ''}>
                        <option value="">{t('전국')}</option>
                        {regions.map((region) => (
                            <option key={region}>{region}</option>
                        ))}
                    </select>
                </label>
                {ranges
                    .filter(({ key }) => priced || key === 'year')
                    .map(({ key, label, unit }) => (
                        <fieldset key={key}>
                            <legend>
                                {t(label)} ({t(unit)})
                            </legend>
                            <div className={s.range}>
                                {['min_', 'max_'].map((prefix, i) => {
                                    const name = prefix + key;
                                    return (
                                        <Input
                                            key={name}
                                            name={name}
                                            aria-label={t(label) + ' ' + t(i ? '최댓값' : '최솟값')}
                                            aria-invalid={error?.name === name}
                                            aria-describedby={error?.name === name ? 'range-error' : undefined}
                                            inputMode={key === 'area' ? 'decimal' : 'numeric'}
                                            defaultValue={filters[name] ?? ''}
                                            placeholder={t(i ? '최대' : '최소')}
                                        />
                                    );
                                })}
                            </div>
                            {error?.name.endsWith('_' + key) && (
                                <p role="alert" id="range-error">
                                    {t(error.message)}
                                </p>
                            )}
                        </fieldset>
                    ))}
                {priced && <p>{t('전용면적별 최근 매매 중 가격과 면적이 모두 맞는 단지를 찾아요.')}</p>}
            </div>
            <div className={s.actions}>
                <Button onPress={() => apply({})}>{t('필터 초기화')}</Button>
                <Button type="submit">{t('적용하기')}</Button>
            </div>
        </Form>
    );
}

export default function ApartmentSearch(props: Props) {
    const { t } = useLocale();

    const { filters, apply } = props;
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const labels = summary(filters);
    const editing = filters.query && filters.query !== query.trim();
    function submit(conditions: Filters, text = query) {
        const values = { ...conditions };
        delete values.query;
        if (text.trim()) values.query = text.trim();
        apply(values);
    }
    return (
        <div id="apartment-search" className={s.search} tabIndex={-1}>
            <Form
                aria-label={t('단지 검색')}
                onSubmit={(event) => {
                    event.preventDefault();
                    submit(filters);
                }}
            >
                <TextField
                    name="query"
                    aria-label={t('아파트 이름 또는 주소')}
                    value={query}
                    onChange={setQuery}
                    maxLength={64}
                >
                    <Input
                        ref={input}
                        placeholder={t('단지명 또는 주소')}
                        enterKeyHint="search"
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
                        }}
                    />
                </TextField>
                {query && (
                    <Button
                        aria-label={t('검색어 지우기')}
                        onPress={() => {
                            setQuery('');
                            input.current?.focus();
                            if (filters.query) submit(filters, '');
                        }}
                    >
                        <X size={19} aria-hidden />
                    </Button>
                )}
                <Button type="submit" aria-label={t('검색하기')}>
                    <Search size={22} aria-hidden />
                </Button>
            </Form>
            <DialogTrigger isOpen={open} onOpenChange={setOpen}>
                <Button className={s.trigger} data-active={!!labels.length}>
                    <SlidersHorizontal size={19} aria-hidden />
                    {t('필터')}
                    {labels.length > 0 && ' ' + labels.length}
                </Button>
                <ModalOverlay isDismissable className={s.overlay}>
                    <Modal className={s.sheet}>
                        <Dialog className={s.dialog}>
                            <div className={s.header}>
                                <Heading slot="title">{t('검색 필터')}</Heading>
                                <Button slot="close" aria-label={t('필터 닫기')}>
                                    <X aria-hidden />
                                </Button>
                            </div>
                            <Conditions
                                {...props}
                                apply={(values) => {
                                    setOpen(false);
                                    submit(values);
                                }}
                            />
                        </Dialog>
                    </Modal>
                </ModalOverlay>
            </DialogTrigger>
            {!!(labels.length || editing) && (
                <div className={s.applied}>
                    <span>
                        {[editing ? '‘' + filters.query + '’ 검색 결과' : '', ...labels].filter(Boolean).join(' · ')}
                    </span>
                    <Button
                        onPress={() => {
                            setQuery('');
                            input.current?.focus();
                            apply({});
                        }}
                    >
                        {t('초기화')}
                    </Button>
                </div>
            )}
        </div>
    );
}
