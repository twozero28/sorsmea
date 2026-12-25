import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Input, Label, TextField } from 'react-aria-components';
import { ArrowRight, ArrowLeft, Compass, MapPin, RotateCcw, Search, Trophy } from 'lucide-react';
import { type Answer, type Preference, model, profile } from './adaptive';
import { describe, dimensions, facts, money, oldSale } from './describe';
import { jumpToSection } from '../layouts/SiteLayout';
import s from './Match.module.css';

interface Sale {
    date: string;
    price: number;
    area: number;
}
interface Building {
    code: string;
    name: string;
    address: string;
    road: string;
    year: number | null;
    location: [number, number] | null;
    rank: number | null;
    score: number | null;
    coverage: number;
    fit: (number | null)[];
    facts: (number | null)[];
    park?: string;
    latest: Sale[];
}
interface Ranking {
    revision: number;
    date: string;
    ranked: number;
    count: number;
    offset: number;
    pageSize: number;
    sources: {
        total: number;
        regions: string[];
        priced: number;
        sales?: {
            from: string;
            to: string;
            months: number;
            partialMonths?: number;
            districts: number;
            checked: string;
        };
        environment?: { files: Record<string, string> };
    };
    items: Building[];
}
type Filters = Record<string, string | number>;

function LatestPrice({ sales, today }: { sales: Sale[]; today: string }) {
    // 서버가 필터에 맞는 면적별 최근 거래를 계약일 내림차순으로 보내 준다.
    const [latest] = sales;
    if (!latest) return <small className={s.noPrice}>매매 실거래 기록 미확인</small>;

    const { area, date } = latest;
    const prices = sales.filter((sale) => sale.area === area && sale.date === date).map((sale) => sale.price);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    return (
        <div className={s.latestPrice}>
            <strong className={s.amount}>
                <span>{money(low)}</span>
                {high !== low && <span>~ {money(high)}</span>}
            </strong>
            <div className={s.meta}>
                전용 {area}㎡ · <time dateTime={date}>{date.replaceAll('-', '.')}</time> 매매 실거래
                {prices.length > 1 && ' ' + prices.length + '건'}{' '}
                {oldSale(date, today) && <span className={s.accent}>1년 이상 경과</span>}
            </div>
        </div>
    );
}

function Sales({ sales, today }: { sales: Sale[]; today: string }) {
    return (
        <ul className={s.sales}>
            {sales.map(({ area, price, date }, i) => (
                <li key={i}>
                    <span>
                        전용 {area}㎡ · {date}
                    </span>
                    <strong>{money(price)}</strong>
                    {oldSale(date, today) && <span className={s.accent}>1년 이상 지난 거래</span>}
                </li>
            ))}
        </ul>
    );
}

interface HistoryProps {
    code: string;
    revision: number;
    today: string;
    refresh: () => void;
}

function History({ code, revision, today, refresh }: HistoryProps) {
    const [data, setData] = useState<Sale[]>();
    const [status, setStatus] = useState<'idle' | 'busy' | 'failed' | 'expired'>('idle');
    async function load() {
        setStatus('busy');
        try {
            const response = await fetch('/api/apartments/' + revision + '/' + code + '/sales', {
                headers: { Accept: 'application/json' },
            });
            if (response.status === 409) {
                setStatus('expired');
                return;
            }
            if (!response.ok) throw Error();
            setData((await response.json()) as Sale[]);
            setStatus('idle');
        } catch {
            setStatus('failed');
        }
    }
    if (status === 'expired') {
        return (
            <>
                <p role="alert">거래 자료가 바뀌었어요. 같은 검색 조건으로 순위를 다시 계산해 주세요.</p>
                <Button onPress={refresh}>새 자료로 다시 계산하기</Button>
            </>
        );
    }
    return data ? (
        <Sales sales={data} today={today} />
    ) : (
        <Button isDisabled={status === 'busy'} onPress={() => void load()}>
            {status === 'failed'
                ? '거래 내역 다시 불러오기'
                : status === 'busy'
                  ? '불러오는 중'
                  : '전체 거래 내역 보기'}
        </Button>
    );
}

