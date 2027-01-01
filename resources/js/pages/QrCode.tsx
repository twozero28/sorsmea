import { useLocale } from '../i18n/useLocale';
import { QRCodeCanvas } from 'qrcode.react';
import { useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { Choice, Field, Guide } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { download, encode } from '../tools/share';
import { wifiCode } from '../tools/qr';
import type { ToolProps } from '../types/tools';

const modes = ['URL', '텍스트', '와이파이'];
const networks = ['WPA/WPA2', 'WEP', '암호 없음'];
export default function QrCode({ tool }: ToolProps) {
    const { t } = useLocale();

    const canvas = useRef<HTMLCanvasElement>(null);
    const [mode, setMode] = useState(modes[0]);
    const [security, setSecurity] = useState(networks[0]);
    const [ssid, setSsid] = useState('');
    const [password, setPassword] = useState('');
    const [input, setInput] = useState('');
    const [failed, setFailed] = useState(false);
    const wifi = mode === modes[2];
    const value = wifi
        ? wifiCode(ssid, password, ['WPA', 'WEP', 'nopass'][networks.indexOf(security)])
        : mode === modes[0]
          ? input.trim()
          : input;
    function error() {
        if (wifi && (!ssid || (!password && security !== networks[2])))
            return '네트워크 이름과 필요한 암호를 입력하세요.';
        if (!value.trim()) return '내용을 입력하면 QR 코드가 나타나요.';
        if (mode === modes[0] && (!URL.canParse(value) || !/^https?:\/\//i.test(value)))
            return 'http:// 또는 https://로 시작하는 주소를 입력하세요.';
        if (new TextEncoder().encode(value).length > 2000) return '내용을 UTF-8 기준 2,000바이트 이내로 줄여 주세요.';
        return '';
    }
    const message = error();
    async function save() {
        if (!canvas.current) return;
        try {
            download(await encode(canvas.current), 'sorsmea-qr.png');
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }
    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <div className={styles.stack}>
                        <Choice name="mode" label="코드 종류" options={modes} value={mode} onChange={setMode} />
                        {wifi ? (
                            <>
                                <Field name="ssid" label="네트워크 이름" value={ssid} onChange={setSsid} kind="text" />
                                <Choice
                                    label="보안 방식"
                                    name="security"
                                    value={security}
                                    options={networks}
                                    onChange={setSecurity}
                                />
                                {security !== networks[2] && (
                                    <Field
                                        name="password"
                                        kind="password"
                                        label="암호"
                                        value={password}
                                        onChange={setPassword}
                                    />
                                )}
                            </>
                        ) : (
                            <Field
                                name="content"
                                label={mode}
                                kind={mode === modes[0] ? 'text' : 'textarea'}
                                value={input}
                                onChange={setInput}
                                placeholder={mode === modes[0] ? 'https://sorsmea.com' : undefined}
                            />
                        )}
                        <div className={styles.controls}>
                            <Button
                                onPress={() => {
                                    setInput('');
                                    setSsid('');
                                    setPassword('');
                                    setFailed(false);
                                }}
                            >
                                {t('모두 지우기')}
                            </Button>
                        </div>
                    </div>
                    <section className={styles.result} aria-label={t('QR 코드')}>
                        <h2>{t('QR 코드')}</h2>
                        {message ? (
                            <p className={styles.pending} role="status">
                                {t(message)}
                            </p>
                        ) : (
                            <>
                                <QRCodeCanvas
                                    value={value}
                                    ref={canvas}
                                    size={768}
                                    style={{ width: '100%', height: 'auto', display: 'block' }}
                                    marginSize={4}
                                    level="M"
                                    title={t('생성한 QR 코드')}
                                />
                                <div className={styles.actions}>
                                    <Button className={styles.go} onPress={() => void save()}>
                                        {t('PNG 저장')}
                                    </Button>
                                </div>
                                {failed && <p role="alert">{t('저장할 수 없어요. 다시 시도해 주세요.')}</p>}
                            </>
                        )}
                    </section>
                </div>
                <Guide
                    lines={[
                        '입력한 정보는 이 기기에서만 QR 코드로 만들어요.',
                        '와이파이 코드를 읽으면 암호도 확인할 수 있으니 공유할 사람을 확인하세요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
