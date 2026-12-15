'use strict';
// Ejecutar con node --test tests/mapa.cjs. No requiere red ni navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/gi)]
  .map(match => match[1])
  .filter(code => /const\s+layerPaths\s*=/.test(code));
assert.equal(inline.length, 1, 'Debe haber un solo programa de mapa en el HTML');

const code = inline[0];
const cut = code.search(/const\s+layerPaths\s*=/);
let core = code.slice(0, cut);
// La búsqueda pertenece al controlador de interfaz. Cargamos solo la función pura.
if (!/function\s+find\s*\(/.test(core)) {
  const search = code.match(/function\s+find\s*\([^)]*\)\s*\{[\s\S]*?\n\s*\}(?=\s*function\s+suggest\s*\()/);
  assert.ok(search, 'No se encontró la búsqueda de barrios');
  core += '\n' + search[0];
}
const expose = `
return {
  baseCfg, validate, toXY, toLL, inside, ring, zoneFor, overWater,
  borderDistance, onMap, moveEdge, irregular, limit, parseLocation,
  clean, places, find, money, dir, blocks, L, R, T, B,
  get config() { return cfg; },
  set config(next) { cfg = next; recompute(); }
};`;
const loadMap = new Function(core + expose);
// Verificar el HTML desplegado con su configuración real. Las demás pruebas usan
// las tarifas originales para que sigan siendo repetibles tras personalizar el mapa.
const deployed = loadMap();
test('El HTML corresponde a la configuración de la distribución', () => {
  const initial = JSON.parse(fs.readFileSync(path.join(__dirname,'..','config.json'),'utf8'));
  assert.ok(deployed.validate(deployed.config));
  for (const key of ['origin','label','distance','rates','edges']) {
    if (key in initial) assert.deepEqual(deployed.config[key], initial[key]);
  }
  assert.equal(deployed.zoneFor(deployed.toXY(...deployed.config.origin)), 0);
});
const original = {origin:[12.1481185,-86.3515426],label:'Residencial San Andrés',rates:[100,130,150,200,250],distance:[5,10,15,20,30]};
const m = new Function(core.replace(/^const SETTINGS=.*;$/m, 'const SETTINGS='+JSON.stringify(original)+';') + expose)();
test.beforeEach(() => { m.config = m.baseCfg(); });

test('Las cinco tarifas y la ubicación de salida coinciden con la configuración inicial', () => {
  assert.ok(m.validate(m.config));
  assert.deepEqual(m.config.rates, [100, 130, 150, 200, 250]);
  assert.deepEqual(m.config.distance, [5, 10, 15, 20, 30]);
  assert.equal(m.zoneFor(m.toXY(...m.config.origin)), 0);
  assert.equal(m.money(130), 'C$ 130');
  assert.equal(m.limit(0), 'Hasta 5 km');
});

test('La búsqueda devuelve nombres útiles aunque falten tildes o se agregue un prefijo', () => {
  assert.ok(m.places.length >= 1000);
  assert.equal(m.find('  LAS JAGUITAS  ')[0].name, 'Las Jagüitas');
  assert.equal(m.find('Barrio San Judas')[0].name, 'San Judas');
  assert.equal(m.find('monseñor lezcano')[0].name, 'Monseñor Lezcano');
  assert.equal(m.find('')[0], undefined);
  assert.equal(m.find('xxyyzz-sin-coincidencia').length, 0);
});

test('Los cinco destinos de referencia generan la tarifa correspondiente', () => {
  const names = ['Las Brisas', 'San Judas', 'Bello Horizonte', 'Aeropuerto Augusto C. Sandino', 'Veracruz'];
  const tariffs = [100, 130, 150, 200, 250];
  names.forEach((name, i) => {
    const place = m.find(name)[0];
    assert.equal(place.name, name);
    const zone = m.zoneFor(place.p);
    assert.equal(zone, i, name);
    assert.equal(m.config.rates[zone], tariffs[i], name);
  });
});

test('Las ubicaciones de los barrios conservan sus coordenadas al proyectarlas y al invertir la proyección', () => {
  for (const place of m.places) {
    const [lat, lon] = m.toLL(place.p);
    assert.ok(Math.abs(lat - place.lat) < 1e-8 && Math.abs(lon - place.lon) < 1e-8, place.name);
    assert.ok(m.onMap(place.p), place.name);
    assert.ok(!m.overWater(place.p), place.name);
  }
});

test('El contorno del polígono se considera parte de su interior', () => {
  const square = [0, 0, 20, 0, 20, 20, 0, 20];
  for (const pt of [[0, 0], [10, 0], [0, 10], [20, 20], [15, 10]]) assert.ok(m.inside(pt, square));
  for (const pt of [[-1, 0], [10, 21], [21, 20]]) assert.ok(!m.inside(pt, square));
});

test('En los cinco límites se cobra la zona interior y un metro después cambia el resultado', () => {
  const checked = new Set();
  for (const angle of [0, 15, 30, 45, 60, 90, 120, 180, 225, 270, 330]) {
    const a = angle * Math.PI / 180;
    const pt = r => [r * Math.cos(a), r * Math.sin(a)];
    m.config.distance.forEach((km, i) => {
      const r = km * 1000;
      if (![r - 1, r, r + 1].every(v => m.onMap(pt(v)) && !m.overWater(pt(v)))) return;
      checked.add(i);
      assert.equal(m.zoneFor(pt(r - 1)), i);
      assert.equal(m.zoneFor(pt(r)), i);
      assert.ok(m.borderDistance(pt(r)) < 0.001);
      assert.equal(m.zoneFor(pt(r + 1)), i === 4 ? -1 : i + 1);
    });
  }
  assert.equal(checked.size, 5);
});

test('El lago y las coordenadas fuera de la cobertura no se cobran', () => {
  assert.equal(m.zoneFor(m.toXY(12.196, -86.24)), -2);
  assert.equal(m.zoneFor(m.toXY(11, -86.33)), -1);
  assert.equal(m.zoneFor([m.R + 1, m.B]), -1);
});

test('La muestra de puntos terrestres no deja huecos entre radios', () => {
  const count = [0, 0, 0, 0, 0];
  const radii = m.config.distance.map(km => km * 1000);
  for (let y = m.T; y < m.B; y += 675) {
    for (let x = m.L; x < m.R; x += 675) {
      if (m.overWater([x, y])) continue;
      const r = Math.hypot(x, y);
      // El segmento entre dos vértices se separa del arco menos de 2 metros.
      if (radii.some(limit => Math.abs(r - limit) < 2)) continue;
      const expected = radii.findIndex(limit => r <= limit);
      assert.equal(m.zoneFor([x, y]), expected);
      if (expected >= 0) count[expected]++;
    }
  }
  assert.ok(count.every(n => n > 0));
});

test('Al desplazar un vértice se actualizan el precio y el área, también después de restaurar los datos', () => {
  const p = [5200, 0];
  assert.equal(m.zoneFor(p), 1);
  m.moveEdge(0, 0, 5500);
  m.config.rates[0] = 115;
  assert.equal(m.zoneFor(p), 0);
  assert.equal(m.limit(0), 'Personalizada');
  const saved = JSON.stringify(m.config);
  m.config = m.baseCfg();
  assert.equal(m.zoneFor(p), 1);
  m.config = JSON.parse(saved);
  assert.ok(m.validate(m.config));
  assert.equal(m.config.rates[m.zoneFor(p)], 115);
});

test('Los ajustes extremos conservan la separación mínima entre zonas', () => {
  for (let k = 0; k < m.blocks; k++) {
    for (let zone = 0; zone < 5; zone++) {
      m.moveEdge(zone, k, (zone + k) % 2 ? 90000 : -1);
    }
  }
  assert.ok(m.validate(m.config));
  for (let i = 1; i < 5; i++) {
    for (let k = 0; k < m.blocks; k++) assert.ok(m.config.edges[i][k] - m.config.edges[i - 1][k] >= 100);
  }
});

test('El cambio de salida reposiciona las zonas y se detectan configuraciones inválidas', () => {
  const c = m.baseCfg();
  c.origin = m.toLL([11000, 1000]);
  assert.ok(m.validate(c));
  m.config = c;
  assert.equal(m.zoneFor([11000, 1000]), 0);
  assert.equal(m.zoneFor([0, 0]), 2);
  for (const change of [
    a => { a.origin = [12.196, -86.24]; },
    a => { a.rates[2] = -5; },
    a => { a.distance[2] = 10; },
    a => { a.edges[1][0] = a.edges[0][0]; },
    a => { a.rates.pop(); }
  ]) {
    const bad = m.baseCfg();
    change(bad);
    assert.equal(m.validate(bad), false);
  }
});

test('Se leen coordenadas y enlaces completos con marcador o destino explícito', () => {
  const target = {lat: 12.12345, lon: -86.23456};
  for (const s of [
    '12.12345, -86.23456', '12.12345 -86.23456', '12,12345; -86,23456',
    'geo:12.12345,-86.23456', 'geo:0,0?q=12.12345%2C-86.23456(Casa)',
    'https://maps.google.com/?q=12.12345%2C-86.23456',
    'https://www.google.com/maps/search/?api=1&query=12.12345%2C+-86.23456',
    'https://www.google.com/maps/dir/?api=1&origin=12,-86&destination=12.12345,-86.23456',
    'https://www.google.com/maps/place/Managua/@11,-86,19z/data=!4m2!3d12.12345!4d-86.23456!16sAB',
    'https://www.google.com/maps/dir/11.0,-82.0/12.12345,-86.23456/@12.33,-86.2,12z'
  ]) assert.deepEqual(m.parseLocation(s), target, s);
});

test('Se distinguen enlaces cortos, vistas sin pin, nombres y coordenadas inválidas', () => {
  for (const s of ['https://maps.app.goo.gl/ABC123', 'https://goo.gl/maps/ABC123']) {
    assert.equal(m.parseLocation(s).error, 'short');
  }
  assert.deepEqual(m.parseLocation('https://www.google.com/maps/@12.12345,-86.23456,15z'),
    {error: 'center', lat: 12.12345, lon: -86.23456});
  assert.equal(m.parseLocation('https://www.google.com/maps/place/Managua').error, 'missing');
  for (const s of ['91,-86', '12,181', '12.1,', 'geo:abc']) assert.equal(m.parseLocation(s).error, 'invalid');
  for (const s of ['San Judas', 'Las Jagüitas', '25 Aniversario']) assert.equal(m.parseLocation(s), null);
});