function Apartment({
    b,
    position,
    preferences,
    revision,
    today,
    refresh,
}: Omit<HistoryProps, 'code'> & {
    b: Building;
    position: number;
    preferences: Preference[];
}) {
    const known = b.fit.flatMap((fit, i) => (fit === null ? [] : [{ i, fit, weight: preferences[i].weight }]));
    const best = known.filter(({ fit }) => fit >= 75).sort((a, c) => c.fit * c.weight - a.fit * a.weight)[0];
    const weak = known.toSorted((a, c) => (100 - c.fit) * c.weight - (100 - a.fit) * a.weight)[0];
    const reason = (i: number) => facts(i, b.facts[i], b.park);
    return (
        <li className={s.apartment}>
            <div>
                <strong className={s.accent}>
                    {b.rank ? (
                        <>
                            {position !== b.rank && '결과 ' + position.toLocaleString() + '위 · '}
                            전국 {b.rank.toLocaleString()}위
                        </>
                    ) : (
                        '순위 산정 보류'
                    )}
                </strong>
                <h3>{b.name}</h3>
                <LatestPrice sales={b.latest} today={today} />
                <div className={s.meta}>
                    {b.address}
                    {b.year ? ' · ' + b.year + '년 사용승인' : ''}
                </div>
            </div>
            <div className={s.score}>
                {b.rank && <strong>궁합 {b.score}점</strong>}
                <span>자료 충실도 {b.coverage}%</span>
            </div>
            <div className={s.details}>
                {b.rank && best && (
                    <p>
                        잘 맞는 조건 · {dimensions[best.i]} ({reason(best.i)})
                    </p>
                )}
                {!b.rank && (
                    <p>
                        {b.location
                            ? '중요한 환경 자료를 확인하지 못했어요. 미확인 항목은 ' +
                              dimensions.filter((_, i) => b.facts[i] === null).join(', ') +
                              '입니다.'
                            : '단지 좌표를 확인할 수 없어 주변 환경을 비교하지 못했어요.'}
                    </p>
                )}
                {b.rank && weak && weak.fit < 75 && (
                    <p>
                        아쉬운 조건 · {dimensions[weak.i]} ({reason(weak.i)})
                    </p>
                )}
                <details>
                    <summary>주변 환경과 거래 내역</summary>
                    <a
                        href={'https://map.naver.com/p/search/' + encodeURIComponent(b.address)}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <MapPin size={18} aria-hidden /> {b.road || b.address} 지도에서 보기
                    </a>
                    <dl>
                        {dimensions.map((label, i) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{reason(i)}</dd>
                            </div>
                        ))}
                    </dl>
                    <small>단지 대표 지점에서 잰 직선거리예요. 주점 수는 소음 측정값과 다를 수 있어요.</small>
                    {b.latest.length > 0 && (
                        <>
                            <h4>조건에 맞는 면적별 최근 매매</h4>
                            <Sales sales={b.latest} today={today} />
                            <History code={b.code} revision={revision} today={today} refresh={refresh} />
                        </>
                    )}
                </details>
            </div>
        </li>
    );
}

