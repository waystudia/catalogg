export type MapPoint = { lat: number; lng: number; accuracy: 'point' | 'center'; source: string };
const yandexHosts = new Set(['yandex.ru','www.yandex.ru','maps.yandex.ru','yandex.com','www.yandex.com','maps.yandex.com','yandex.by','yandex.kz','yandex.uz','yandex.com.tr']);
export const point = (lat: unknown, lng: unknown, source = 'link', accuracy: 'point' | 'center' = 'point'): MapPoint | null => {
  if (lat === null || lng === null || lat === '' || lng === '') return null;
  const a = Number(lat), b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat:a, lng:b, accuracy, source } : null;
};
export function allowedYandexUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !yandexHosts.has(url.hostname.toLowerCase()) || (url.port && url.port !== '443') || url.username || url.password || (!url.hostname.startsWith('maps.') && !/^\/(?:maps|navi)(?:\/|$)/.test(url.pathname))) throw new Error('Вставьте ссылку на Яндекс Карты или карту WayYaam.');
  url.hash = '';
  return url;
}
const pair = (text: string | null, source: string, accuracy: 'point' | 'center' = 'point') => {
  if (!text || text.includes('~')) return null;
  const m = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:,[a-z0-9]+)?\s*$/i);
  return m ? point(m[2],m[1],source,accuracy) : null;
};
export function parseMapLink(value: string): MapPoint | null {
  let u: URL;
  try { u = new URL(value.trim()); } catch { return null; }
  if (u.username || u.password) return null;
  if (u.protocol === 'https:' && ['wayyaam.ru','www.wayyaam.ru'].includes(u.hostname)) {
    const params = [u.searchParams, new URLSearchParams(u.hash.split('?')[1] || '')];
    for (const p of params) { const result = point(p.get('lat'),p.get('lng'),'wayyaam'); if (result) return result; }
    return null;
  }
  if (u.protocol === 'yandexnavi:' && u.hostname === 'build_route_on_map') return point(u.searchParams.get('lat_to'),u.searchParams.get('lon_to'),'yandex-point');
  try { u = allowedYandexUrl(u.href); } catch { return null; }
  return pair(u.searchParams.get('whatshere[point]'),'yandex-point') ?? pair(u.searchParams.get('pt'),'yandex-point') ?? pair(u.searchParams.get('ll'),'yandex-center','center');
}
export function pointFromYandexHtml(html: string, url: string): MapPoint | null {
  const oid = new URL(url).pathname.match(/\/org\/(?:[^/]+\/)?(\d+)(?:\/|$)/)?.[1];
  const tags = html.match(/<div\b[^>]*\bclass=["'][^"']*\bbusiness-card-view\b[^"']*["'][^>]*>/gi) ?? [];
  const candidates = tags.filter(tag => !oid || tag.match(/\bdata-id=["'](\d+)["']/)?.[1] === oid);
  if (candidates.length !== 1) return null;
  return pair(candidates[0].match(/\bdata-coordinates=["']([^"']+)["']/)?.[1] ?? null,'yandex-business');
}
export async function resolveYandexLink(value: string, request: typeof fetch = fetch): Promise<MapPoint> {
  let url = allowedYandexUrl(value);
  const direct = parseMapLink(value);
  if (direct?.accuracy === 'point') return direct;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),12000);
  try {
    for (let hop = 0; hop < 6; hop++) {
      const response = await request(url.href,{redirect:'manual',signal:controller.signal,headers:{'User-Agent':'Mozilla/5.0 (compatible; WayYaam location preview)'}});
      if ([301,302,303,307,308].includes(response.status)) {
        const next = response.headers.get('location'); await response.body?.cancel();
        if (!next) throw new Error('Не удалось раскрыть короткую ссылку.');
        url = allowedYandexUrl(new URL(next,url).href);
        const resolved = parseMapLink(url.href);
        if (resolved?.accuracy === 'point') return resolved;
        continue;
      }
      if (!response.ok) throw new Error('Яндекс Карты сейчас недоступны. Выберите точку вручную или вставьте ссылку на метку.');
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Не удалось прочитать ссылку.');
      const chunks: Uint8Array[] = []; let size = 0;
      while (true) { const {done,value} = await reader.read(); if (done) break; size += value.byteLength; if (size > 4_000_000) { await reader.cancel(); throw new Error('Страница карты слишком большая. Вставьте ссылку на метку.'); } chunks.push(value); }
      const all = new Uint8Array(size); let offset=0; for (const chunk of chunks) { all.set(chunk,offset); offset += chunk.length; }
      const precise = pointFromYandexHtml(new TextDecoder().decode(all),url.href);
      if (precise) return precise;
      // A viewport is only a preview. The UI requires explicit confirmation.
      const approximate = parseMapLink(url.href) ?? direct;
      if (approximate) return approximate;
      throw new Error('В ссылке не найдена точка заведения. Вставьте ссылку «Что здесь?» или выберите точку на нашей карте.');
    }
    throw new Error('Слишком много перенаправлений в ссылке.');
  } finally { clearTimeout(timer); }
}
