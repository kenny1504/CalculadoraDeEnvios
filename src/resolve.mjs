import { providers, sharedLink } from './links.mjs';
import { parseLocation } from './maps.mjs';

export function validShare(payload) {
  const kind = payload?.kind ?? (payload?.classic === true ? 'classic' : 'maps');
  const code = payload?.code;
  return typeof kind === 'string' && Object.hasOwn(providers,kind) &&
    typeof code === 'string' && /^[a-zA-Z0-9_-]{4,86}$/.test(code) ? {kind,code} : null;
}

// Seguir únicamente redirecciones de enlaces de Maps. Si el destino es ambiguo,
// devolvemos el estado del marcador para que el navegador pida confirmación.
export async function lookup(share, requestGoogle = fetch) {
  const initial = validShare(share);
  if (!initial) return null;
  let address = providers[initial.kind] + initial.code;
  const seen = new Set(), controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    for (let step=0; step<4 && !seen.has(address); step++) {
      seen.add(address);
      const resp = await requestGoogle(address,{redirect:'manual',signal:controller.signal});
      const next = resp.headers.get('location');
      if (resp.body) await resp.body.cancel();
      if (!next || ![301,302,303,307,308].includes(resp.status)) return null;
      const url = new URL(next,address);
      if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
      if (/^(?:www\.|maps\.)?google\.(?:com|com\.ni|com\.mx|com\.gt|com\.sv|com\.hn|co\.cr|com\.pa|es|co\.uk)$/.test(url.hostname)) {
        const point = parseLocation(url.href);
        if (Number.isFinite(point?.lat) && Number.isFinite(point?.lon)) return point;
        if (point?.error!=='short') return null;
      } else if (!['maps.app.goo.gl','goo.gl','g.co','share.google'].includes(url.hostname)) return null;
      const again = sharedLink(url.href);
      if (!again) return null;
      address = providers[again.kind] + again.code;
    }
    return null;
  } finally { clearTimeout(timer) }
}
