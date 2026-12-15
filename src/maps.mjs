export function parseLocation(text) {
  const s = String(text ?? '').trim().replace(/[−–﹣－]/g, '-').replace(/[\u200b-\u200f\ufeff]/g, '');
  const invalid = {error: 'invalid'}, missing = {error: 'missing'};
  if (s.length > 32768) return invalid;
  const number = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
  const pairRE = new RegExp('^(' + number + ')(?:\\s*[,;]\\s*|\\s+)(' + number + ')$');
  function coords(a, b, center = false) {
    const lat = Number(a), lon = Number(b);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return invalid;
    return center ? {error: 'center', lat, lon} : {lat, lon};
  }
  // El título de un marcador compartido puede venir en grados, minutos y segundos.
  function dms(raw, center) {
    if (!/[°º]/.test(raw)) return null;
    const parts = raw.toUpperCase().replace(/\s+/g, '')
      .replace(/º/g, '°').replace(/[′’‘]/g, "'").replace(/″|[“”]|''/g, '"')
      .match(/^(\d{1,2})°(\d{1,2})'(\d{1,2}(?:[.,]\d+)?)"([NS])[,;]?(\d{1,3})°(\d{1,2})'(\d{1,2}(?:[.,]\d+)?)"([WEO])$/);
    if (!parts) return null;
    const axis = i => {
      const min = Number(parts[i+1]), sec = Number(parts[i+2].replace(',', '.'));
      if (min >= 60 || sec >= 60) return NaN;
      const sign = /[SWO]/.test(parts[i+3]) ? -1 : 1;
      return sign * Number((Number(parts[i]) + min / 60 + sec / 3600).toFixed(10));
    };
    return coords(axis(1), axis(5), center);
  }
  function pair(value, center = false) {
    if (!value) return null;
    let raw = value.trim().replace(/^loc:\s*/i, '');
    if (raw.endsWith(')') && !raw.startsWith('(')) raw = raw.replace(/\([^()]*\)$/, '').trim();
    if ((raw.startsWith('(') && raw.endsWith(')')) || (raw.startsWith('[') && raw.endsWith(']'))) raw = raw.slice(1, -1).trim();
    const m = raw.match(pairRE) || raw.match(/^([+-]?\d+,\d+)(?:\s*;\s*|\s+)([+-]?\d+,\d+)$/);
    return m ? coords(m[1].replace(',', '.'), m[2].replace(',', '.'), center) : dms(raw, center);
  }
  const numeric = v => /^[+\-\d.,;\s()[\]]+$/.test(v) && /\d/.test(v);
  const direct = pair(s);
  if (direct) return direct;
  if (s.startsWith('@')) {
    const m = s.match(new RegExp('^@(' + number + '),\\s*(' + number + ')(?=[,/?&#]|$)'));
    return m ? coords(m[1],m[2],true) : null;
  }
  const message = s.replace(/(\d,)\s+(?=[+-]?\d)/g, '$1');
  // En un mensaje reenviado, preferir el enlace de Maps al resto del texto.
  const hit = message.match(/(?:https?:\/\/)?(?:www\.)?(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|g\.co\/(?:kgs|maps)\/|share\.google\/|(?:maps\.)?google\.[a-z.]+(?:\/maps|\/url\?|\/?\?))[^\s<>]*/i)
    || message.match(/(?:https?:\/\/|geo:)[^\s<>]*/i);
  if (!hit) {
    // Admitir etiquetas de ubicación sin interpretar teléfonos o importes como coordenadas.
    const labelled = s.match(/^(?:[📍🗺\ufe0f\s]*)(?:(?:(?:mi )?ubicaci[oó]n|coordenadas|destino|punto de entrega|google maps)\s*[:=\-]?\s*)?([(+\-\d\[].*)$/iu);
    if (labelled && labelled[1] !== s) {
      const raw = labelled[1].trim().replace(/\.$/, '');
      if (/[°º]/.test(raw) || /\d+[.,]\d+/.test(raw)) {
        const p = pair(raw);
        if (p) return p;
      }
    }
    return numeric(s) ? invalid : null;
  }
  let link = hit[0].replace(/[.,!;'"}]+$/, '').replace(/&amp;/gi, '&');
  if (link.endsWith(')') && !link.includes('(') || link.endsWith(']') && !link.includes('[')) link = link.slice(0,-1);
  let url, path, all;
  try {
    url = new URL(/^(?:https?:\/\/|geo:)/i.test(link) ? link : 'https://' + link);
    if (/^(?:www\.)?google\.[a-z.]+$/i.test(url.hostname) && url.pathname === '/url') {
      const nested = url.searchParams.get('url') || url.searchParams.get('q');
      if (nested && /^https?:\/\//i.test(nested)) url = new URL(nested);
    }
    path = decodeURIComponent(url.pathname);
    all = decodeURIComponent(url.href);
  } catch { return invalid; }
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'maps.app.goo.gl' || host === 'share.google' ||
      (host === 'goo.gl' && /^\/maps(?:\/|$)/i.test(path)) ||
      (host === 'g.co' && /^\/(?:kgs|maps)(?:\/|$)/i.test(path))) return {error:'short'};

  const route = path.split('/');
  const dir = route.indexOf('dir');
  const hasArrival = url.searchParams.has('destination') || url.searchParams.has('daddr');
  const isRoute = dir >= 0 || hasArrival || url.searchParams.has('origin') || url.searchParams.has('saddr');
  for (const k of ['destination', 'daddr']) {
    const v = url.searchParams.get(k);
    if (!v) continue;
    const p = pair(v);
    if (p) return p;
    if (numeric(v)) return invalid;
  }
  const skip = route.findIndex(part => /^(?:@|data=)/i.test(part));
  const steps = route.slice(dir + 1, skip < 0 ? undefined : skip);
  if (skip < 0 && steps[steps.length-1] === '') steps.pop();
  const end = steps[steps.length-1]?.replace(/\+/g, ' ');
  const markerRE = new RegExp('!3d(' + number + ')!4d(' + number + ')(?=[!/?&#,]|$)', 'gi');
  if (isRoute) {
    // La primera parada puede ser el origen. Nunca cobrarla como destino.
    const dest = dir >= 0 && steps.length >= 2 ? pair(end) : null;
    if (dest) return dest;
    if (dir >= 0 && (steps.length >= 2 && end || hasArrival)) {
      // Cada !1mN de primer nivel agrupa los N campos de una parada de ruta.
      // Un último bloque vacío significa que falta la llegada.
      const tokens = all.split('!');
      const legs = [];
      for (let i = 1; i < tokens.length; i++) {
        const count = tokens[i].match(/^1m(\d+)(?:$|[/?&#])/);
        if (!count) continue;
        const length = Number(count[1]);
        legs.push(tokens.slice(i + 1, i + 1 + length).join('!'));
        i += length;
      }
      const points = source => {
        const entries = new RegExp(markerRE.source + '|!1d(' + number + ')!2d(' + number + ')(?=[!/?&#,]|$)', 'gi');
        return [...source.matchAll(entries)].map(m => coords(m[1] ?? m[4], m[2] ?? m[3]));
      };
      // Algunos enlaces omiten los grupos. Si solo existe un punto y el
      // origen está indicado, no se puede atribuir ese punto a la llegada.
      const grouped = legs.length >= 2;
      const candidates = points(grouped ? '!' + legs[legs.length-1] : all);
      if (candidates.length && (grouped || candidates.length >= 2 || steps[0] === '')) return candidates[candidates.length-1];
    }
  } else {
    const markers = [...all.matchAll(markerRE)];
    if (markers.length) {
      const m = markers[markers.length - 1];
      return coords(m[1], m[2]);
    }
    for (const k of ['query', 'q', 'qpin', 'pin']) {
      const v = url.searchParams.get(k);
      if (!v) continue;
      const p = pair(v);
      if (p) return p;
      if (numeric(v)) return invalid;
    }
    if (url.protocol === 'geo:') {
      const parts = path.split(';')[0].split(',');
      if (parts.length > 3 || (parts.length === 3 && !new RegExp('^' + number + '$').test(parts[2]))) return invalid;
      const p = pair(parts.slice(0, 2).join(','));
      if (url.searchParams.has('q') && p?.lat === 0 && p.lon === 0) return missing;
      return p || invalid;
    }
    const p = pair(end);
    if (p) return p;
  }
  const center = all.match(new RegExp('@(' + number + '),\\s*(' + number + ')(?=[,/?&#]|$)'));
  if (center) return coords(center[1], center[2], true);
  for (const k of ['center', 'll', 'sll']) {
    const p = pair(url.searchParams.get(k), true);
    if (p) return p;
  }
  if (isRoute) return missing;
  return /![34]d[+\-\d.]|@[+\-\d.]+,/.test(all) ? invalid : missing;
}
