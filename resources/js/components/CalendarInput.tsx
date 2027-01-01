import { useLocale } from '../i18n/useLocale';
import { useContext } from 'react';
import { ErrorContext } from './ToolPanel';
import styles from './ToolPanel.module.css';

export default function CalendarInput({
    name,
    label,
    initial,
    value,
    onChange,
}: {
    name: string;
    label: string;
    initial?: string;
    value?: string;
    onChange?: (value: string) => void;
}) {
    const { t } = useLocale();
    const error = useContext(ErrorContext);
    return (
        <label className={styles.field}>
            <span className={styles.caption}>{t(label)}</span>
            <span className={styles.picker}>
                <input
                    type="date"
                    name={name}
                    min="0001-01-01"
                    max="9999-12-31"
                    aria-required="true"
                    aria-invalid={error?.field === name}
                    defaultValue={initial}
                    value={value}
                    onChange={(event) => onChange?.(event.target.value)}
                />
            </span>
            {error?.field === name && (
                <span className={styles.error} role="alert">
                    {t(error.message)}
                </span>
            )}
        </label>
    );
}
