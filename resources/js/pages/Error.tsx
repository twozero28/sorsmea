import { useLocale } from '../i18n/useLocale';
import { Link } from '@inertiajs/react';
import SiteLayout from '../layouts/SiteLayout';

interface Props {
    error: { status: number; message: string };
}

export default function Error({ error }: Props) {
    const { t, path } = useLocale();

    return (
        <SiteLayout centered>
            <h1>{error.status}</h1>
            <p>{error.status === 404 ? t('페이지를 찾을 수 없어요.') : error.message}</p>
            <p>
                <Link href={path('/')}>{t('홈으로 돌아가기')}</Link>
            </p>
        </SiteLayout>
    );
}
