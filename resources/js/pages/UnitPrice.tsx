import { useRef, useState } from 'react';
import ToolPanel, { Choice, EditButton, Field } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { comparePrices, measures } from '../tools/calculators';
import type { ToolProps } from '../types/tools';

export default function UnitPrice({ tool }: ToolProps) {
    const [group, setGroup] = useState<keyof typeof measures>('무게');
    const [ids, setIds] = useState([1, 2]);
    const next = useRef(3);
    const units = Object.keys(measures[group]);
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="단가 비교하기"
                calculate={comparePrices}
                heading="비교 결과"
                onReset={() => {
                    setIds([1, 2]);
                    setGroup('무게');
                }}
                guide={[
                    '상품을 2개 이상 입력하세요. 선택한 기준에 따라 100g, 100mL 또는 1개당 가격을 비교해요.',
                    '500g에 4,000원인 상품은 100g당 800원이에요. 1kg에 7,000원인 상품은 100g당 700원으로 더 저렴해요.',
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
                        <legend>상품 {index + 1}</legend>
                        <input type="hidden" name="product" value={id} />
                        <div className={styles.group}>
                            <Field
                                name={'name' + id}
                                label="상품명(선택)"
                                kind="text"
                                placeholder={'상품 ' + (index + 1)}
                            />
                            <Field name={'price' + id} label="가격(원)" kind="numeric" />
                        </div>
                        <div className={styles.group}>
                            <Field name={'amount' + id} label={group} />
                            <Choice key={group} name={'unit' + id} label="단위" options={units} />
                        </div>
                    </fieldset>
                ))}
                <div className={styles.controls}>
                    <EditButton isDisabled={ids.length >= 10} onPress={() => setIds([...ids, next.current++])}>
                        상품 추가
                    </EditButton>
                    <EditButton isDisabled={ids.length <= 2} onPress={() => setIds(ids.slice(0, -1))}>
                        마지막 상품 삭제
                    </EditButton>
                </div>
            </ToolPanel>
        </ToolLayout>
    );
}