function FiltersForm({
    regions,
    priced,
    apply,
}: {
    regions: string[];
    priced: boolean;
    apply: (filters: Filters) => void;
}) {
    const [error, setError] = useState('');
    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const values: Filters = {};
        for (const [key, value] of fields) {
            if (typeof value !== 'string') continue;
            const text = value.trim();
            if (!text) continue;
            if (key === 'query' || key === 'region') {
                values[key] = text;
                continue;
            }
            const valid = key.endsWith('year')
                ? /^[1-9]\d{3}$/
                : key.endsWith('area')
                  ? /^\d{1,4}(\.\d{1,4})?$/
                  : /^\d{1,9}$/;
            if (!valid.test(text)) {
                setError('연도는 네 자리, 면적은 소수점 넷째 자리까지, 금액은 9자리 이내의 정수로 입력해 주세요.');
                return;
            }
            values[key] = Number(text);
        }
        for (const field of ['area', 'price', 'year']) {
            if (values['min_' + field] > values['max_' + field]) {
                setError('최솟값을 최댓값 이하로 입력해 주세요.');
                return;
            }
        }
        setError('');
        apply(values);
    }
    return (
        <form
            id="apartment-search"
            tabIndex={-1}
            aria-label="단지 검색"
            className={s.filters}
            onSubmit={submit}
            onReset={() => {
                setError('');
                apply({});
            }}
        >
            <TextField name="query" maxLength={64}>
                <Label>아파트 이름 또는 주소</Label>
                <Input placeholder="단지명, 동네, 도로명" enterKeyHint="search" />
            </TextField>
            <label>
                시도
                <select name="region">
                    <option value="">전국</option>
                    {regions.map((r) => (
                        <option key={r}>{r}</option>
                    ))}
                </select>
            </label>
            <details>
                <summary>{priced ? '매매가 · 전용면적 · 사용승인 연도' : '사용승인 연도'}</summary>
                <div className={s.ranges}>
                    {[
                        ['price', '매매가', '만 원'],
                        ['area', '전용면적', '㎡'],
                        ['year', '사용승인', '년'],
                    ].map(([key, label, unit]) => (
                        <fieldset key={key} disabled={!priced && key !== 'year'} hidden={!priced && key !== 'year'}>
                            <legend>
                                {label} ({unit})
                            </legend>
                            <Input
                                aria-label={label + ' 최솟값'}
                                inputMode={key === 'area' ? 'decimal' : 'numeric'}
                                name={'min_' + key}
                                placeholder="최소"
                            />{' '}
                            ~{' '}
                            <Input
                                aria-label={label + ' 최댓값'}
                                inputMode={key === 'area' ? 'decimal' : 'numeric'}
                                name={'max_' + key}
                                placeholder="최대"
                            />
                        </fieldset>
                    ))}
                </div>
                {priced && (
                    <small>면적별 마지막 매매 중 가격과 면적을 동시에 만족하는 거래가 있는 단지만 보여 드려요.</small>
                )}
            </details>
            <div className={s.row}>
                <Button type="submit" className={s.primary}>
                    <Search aria-hidden />
                    검색하기
                </Button>
                <Button type="reset">
                    <RotateCcw aria-hidden />
                    초기화
                </Button>
            </div>
            {error && <p role="alert">{error}</p>}
        </form>
    );
}

