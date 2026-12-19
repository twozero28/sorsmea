export function wifiCode(ssid: string, password: string, security: string) {
    const escape = (value: string) => value.replace(/[\\;,:"]/g, '\\$&');
    return (
        'WIFI:T:' +
        security +
        ';S:' +
        escape(ssid) +
        ';' +
        (security === 'nopass' ? '' : 'P:' + escape(password) + ';') +
        ';'
    );
}
