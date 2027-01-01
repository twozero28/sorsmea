import { lazy, Suspense, useState } from 'react';
import { Button } from 'react-aria-components';
import { useLocale } from '../i18n/useLocale';
import ToolLayout from '../layouts/ToolLayout';
import type { ToolProps } from '../types/tools';
import GameLoadError from '../games/dwtd/GameLoadError';
import styles from '../games/dwtd/royal.module.css';

const Royal = lazy(() => import('../games/dwtd/Royal').catch(() => ({ default: GameLoadError })));
export default function DontWriteThatDown({ tool }: ToolProps) {
    const { lang } = useLocale();
    const [open, setOpen] = useState(false);
    return (
        <ToolLayout tool={tool}>
            {open ? (
                <Suspense fallback={<p role="status">{tool.name}…</p>}>
                    <Royal site={lang} />
                </Suspense>
            ) : (
                <div className={styles.cover}>
                    <span aria-hidden>♛</span>
                    <Button onPress={() => setOpen(true)}>
                        {
                            {
                                ko: '게임 열기',
                                en: 'Open game',
                                ja: 'ゲームを開く',
                                'zh-Hans': '打开游戏',
                                es: 'Abrir juego',
                            }[lang]
                        }
                    </Button>
                </div>
            )}
        </ToolLayout>
    );
}
