import { ArrowUp, Sunrise } from 'lucide-react';
import type { ReactNode } from 'react';
import SiteLayout from './SiteLayout';
import styles from './ToolLayout.module.css';

interface Props {
    title: string;
    category: string;
    description: string;
    illustration: string;
    dateLabel?: string;
    children: ReactNode;
}

export default function ToolLayout({ title, category, description, illustration, dateLabel, children }: Props) {
    return (
        <SiteLayout dateLabel={dateLabel}>
            <div className={styles.hero}>
                <div className={styles.intro}>
                    <div className={styles.category}>
                        <Sunrise aria-hidden />
                        {category}
                    </div>
                    <h1>{title}</h1>
                    <p>{description}</p>
                </div>
                <img src={illustration} alt="" />
            </div>
            {children}
            <footer className={styles.footer}>
                <span>Sorsmea · {title}</span>
                <a href="#page-top">
                    맨 위로
                    <ArrowUp aria-hidden />
                </a>
            </footer>
        </SiteLayout>
    );
}
