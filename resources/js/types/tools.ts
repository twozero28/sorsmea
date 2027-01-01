export const categories = {
    home: '홈',
    language: '언어 공부',
    calculators: '계산기',
    daily: '생활 도구',
    fun: '재미',
} as const;
export type Category = keyof typeof categories;

export interface Tool {
    slug: string;
    name: string;
    description: string;
    category: Exclude<(typeof categories)[Category], '홈'>;
    keywords: string;
}

export interface ToolProps {
    tool: Tool;
}

export interface Result {
    value: string;
    label: string;
    note?: string;
    rows: [string, string][];
    dividers?: number[];
    // 사용자가 직접 쓴 이름과 미리 현지화한 항목은 사전에서 다시 찾지 않는다.
    literal?: { value?: boolean; rowNames?: boolean; rowValues?: boolean };
}
