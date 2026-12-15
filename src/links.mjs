// El navegador envía solo el código y su formato. Las tarifas y el texto del mensaje son locales.
export const providers = Object.freeze({
  maps: 'https://maps.app.goo.gl/',
  classic: 'https://goo.gl/maps/',
  kgs: 'https://g.co/kgs/',
  gmaps: 'https://g.co/maps/',
  share: 'https://share.google/'
});
export function sharedLink(value) {
  let text = String(value ?? '').replace(/[\u200b-\u200f\ufeff]/g,'');
  if (text.length > 32768) return null;
  try { text = decodeURIComponent(text) } catch {}
  const found = /(?:^|[^a-z0-9_.-])(?:https?:\/\/)?(?:www\.)?(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|g\.co\/maps|share\.google)\/([a-z0-9_-]{4,86})(?=$|[\s/?#&.,!;)'"}\]<>])/i.exec(text);
  if (!found) return null;
  const kind = Object.keys(providers).find(key => providers[key].slice(8,-1) === found[1].toLowerCase());
  if (!kind) return null;
  return {kind, code:found[2]};
}
