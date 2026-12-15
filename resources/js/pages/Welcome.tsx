import { Sunrise } from 'lucide-react';
import SiteLayout from '../layouts/SiteLayout';

export default function Welcome() {
    return (
        <SiteLayout>
            <Sunrise size={56} strokeWidth={1.6} aria-hidden />
            <h1>일상과 배움</h1>
            <p>첫 번째 생활 도구를 준비하고 있어요.</p>
        </SiteLayout>
    );
}
