import { useState } from 'react';
import { Button } from 'react-aria-components';
import { RotateCcw } from 'lucide-react';
import { Field, Guide } from '../components/ToolPanel';
import ResultPanel from '../components/ResultPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { characters } from '../tools/characters';
import type { ToolProps } from '../types/tools';

export default function CharacterCounter({ tool }: ToolProps) {
    const [value, setValue] = useState('');
    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <div>
                        <Field
                            name="content"
                            label="글 입력"
                            kind="textarea"
                            placeholder="여기에 글을 쓰거나 붙여 넣으세요."
                            value={value}
                            onChange={setValue}
                        />
                        <div className={styles.actions}>
                            <Button className={styles.reset} onPress={() => setValue('')}>
                                <RotateCcw aria-hidden />
                                모두 지우기
                            </Button>
                        </div>
                    </div>
                    <ResultPanel result={characters(value)} heading="글자 수" />
                </div>
                <Guide
                    lines={[
                        '글을 입력하면 바로 세어 드려요. ‘안녕 세상’은 공백 포함 5자, 공백 제외 4자예요.',
                        '붙어 있는 이모지 한 묶음은 한 글자예요. 공백에는 줄바꿈과 탭도 포함해요. 단어는 공백으로 구분하고 글의 크기는 UTF-8로 계산해요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
