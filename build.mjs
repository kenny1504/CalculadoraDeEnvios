// Compila el HTML autocontenido sin instalar herramientas de terceros.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const inline = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const [template, css, maps, links, geo, canvas, ui, raw, config] = await Promise.all([
  'src/plantilla.html', 'src/estilos.css', 'src/maps.mjs', 'src/links.mjs', 'src/zonas.js',
  'src/mapa.js', 'src/interfaz.js', 'src/cartografia.json', 'config.json'
].map(read));
const settings = JSON.parse(config);
const revision = createHash('sha256').update(JSON.stringify(settings)).digest('hex').slice(0, 16);
const core = [
  "'use strict';", 'const SETTINGS=' + inline(settings) + ';',
  'const REVISION=' + inline(revision) + ';',
  'const D=' + inline(JSON.parse(raw)) + ';',
  maps.replace('export function parseLocation', 'function parseLocation'), links.replace(/^export /gm,''), geo
].join('\n');
if (!new Script(core + '\nvalidate(cfg)').runInNewContext({URL})) {
  throw new Error('Verificá la salida, los cinco precios, los radios y los bordes en config.json.');
}
const code = [core, canvas, ui].join('\n');
new Script(code);
if (/<\/script/i.test(code)) throw new Error('Revisá el contenido de los scripts antes de incrustarlos.');
const html = template.replace('__CSS__', () => css).replace('__CONTENT__', () => code);
await mkdir(new URL('public/', import.meta.url), {recursive:true});
await writeFile(new URL('public/index.html', import.meta.url), html);
console.log('Mapa creado en public/index.html (' + Buffer.byteLength(html) + ' bytes).');
