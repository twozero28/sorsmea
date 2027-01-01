import { useLocale } from '../i18n/useLocale';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from 'react-aria-components';
import {
    ArrowRight,
    ArrowLeft,
    Compass,
    MapPin,
    Check,
    Triangle,
    ChevronDown,
    Search,
    Crown,
    Medal,
} from 'lucide-react';
import { type Answer, type Preference, model, profile } from './adaptive';
import { describe, dimensions, facts, matchReason, money, oldSale } from './describe';
import { jumpToSection } from '../layouts/SiteLayout';
import ApartmentSearch, { type Filters } from './Filters';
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

function LatestPrice({ sales, today }: { sales: Sale[]; today: string }) {
    const { t } = useLocale();

    // 서버가 필터에 맞는 면적별 최근 거래를 계약일 내림차순으로 보내 준다.
    const [latest] = sales;
    if (!latest) return <small className={s.noPrice}>{t('매매 실거래 기록 미확인')}</small>;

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
                {t('전용')} {area}㎡ · <time dateTime={date}>{date.replaceAll('-', '.')}</time> {t('매매 실거래')}
                {prices.length > 1 && ' ' + prices.length + t('건')}{' '}
                {oldSale(date, today) && <span className={s.accent}>{t('1년 이상 경과')}</span>}
            </div>
        </div>
    );
}

