import { useLocale } from '../i18n/useLocale';
import { useRef, useState } from 'react';
import ToolPanel, { Choice, EditButton, Field } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { comparePrices, measures } from '../tools/calculators';
import type { ToolProps } from '../types/tools';

export default function UnitPrice({ tool }: ToolProps) {
    const { t } = useLocale();

    const [group, setGroup] = useState<keyof typeof measures>('무게');
    const [ids, setIds] = useState([1, 2]);
    const next = useRef(3);
    const units = Object.keys(measures[group]);
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                usesCurrency
                action="단가 비교하기"
                calculate={comparePrices}
                heading="비교 결과"
                onReset={() => {
                    setIds([1, 2]);
                    setGroup('무게');
                }}
                guide={[
                    '상품을 2개 이상 입력하세요. 선택한 기준에 따라 100g, 100mL 또는 1개당 가격을 비교해요.',
                    '증정분은 빼고 결제할 묶음 수만 입력하세요. 2+1은 두 묶음마다 한 묶음을 더해요. 배송비는 상품별로 한 번만 더해요.',
                ]}
            >
                <Choice
                    name="group"
                    label="비교 기준"
                    options={Object.keys(measures)}
                    value={group}
                    onChange={(key) => setGroup(key as keyof typeof measures)}
                />
                {ids.map((id, index) => (
                    <fieldset key={id} className={styles.item}>
                        <legend>
                            {t('상품')} {index + 1}
                        </legend>
                        <input type="hidden" name="product" value={id} />
                        <div className={styles.group}>
                            <Field
                                name={'name' + id}
                                label="상품명(선택)"
                                kind="text"
                                placeholder={t('상품') + ' ' + (index + 1)}
                            />
                            <Field name={'price' + id} label="한 묶음 가격(원)" kind="numeric" />
                        </div>
                        <div className={styles.group}>
                            <Field
                                name={'amount' + id}
                                label={group === '수량' ? '묶음당 수량' : t('한 개') + ' ' + t(group)}
                            />
                            <Choice key={group} name={'unit' + id} label="단위" options={units} />
                        </div>
                        <div className={styles.group}>
                            {group !== '수량' && (
                                <Field name={'pack' + id} label="묶음당 개수" initial="1" kind="numeric" />
                            )}
                            <Field name={'count' + id} label="결제 묶음 수" initial="1" kind="numeric" />
                            <Choice name={'event' + id} label="묶음 행사" options={['없음', '1+1', '2+1']} />
                            <Field name={'shipping' + id} label="배송비(원)" initial="0" kind="numeric" />
                        </div>
                    </fieldset>
                ))}
                <div className={styles.controls}>
                    <EditButton isDisabled={ids.length >= 10} onPress={() => setIds([...ids, next.current++])}>
                        {t('상품 추가')}
                    </EditButton>
                    <EditButton isDisabled={ids.length <= 2} onPress={() => setIds(ids.slice(0, -1))}>
                        {t('마지막 상품 삭제')}
                    </EditButton>
                </div>
            </ToolPanel>
        </ToolLayout>
    );
}
