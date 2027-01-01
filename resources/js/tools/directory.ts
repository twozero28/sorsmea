import { readLocal, writeLocal, useLocalList } from './local.ts';
import { useEffect, useState } from 'react';
import { categories, type Category, type Tool } from '../types/tools.ts';

export function categoryKey(name: string) {
    return (Object.keys(categories) as Category[]).find((key) => categories[key] === name) ?? 'home';
}

export function directoryUrl(key: Category) {
    return key === 'home' ? '/' : '/?category=' + key;
}

export interface Filters {
    category: Category;
    query: string;
    savedOnly: boolean;
}

function normalize(text: string) {
    return text
        .normalize('NFKC')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .normalize('NFC')
        .replace(/[\s-]/g, '');
}

export function matches(tool: Tool, filters: Filters, saved: string[]) {
    if (filters.savedOnly && !saved.includes(tool.slug)) return false;
    if (filters.category !== 'home' && categories[filters.category] !== tool.category) return false;
    return [tool.name, tool.description, tool.keywords].some((text) =>
        normalize(text).includes(normalize(filters.query)),
    );
}

const key = 'sorsmea.bookmarks';
let temporary: string[] | undefined;
function readSaved(): string[] {
    if (temporary) return temporary;
    try {
        const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(data) ? data.filter((item) => typeof item === 'string') : [];
    } catch {
        return [];
    }
}

export function useBookmarks() {
    const [saved, setSaved] = useState<string[]>([]);
    const [volatile, setVolatile] = useState(false);
    useEffect(() => {
        const refresh = () => setSaved(readSaved());
        refresh();
        window.addEventListener('storage', refresh);
        return () => window.removeEventListener('storage', refresh);
    }, []);

    function toggle(slug: string) {
        const current = readSaved();
        const next = current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug];
        setSaved(next);
        try {
            localStorage.setItem(key, JSON.stringify(next));
            temporary = undefined;
            setVolatile(false);
        } catch {
            temporary = next;
            setVolatile(true);
        }
    }
    return { saved, toggle, volatile };
}

const recentKey = 'sorsmea.recent';
const isSlug = (value: unknown): value is string => typeof value === 'string';

export function rememberTool(slug: string) {
    const list = readLocal<unknown[]>(recentKey, [], Array.isArray).filter(isSlug);
    writeLocal(recentKey, [slug, ...list.filter((item) => item !== slug)].slice(0, 5));
}

export function useRecent() {
    return useLocalList(recentKey, isSlug);
}