function Sales({ sales, today }: { sales: Sale[]; today: string }) {
    const { t } = useLocale();

    return (
        <ul className={s.sales}>
            {sales.map(({ area, price, date }, i) => (
                <li key={i}>
                    <span>
                        {t('전용')} {area}㎡ · {date}
                    </span>
                    <strong>{money(price)}</strong>
                    {oldSale(date, today) && <span className={s.accent}>{t('1년 이상 지난 거래')}</span>}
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
    const { t } = useLocale();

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
                <p role="alert">{t('거래 자료가 바뀌었어요. 같은 검색 조건으로 순위를 다시 계산해 주세요.')}</p>
                <Button onPress={refresh}>{t('새 자료로 다시 계산하기')}</Button>
            </>
        );
    }
    return data ? (
        <Sales sales={data} today={today} />
    ) : (
        <Button isDisabled={status === 'busy'} onPress={() => void load()}>
            {status === 'failed'
                ? t('거래 내역 다시 불러오기')
                : status === 'busy'
                  ? t('불러오는 중')
                  : t('전체 거래 내역 보기')}
        </Button>
    );
}

function NationalRank({ rank }: { rank: number | null }) {
    const { t } = useLocale();

    if (rank === null) return <strong className={s.rank}>{t('순위 보류')}</strong>;
    const Icon = rank === 1 ? Crown : rank <= 3 ? Medal : null;
    return (
        <strong className={s.rank} data-rank={rank} data-top-ten={rank <= 10 || undefined}>
            {Icon && <Icon size="1.15em" aria-hidden />}
            {t('전국')} {rank.toLocaleString('ko-KR')}
            {t('위')}
        </strong>
    );
}

function Apartment({
    b,
    preferences,
    revision,
    today,
    refresh,
}: Omit<HistoryProps, 'code'> & {
    b: Building;
    preferences: Preference[];
}) {
    const { t } = useLocale();

    const known = b.fit.flatMap((fit, i) => (fit === null ? [] : [{ i, fit, weight: preferences[i].weight }]));
    const best = known.filter(({ fit }) => fit >= 75).sort((a, c) => c.fit * c.weight - a.fit * a.weight)[0];
    const weak = known.toSorted((a, c) => (100 - c.fit) * c.weight - (100 - a.fit) * a.weight)[0];
    const reason = (i: number) => facts(i, b.facts[i], b.park, t);
    function highlight(i: number, good: boolean) {
        const value = b.facts[i];
        if (value === null) return null;
        const Icon = good ? Check : Triangle;
        return (
            <p className={s.highlight} data-good={good}>
                <Icon aria-label={t(good ? '잘 맞아요' : '참고하세요')} role="img" size={good ? 21 : 17} />
                <span>
                    {t(matchReason(i, value, preferences[i].target, good))}
                    <small>{reason(i)}</small>
                </span>
            </p>
        );
    }
    return (
        <li className={s.apartment}>
            <div className={s.overview}>
                <NationalRank rank={b.rank} />
                <div>
                    <h3>{b.name}</h3>
                    <div className={s.meta}>{b.address}</div>
                </div>
                {b.score !== null && (
                    <div className={s.score}>
                        <span>{t('나와의 궁합')}</span>
                        <strong>
                            {b.score}
                            <span>{t('점')}</span>
                        </strong>
                    </div>
                )}
                <div className={s.pricing}>
                    <LatestPrice sales={b.latest} today={today} />
                    {b.year && (
                        <div className={s.meta}>
                            {b.year}
                            {t('년 사용승인')}
                        </div>
                    )}
                </div>
            </div>
            <div className={s.details}>
                {b.rank && best && highlight(best.i, true)}
                {b.rank && weak && weak.fit < 75 && highlight(weak.i, false)}
                {!b.rank && (
                    <p>
                        {b.location
                            ? t('주변 환경을 충분히 확인할 수 없어 순위에서 제외했어요.')
                            : t('단지 위치를 확인할 수 없어 주변 환경을 비교하지 못했어요.')}
                    </p>
                )}
                {b.location && b.coverage < 100 && (
                    <small>
                        {t('확인하지 못한 조건 ·')}{' '}
                        {dimensions
                            .filter((_, i) => b.facts[i] === null)
                            .map(t)
                            .join(', ')}
                    </small>
                )}
                <details>
                    <summary>
                        {b.latest.length ? t('주변 환경과 실거래 내역 보기') : t('주변 환경 보기')}{' '}
                        <ChevronDown size={20} aria-hidden />
                    </summary>
                    <small>
                        {t('중요도를 기준으로 원하는 조건의')} {b.coverage}
                        {t('%를 확인했어요.')}
                    </small>
                    <a
                        href={'https://map.naver.com/p/search/' + encodeURIComponent(b.address)}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <MapPin size={18} aria-hidden /> {b.road || b.address} {t('지도에서 보기')}
                    </a>
                    <dl>
                        {dimensions.map((label, i) => (
                            <div key={label}>
                                <dt>{t(label)}</dt>
                                <dd>{reason(i)}</dd>
                            </div>
                        ))}
                    </dl>
                    <small>{t('단지 대표 지점에서 잰 직선거리예요. 주점 수는 소음 측정값과 다를 수 있어요.')}</small>
                    {b.latest.length > 0 && (
                        <>
                            <h4>{t('조건에 맞는 면적별 최근 매매')}</h4>
                            <Sales sales={b.latest} today={today} />
                            <History code={b.code} revision={revision} today={today} refresh={refresh} />
                        </>
                    )}
                </details>
            </div>
        </li>
    );
}

interface RequestState {
    page: number;
    filters: Filters;
    revision?: number;
}
export default function Results({ answers, children }: { answers: Answer[]; children: ReactNode }) {
    const { t } = useLocale();

    const preferences = useMemo(() => profile(answers), [answers]);
    const [request, setRequest] = useState<RequestState>({ page: 1, filters: {} });
    const [result, setResult] = useState<Ranking>();
    const [error, setError] = useState('');
    const [expired, setExpired] = useState(false);
    const [first, setFirst] = useState<Building>();
    const [loading, setLoading] = useState(true);
    const heading = useRef<HTMLDivElement>(null);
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
                    if (controller.signal.aborted) return;
                    setExpired(response.status === 409);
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
                if (!Object.keys(request.filters).length && request.page === 1)
                    setFirst(data.items[0]?.rank === 1 ? data.items[0] : undefined);
                else if (!request.revision) setFirst(undefined);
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

    function run(next: RequestState) {
        setLoading(true);
        setError('');
        setExpired(false);
        setRequest(next);
    }

    function move(page: number) {
        // 사용자가 페이지를 바꾼 순간에만 이동한다. 응답을 기다리는 동안의 새 입력은 건드리지 않는다.
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: 'start' });
        run({ page, filters: request.filters, revision: result?.revision });
    }

    const refresh = () => run({ page: 1, filters: request.filters });
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());

    return (
        <>
            <div className={s.intro}>
                <div>
                    <strong className={s.kicker}>
                        <Compass aria-hidden />
                        {t('마음 여행 안내소 · 도착')}
                    </strong>
                    <h2>{t(title)}</h2>
                    <p>{t(story)}</p>
                </div>
                {first && (
                    <div className={s.destination}>
                        <h3>
                            <NationalRank rank={first.rank} /> · {first.name}
                        </h3>
                        <LatestPrice sales={first.latest} today={today} />
                        <span>{first.address}</span>
                        <strong>
                            {t('나와의 궁합')}{' '}
                            <b>
                                {first.score}
                                {t('점')}
                            </b>
                        </strong>
                    </div>
                )}
            </div>
            {children}
            {result && (
                <>
                    <div className={s.catalog}>
                        <h2>{t('전국 아파트 순위')}</h2>
                        <span>
                            {result.date} {t('집계')}
                        </span>
                    </div>
                    <p className={s.meta}>
                        {t('전국')} {result.sources.total.toLocaleString()}
                        {t('개 단지 중')} {result.ranked.toLocaleString()}
                        {t('개 비교')}
                    </p>
                    {!!result.sources.sales?.partialMonths && (
                        <p className={s.meta}>
                            {t('실거래 자료 중')} {result.sources.sales.partialMonths}
                            {t('개월은 일부 지역만 포함해요.')}
                        </p>
                    )}
                    {!result.sources.priced && <p className={s.notice}>{t('매매 자료는 아직 준비 중이에요.')}</p>}
                    <ApartmentSearch
                        filters={request.filters}
                        priced={!!result.sources.priced}
                        regions={result.sources.regions}
                        apply={(filters) => run({ page: 1, filters, revision: result.revision })}
                    />
                </>
            )}
            <div ref={heading} tabIndex={-1} className={s.heading} role="status" aria-live="polite">
                {loading
                    ? t('어울리는 단지를 찾고 있어요…')
                    : !error &&
                      result && (
                          <h3>
                              {t('검색 결과')} {result.count.toLocaleString()}
                              {t('곳')}
                          </h3>
                      )}
            </div>
            {error && (
                <div role="alert">
                    <p>{t(error)}</p>
                    <Button onPress={expired ? refresh : () => run({ ...request })}>
                        {expired || !result ? t('다시 계산하기') : t('다시 시도하기')}
                    </Button>
                </div>
            )}
            {result && !error && !loading && (
                <>
                    {result.count === 0 && (
                        <p>{t('조건에 맞는 단지가 없어요. 검색어를 줄이거나 조건을 초기화해 보세요.')}</p>
                    )}
                    <ol className={s.list}>
                        {result.items.map((b) => (
                            <Apartment
                                key={b.code}
                                b={b}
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
                            {t('검색 조건 바꾸기')}
                        </a>
                    )}
                    {result.count > result.pageSize && (
                        <nav className={s.row} aria-label={t('순위 페이지')}>
                            <Button isDisabled={!result.offset} onPress={() => move(request.page - 1)}>
                                <ArrowLeft aria-hidden />
                                {t('이전')}
                            </Button>
                            <span>
                                {request.page} / {Math.ceil(result.count / result.pageSize)}
                            </span>
                            <Button
                                isDisabled={result.offset + result.pageSize >= result.count}
                                onPress={() => move(request.page + 1)}
                            >
                                {t('다음')}
                                <ArrowRight aria-hidden />
                            </Button>
                        </nav>
                    )}
                </>
            )}
            <details className={s.sources}>
                <summary>{t('궁합 계산과 자료 출처')}</summary>
                <p>
                    {t(
                        '원하는 환경과 단지 주변의 차이를 중요도에 따라 반영했어요. 중요도를 기준으로 조건의 80% 이상을 확인할 수 있을 때만 순위를 매겨요. 그 외 단지는 이름이나 주소로 검색할 수 있어요. 궁합은 취향을 비교하는 재미용 점수예요.',
                    )}
                </p>
                {result?.sources.sales && (
                    <p className={s.meta}>
                        {t('매매 계약월')} {result.sources.sales.from}~{result.sources.sales.to} {t('중')}{' '}
                        {result.sources.sales.months}
                        {t('개월 ·')} {result.sources.sales.districts}
                        {t('개 시군구 · 최근 수집')} {result.sources.sales.checked}
                    </p>
                )}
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
                                    {t('국토교통부 아파트 매매 실거래가 상세 자료')}
                                </a>
                            </li>
                        )}
                    </ul>
                )}
            </details>
        </>
    );
}
