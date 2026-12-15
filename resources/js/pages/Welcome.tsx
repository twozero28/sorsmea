import { Link } from '@inertiajs/react';
import { ArrowRight, Sunrise } from 'lucide-react';
import valley from '../../images/valley.webp';
import SiteLayout from '../layouts/SiteLayout';
import styles from './Welcome.module.css';

export default function Welcome() {
    return (
        <SiteLayout>
            <div className={styles.feature}>
                <div>
                    <p className={styles.category}>
                        <Sunrise aria-hidden />
                        생활 계산기
                    </p>
                    <h1>일상과 배움</h1>
                    <p>두 날짜 사이의 기간부터 기념일과 만 나이까지 계산해 보세요.</p>
                    <Link href="/tools/date-calculator">
                        날짜 계산기 열기 <ArrowRight aria-hidden />
                    </Link>
                </div>
                <img src={valley} alt="" width="2172" height="724" />
            </div>
        </SiteLayout>
    );
}
