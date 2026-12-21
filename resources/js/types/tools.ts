export const categories = {
    home: '홈',
    calculators: '계산기',
    daily: '생활 도구',
    fun: '재미',
    language: '언어 공부',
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
}
