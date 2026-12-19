import { BookOpen, Calculator, Check, RotateCcw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { createContext, useContext, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Checkbox, Form, Input, Label, TextArea, TextField } from 'react-aria-components';
import { InputError } from '../tools/input';
import type { Result } from '../types/tools';
import ResultPanel from './ResultPanel';
import styles from './ToolPanel.module.css';

export const ErrorContext = createContext<InputError | null>(null);
const InvalidateContext = createContext<(() => void) | null>(null);

export function showResult(panel: HTMLElement | null) {
    if (!panel) return;
    const { top, bottom } = panel.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) {
        panel.scrollIntoView({ block: panel.offsetHeight > window.innerHeight ? 'start' : 'nearest' });
    }
}

interface FormProps {
    children: ReactNode;
    action: string;
    calculate: (data: FormData) => Result;
    guide: string[];
    heading?: string;
    icon?: LucideIcon;
    onReset?: () => void;
}

export default function ToolPanel({
    children,
    action,
    calculate,
    guide,
    heading = '계산 결과',
    icon,
    onReset,
}: FormProps) {
    const form = useRef<HTMLFormElement>(null);
    const panel = useRef<HTMLElement>(null);
    const [result, setResult] = useState<Result | null>(null);
    const [error, setError] = useState<InputError | null>(null);
    function invalidate() {
        setError(null);
        setResult(null);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        invalidate();
        try {
            setResult(calculate(new FormData(event.currentTarget)));
            requestAnimationFrame(() => showResult(panel.current));
        } catch (reason) {
            if (!(reason instanceof InputError)) throw reason;
            setError(reason);
            requestAnimationFrame(() => {
                const field = form.current?.elements.namedItem(reason.field);
                if (field instanceof HTMLElement) {
                    field.focus({ preventScroll: true });
                    field.scrollIntoView({ block: 'center' });
                }
            });
        }
    }

    return (
        <div className={styles.calculator}>
            <div
                className={styles.split}
                onChange={invalidate}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
                }}
            >
                <Form method="dialog" ref={form} validationBehavior="aria" autoComplete="off" onSubmit={submit}>
                    <InvalidateContext.Provider value={invalidate}>
                        <ErrorContext.Provider value={error}>{children}</ErrorContext.Provider>
                    </InvalidateContext.Provider>
                    <Actions
                        action={action}
                        icon={icon}
                        onReset={() => {
                            form.current?.reset();
                            onReset?.();
                            invalidate();
                        }}
                    />
                </Form>
                <ResultPanel
                    ref={panel}
                    result={result}
                    heading={heading}
                    pending={'입력한 뒤 ‘' + action + '’를 눌러 주세요.'}
                />
            </div>
            <Guide lines={guide} />
        </div>
    );
}

interface FieldProps {
    name: string;
    label: string;
    initial?: string;
    placeholder?: string;
    kind?: 'decimal' | 'numeric' | 'text' | 'textarea' | 'time' | 'password';
    value?: string;
    onChange?: (value: string) => void;
    disabled?: boolean;
}

export function Field({ name, label, initial, placeholder, kind = 'decimal', value, onChange, disabled }: FieldProps) {
    const error = useContext(ErrorContext);
    const invalid = error?.field === name;
    const id = useId();
    return (
        <TextField
            className={styles.field}
            name={name}
            isDisabled={disabled}
            isInvalid={invalid}
            aria-errormessage={invalid ? id : undefined}
            defaultValue={initial}
            value={value}
            onChange={onChange}
        >
            <Label className={styles.caption}>{label}</Label>
            {kind === 'textarea' ? (
                <TextArea className={styles.area} rows={5} placeholder={placeholder} />
            ) : (
                <div className={styles.picker}>
                    <Input
                        type={kind === 'time' || kind === 'password' ? kind : 'text'}
                        inputMode={kind === 'time' || kind === 'password' ? undefined : kind}
                        placeholder={placeholder}
                    />
                </div>
            )}
            {invalid && (
                <div className={styles.error} role="alert" id={id}>
                    <TriangleAlert aria-hidden />
                    {error.message}
                </div>
            )}
        </TextField>
    );
}

export function Choice({
    label,
    name,
    options,
    value,
    onChange,
}: {
    label: string;
    name: string;
    options: string[];
    value?: string;
    onChange?: (value: string) => void;
}) {
    return (
        <label className={styles.field}>
            <span className={styles.caption}>{label}</span>
            <select name={name} value={value} onChange={(event) => onChange?.(event.target.value)}>
                {options.map((option) => (
                    <option key={option}>{option}</option>
                ))}
            </select>
        </label>
    );
}

export function EditButton({
    children,
    onPress,
    isDisabled,
}: {
    children: ReactNode;
    onPress: () => void;
    isDisabled?: boolean;
}) {
    const invalidate = useContext(InvalidateContext);
    return (
        <Button
            type="button"
            isDisabled={isDisabled}
            onPress={() => {
                invalidate?.();
                onPress();
            }}
        >
            {children}
        </Button>
    );
}

export function Option({
    disabled,
    name,
    children,
    initial,
    selected,
    onChange,
}: {
    name: string;
    children: ReactNode;
    disabled?: boolean;
    initial?: boolean;
    selected?: boolean;
    onChange?: (v: boolean) => void;
}) {
    const invalidate = useContext(InvalidateContext);
    return (
        <Checkbox
            isDisabled={disabled}
            className={styles.include}
            name={name}
            defaultSelected={initial}
            isSelected={selected}
            onChange={(value) => {
                invalidate?.();
                onChange?.(value);
            }}
        >
            <span>
                <Check aria-hidden />
            </span>
            {children}
        </Checkbox>
    );
}

export function Actions({
    action,
    onReset,
    icon: Icon = Calculator,
}: {
    action: string;
    onReset: () => void;
    icon?: LucideIcon;
}) {
    return (
        <div className={styles.actions}>
            <Button type="submit" className={styles.go}>
                <Icon aria-hidden />
                {action}
            </Button>
            <Button type="button" className={styles.reset} onPress={onReset}>
                <RotateCcw aria-hidden />
                초기화
            </Button>
        </div>
    );
}

export function Guide({ lines, title = '사용 방법' }: { lines: string[]; title?: string }) {
    return (
        <>
            {import.meta.env.DEV && (
                <aside aria-label="광고 예시">
                    <span>광고</span>
                    <span>광고 영역 미리보기</span>
                </aside>
            )}
            <section className={styles.guide}>
                <h2>
                    <BookOpen aria-hidden />
                    {title}
                </h2>
                {lines.map((line) => (
                    <p key={line}>{line}</p>
                ))}
            </section>
        </>
    );
}