interface RequestState {
    page: number;
    filters: Filters;
    revision?: number;
    refresh?: boolean;
}
export default function Results({ answers, children }: { answers: Answer[]; children: ReactNode }) {
    const preferences = useMemo(() => profile(answers), [answers]);
    const [request, setRequest] = useState<RequestState>({ page: 1, filters: {} });
    const [result, setResult] = useState<Ranking>();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const heading = useRef<HTMLHeadingElement>(null);
    const { title, story } = describe(preferences, answers);
    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const response = await fetch('/api/apartments/ranking', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify({
                        model,
                        preferences,
                        ...request.filters,
                        page: request.page,
                        revision: request.revision,
                    }),
                    signal: controller.signal,
                });
                if (!response.ok) {
                    if (!controller.signal.aborted)
                        setError(
                            response.status === 409
                                ? '자료가 바뀌었어요. 새 자료로 다시 계산해 주세요.'
                                : response.status === 503
                                  ? '단지 자료를 준비 중이에요. 잠시 후 다시 시도해 주세요.'
                                  : '검색 조건을 확인한 뒤 다시 시도해 주세요.',
                        );
                    return;
                }
                const data = (await response.json()) as Ranking;
                if (controller.signal.aborted) return;
                setResult(data);
                if (request.revision || request.refresh)
                    requestAnimationFrame(() => {
                        heading.current?.focus({ preventScroll: true });
                        heading.current?.scrollIntoView({ block: 'start' });
                    });
            } catch {
                if (!controller.signal.aborted)
                    setError('연결을 확인하고 다시 시도해 주세요. 답변은 그대로 남아 있어요.');
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }
        void load();
        return () => controller.abort();
    }, [request, preferences]);

    function search(filters: Filters, page = 1, fresh = false) {
        setLoading(true);
        setError('');
        setRequest({ filters, page, revision: fresh ? undefined : result?.revision, refresh: fresh });
    }
    const refresh = () => search(request.filters, 1, true);
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
    const first = !loading && !error && result?.items[0]?.rank === 1 ? result.items[0] : null;
    return (
        <>
            <div className={s.intro}>
                <div>
                    <strong className={s.kicker}>
                        <Compass aria-hidden />
                        마음 여행 안내소 · 도착
                    </strong>
                    <h2>{title}</h2>
                    <p>{story}</p>
                </div>
                {first && (
                    <div className={s.destination}>
                        <h3>
                            <Trophy aria-hidden size={22} /> 전국 1위 · {first.name}
                        </h3>
                        <LatestPrice sales={first.latest} today={today} />
                        <span>{first.address}</span>
                        <strong>
                            나와의 궁합 <b>{first.score}점</b>
                        </strong>
                    </div>
                )}
            </div>
            {children}
            {result && (
                <>
                    <div className={s.catalog}>
                        <h2>전국 아파트 순위</h2>
                        <span>{result.date} 집계</span>
                    </div>
                    <p className={s.meta}>
                        전국 {result.sources.total.toLocaleString()}개 단지 중 {result.ranked.toLocaleString()}개 비교
                    </p>
                    {result.sources.sales && (
                        <p className={s.meta}>
                            매매 계약월 {result.sources.sales.from}~{result.sources.sales.to} 중{' '}
                            {result.sources.sales.months}개월 · {result.sources.sales.districts}개 시군구 · 최근 수집{' '}
                            {result.sources.sales.checked}
                            {!!result.sources.sales.partialMonths && (
                                <span>
                                    {' '}
                                    · 이 중 {result.sources.sales.partialMonths}개월은 일부 지역 자료만 있어요.
                                </span>
                            )}
                        </p>
                    )}
                    {!result.sources.priced && <p className={s.notice}>매매 자료는 아직 준비 중이에요.</p>}
                    <FiltersForm
                        priced={!!result.sources.priced}
                        regions={result.sources.regions}
                        apply={(filters) => search(filters)}
                    />
                </>
            )}
            {loading && <p role="status">어울리는 단지를 찾고 있어요…</p>}
            {error && (
                <div role="alert">
                    <p>{error}</p>
                    <Button onPress={refresh}>다시 계산하기</Button>
                </div>
            )}
            {result && !error && !loading && (
                <>
                    <h3 ref={heading} tabIndex={-1} className={s.heading} aria-live="polite">
                        검색 결과 {result.count.toLocaleString()}곳
                    </h3>
                    {result.count === 0 && <p>조건에 맞는 단지가 없어요. 검색어를 줄이거나 조건을 초기화해 보세요.</p>}
                    <ol className={s.list}>
                        {result.items.map((b, i) => (
                            <Apartment
                                key={b.code}
                                b={b}
                                position={result.offset + i + 1}
                                preferences={preferences}
                                today={today}
                                revision={result.revision}
                                refresh={refresh}
                            />
                        ))}
                    </ol>
                    {result.items.length > 0 && (
                        <a className={s.searchAgain} href="#apartment-search" onClick={jumpToSection}>
                            <Search size={20} aria-hidden />
                            검색 조건 바꾸기
                        </a>
                    )}
                    {result.count > result.pageSize && (
                        <nav className={s.row} aria-label="순위 페이지">
                            <Button
                                isDisabled={!result.offset}
                                onPress={() => search(request.filters, request.page - 1)}
                            >
                                <ArrowLeft aria-hidden />
                                이전
                            </Button>
                            <span>
                                {request.page} / {Math.ceil(result.count / result.pageSize)}
                            </span>
                            <Button
                                isDisabled={result.offset + result.pageSize >= result.count}
                                onPress={() => search(request.filters, request.page + 1)}
                            >
                                다음
                                <ArrowRight aria-hidden />
                            </Button>
                        </nav>
                    )}
                </>
            )}
            <details className={s.sources}>
                <summary>궁합 계산과 자료 출처</summary>
                <p>
                    원하는 환경과 단지 주변의 차이를 중요도에 따라 반영했어요. 자료 충실도는 내게 중요한 조건 중 확인한
                    비중이에요. 80% 미만인 단지는 검색으로만 확인할 수 있어요. 궁합은 취향을 비교하는 재미용 점수예요.
                </p>
                {result?.sources.environment && (
                    <ul>
                        {Object.entries(result.sources.environment.files).map(([id, name]) => (
                            <li key={id}>
                                <a
                                    href={
                                        'https://www.data.go.kr/data/' +
                                        id +
                                        (id === '15012890' ? '/standard.do' : '/fileData.do')
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {name.replaceAll('_', ' ')}
                                </a>
                            </li>
                        ))}
                        {!!result.sources.priced && (
                            <li>
                                <a
                                    href="https://www.data.go.kr/data/15126468/openapi.do"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    국토교통부 아파트 매매 실거래가 상세 자료
                                </a>
                            </li>
                        )}
                    </ul>
                )}
            </details>
        </>
    );
}
