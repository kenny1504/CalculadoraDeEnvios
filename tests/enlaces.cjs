'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const parse = Function(fs.readFileSync(__dirname + '/../src/maps.mjs','utf8').replace('export function','function')+'\nreturn parseLocation;')();
const pos = {lat:12.12345,lon:-86.23456};
const center = {error:'center', ...pos};
let n = 0;
const check=(input,output)=>{assert.deepEqual(parse(input),output,String(input));n++};
for (const v of [
  '12.12345, -86.23456','12.12345 -86.23456','(12.12345,-86.23456)','[12.12345,-86.23456]',
  '12.12345; −86.23456','12,12345; -86,23456','12,12345 -86,23456',
  'geo:12.12345,-86.23456','geo:12.12345,-86.23456,15;u=12',
  'geo:0,0?q=12.12345%2C-86.23456(Casa)',
  'https://maps.google.com/?q=12.12345%2C-86.23456',
  'https://www.google.com/maps/search/?api=1&query=12.12345%2C+-86.23456',
  'https://www.google.com/maps/dir/?api=1&origin=12.0,-86.2&destination=12.12345,-86.23456',
  'https://www.google.com/maps/dir/11.0,-82.0/12.12345,-86.23456/@12.33,-86.2,12z',
  'https://www.google.com/maps/place/12.12345,+-86.23456/@12.33,-86.2,12z',
  'Ubicación https://www.google.com/maps/place/Managua/@11,-86,19z/data=!4m2!3d12.12345!4d-86.23456!16sAB?entry=ttu',
  'https://www.google.com/maps/@0,0,13z/data=%213d12.12345%214d-86.23456',
  'https://www.google.com/maps/@0,0,13z/data=!3d11!4d-89!3d12.12345!4d-86.23456',
  'maps.google.com?q=loc:12.12345,-86.23456',
  'https://maps.google.com/?daddr=12.12345,-86.23456',
  'www.google.com/maps/search/12.12345%2C-86.23456'
]) check(v,pos);
for(const v of ['https://maps.app.goo.gl/abc?x=1','maps.app.goo.gl/QrST','https://goo.gl/maps/abc','https://g.co/kgs/abc'])check(v,{error:'short'});
for(const v of ['https://www.google.com/maps/@12.12345,-86.23456,15z','https://www.google.com/maps/place/Managua/@12.12345,-86.23456,12z','https://maps.google.com/?ll=12.12345,-86.23456','https://maps.google.com/?center=12.12345,-86.23456'])check(v,center);
for(const v of ['San Judas','Villa 9 de Junio','25 Aniversario','Las Jagüitas','',null])check(v,null);
for(const v of ['https://maps.google.com/?q=Managua','https://www.google.com/maps/place/Managua', 'geo:0,0?q=Managua','https://example.com/'])check(v,{error:'missing'});
for(const v of ['91,-86','12,181','12.1,','12.-3, -86','12.1, -86.21,6','geo:abc','https://example.com/?q=91,99','https://google.com/maps/@91,12,13z','https://google.com/maps/!3d12!4d999'])check(v,{error:'invalid'});
check('-90,180',{lat:-90,lon:180});check('0,0',{lat:0,lon:0});
check('geo:12.12345, -86.23456',pos);
check('https://google.com/maps?q=12.12345, -86.23456',pos);
check('@12.12345,-86.23456,13z',center);
check('https://www.google.com/maps/dir/11.0,-82.0//@12.12345,-86.23456,12z',center);
check('https://www.google.com/maps/dir//12.12345,-86.23456/@12.33,-86.2,12z',pos);
check('geo:12,-86,17,1',{error:'invalid'});
// Formatos habituales al pegar un mensaje o compartir un pin.
const dms = '12°07\'24.42"N 86°14\'04.416"W';
for (const v of [
  dms,
  '12º 07′ 24,42″ N, 86º 14′ 04,416″ O',
  '📍 Ubicación: 12.12345, -86.23456',
  'Coordenadas: 12.12345, -86.23456.',
  'Mi ubicación:\n12.12345, -86.23456',
  '📍 12.12345, -86.23456',
  'Aquí queda: (https://maps.google.com/?q=12.12345,-86.23456)',
  'https://otro.ejemplo/ 📍 Ubicación https://maps.google.com/maps?q=12.12345,-86.23456',
  'https://www.google.com/maps/place/' + encodeURIComponent(dms) + '/@12,-86,13z',
  'https://www.google.com/maps/place/' + encodeURIComponent(dms).replaceAll('%20','+') + '/@12,-86,13z',
  'https://maps.google.com/?q=' + encodeURIComponent(dms),
  'https://www.google.com/url?q=' + encodeURIComponent('https://maps.google.com/?q=12.12345,-86.23456'),
  'https://www.google.com/maps/dir/Casa/Tienda/@12,-86,12z/data=!4m14!4m13!1m5!1m1!1sAAA!2m2!1d-86!2d12!1m5!1m1!1sBBB!2m2!1d-86.23456!2d12.12345!3e0',
  'https://www.google.com/maps/dir//Tienda/@12,-86,12z/data=!4m9!4m8!1m0!1m5!1m1!1sB!2m2!1d-86.23456!2d12.12345!3e0',
  'https://www.google.com/maps/dir/Casa/Tienda/@12,-86,12z/data=!1d-86!2d12!1d-86.23456!2d12.12345',
  'https://www.google.com/maps/dir/Casa/Tienda/@12,-86,12z/data=!3d12!4d-86!3d12.12345!4d-86.23456',
  'https://www.google.com/maps/dir//Tienda/@12,-86,12z/data=!1d-86.23456!2d12.12345',
  'https://www.google.com/maps/dir/Origen/12.12345,-86.23456/@12,-86,12z/data=!3d12!4d-86',
  'https://www.google.com/maps/dir/Origen/Parada/12.12345,-86.23456/@12,-86,12z/data=!3d12!4d-86',
  'https://www.google.com/maps/dir/?origin=12,-86&destination=12.12345,-86.23456&data=!3d12!4d-86',
  'https://www.google.com/maps/dir/?api=1&amp;origin=12,-86&amp;destination=12.12345%2C-86.23456'
]) check(v,pos);
for (const v of [
  'https://www.google.com/maps/dir/Origen//@12.12345,-86.23456,12z/data=!3d12!4d-86',
  'https://www.google.com/maps/dir/Origen/Destino/@12.12345,-86.23456,12z/data=!1m5!1m1!1sAAA!2m2!1d-86!2d12!1m0!3e0',
  'https://www.google.com/maps/dir/Origen/Destino/@12.12345,-86.23456,12z/data=!3d12!4d-86',
  'https://www.google.com/maps/dir/Origen/12,-86//@12.12345,-86.23456,12z/data=!3d12!4d-86'
]) check(v,center);
for (const v of [
  'https://www.google.com/maps/dir/Origen/Destino/data=!3d12!4d-86',
  'https://www.google.com/maps/dir/12.1,-86.2/',
  'https://www.google.com/maps/dir/12.1,-86.2//data=!3d12!4d-86',
  'https://www.google.com/maps/dir/?api=1&origin=12.1,-86.2&q=12.1,-86.2',
  'https://www.google.com/maps/dir/?origin=12.1,-86.2&destination=Casa&data=!3d12!4d-86'
]) check(v,{error:'missing'});
for (const v of ['share.google/1234','https://g.co/maps/abcd','📍 https://maps.app.goo.gl/11ovQVehwvLz9qnn7?g_st=iw']) check(v,{error:'short'});
for (const v of ['12°60\'24"N 86°14\'04"W','91°01\'24"N 86°14\'04"W','12°07\'24"N 86°14\'60"W']) check(v,{error:'invalid'});
for (const v of ['Pagar C$ 100 al 8888 8888','Barrio 15 de Mayo','Teléfono: 8888-8888','C$ 12.50 y C$ 20.50']) check(v,null);
console.log(n+' pruebas superadas');
