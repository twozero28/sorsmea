import { Button } from 'react-aria-components';
import { names, type Language } from '../../i18n/languages';

const messages = {
    ko: ['게임 파일을 불러오지 못했어요. 연결을 확인한 뒤 페이지를 다시 열어 주세요.', '새로고침'],
    en: ['A game file could not be loaded. Check your connection and reload the page.', 'Reload'],
    ja: ['ゲームのファイルを読み込めませんでした。通信状態を確認し、ページを再読み込みしてください。', '再読み込み'],
    'zh-Hans': ['游戏文件加载失败。请检查网络连接，然后刷新页面。', '刷新页面'],
    es: [
        'No se pudo cargar un archivo del juego. Comprueba la conexión y vuelve a cargar la página.',
        'Volver a cargar',
    ],
};

const languageErrors = {
    ko: '{0} 원고를 불러오지 못했어요. 다른 언어를 선택하거나 현재 기록을 백업할 수 있어요.',
    en: 'Could not load the script in {0}. Choose another language or export your progress.',
    ja: '{0}の台本を読み込めませんでした。別の言語を選ぶか、記録をバックアップできます。',
    'zh-Hans': '无法加载{0}剧本。可以选择其他语言或导出当前记录。',
    es: 'No se pudo cargar el guion en {0}. Puedes elegir otro idioma o guardar una copia de tu partida.',
};

export default function GameLoadError({ site, missing }: { site: Language; missing?: Language }) {
    if (missing)
        return (
            <p role="alert" lang={site}>
                {languageErrors[site].replace('{0}', names[missing])}
            </p>
        );
    const [message, reload] = messages[site];
    return (
        <div role="alert" lang={site}>
            <p>{message}</p>
            <Button onPress={() => location.reload()}>{reload}</Button>
        </div>
    );
}
