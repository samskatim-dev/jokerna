// نسخة التطبيق — تنحقن وقت البناء (vite define) وتظهر بذيل إعدادات الطاولة للتحقق من اللايف.
declare const __APP_VERSION__: string | undefined;
declare const __BUILD_STAMP__: string | undefined;

export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
export const BUILD_STAMP = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : 'dev';
