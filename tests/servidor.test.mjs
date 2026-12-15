import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createMapServer } from '../server.mjs';

async function open(t, options={}) {
  const app = createMapServer({user:'',password:'', ...options});
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const base='http://127.0.0.1:'+app.address().port;
  return (path,init)=>fetch(base+path,init);
}
const post = value => ({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
test('HTML autónomo y versión servida contienen el mismo mapa',async t=>{
  const request=await open(t);
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  assert.ok(html.includes('<meta name="map-resolver" content="">'));
  const home=await request('/');
  assert.equal(home.status,200);
  assert.equal(home.headers.get('content-encoding'),'gzip');
  assert.equal(await home.text(),html.replace('<meta name="map-resolver" content="">','<meta name="map-resolver" content="./resolve">'));
  const next=await request('/index.html',{headers:{'If-None-Match':home.headers.get('etag')}});
  assert.equal(next.status,304);
  assert.equal((await request('/healthz')).status,200);
});
test('Se sirve el HTML sin compresión cuando el cliente lo solicita',async t=>{
  const request=await open(t);
  const r=await request('/index.html',{headers:{'Accept-Encoding':'identity'}});
  assert.equal(r.headers.get('content-encoding'),null);
  assert.ok((await r.text()).startsWith('<!doctype html>'));
});
test('El acceso opcional protege tanto el mapa como los enlaces',async t=>{
  const user='equipo',password=randomUUID();
  const request=await open(t,{user,password});
  assert.equal((await request('/')).status,401);
  assert.equal((await request('/resolve',post({code:'abcd'}))).status,401);
  const auth='Basic '+Buffer.from(user+':'+password).toString('base64');
  assert.equal((await request('/',{headers:{Authorization:auth}})).status,200);
  assert.equal((await request('/healthz')).status,200);
});
test('Una redirección de Google con marcador produce coordenadas',async t=>{
  const request=await open(t,{requestGoogle:async(url, options)=>{
    assert.equal(url,'https://maps.app.goo.gl/ABcd12');
    assert.equal(options.redirect,'manual');
    return Response.redirect('https://www.google.com/maps/place/Lugar/@12.11,-86.22,14z/data=!3d12.135!4d-86.239',302);
  }});
  assert.deepEqual(await (await request('/resolve',post({code:'ABcd12'}))).json(),{lat:12.135,lon:-86.239});
});
test('Un centro de vista sin marcador requiere confirmación',async t=>{
  const request=await open(t,{requestGoogle:async()=>Response.redirect('https://www.google.com/maps/@12.11,-86.22,14z',302)});
  assert.deepEqual(await (await request('/resolve',post({code:'ABcd12'}))).json(),{error:'center',lat:12.11,lon:-86.22});
});
test('Un enlace sin ubicación permite pedir coordenadas al usuario',async t=>{
  const request=await open(t,{requestGoogle:async()=>new Response('')});
  assert.deepEqual(await (await request('/resolve',post({code:'ABcd12'}))).json(),{error:'missing'});
});
test('Solo se envía a Google el identificador del enlace corto',async t=>{
  const {sharedLink}=await import('../src/links.mjs');
  const share=sharedLink('Entrega para hoy 📍 https://maps.app.goo.gl/ABcd12?g_st=iw Tel. 00000000');
  assert.deepEqual(share,{kind:'maps',code:'ABcd12'});
  const request=await open(t,{requestGoogle:async url=>{
    assert.equal(url,'https://maps.app.goo.gl/ABcd12');
    return Response.redirect('https://maps.google.com/?q=12.114125,-86.296709',302);
  }});
  assert.deepEqual(await (await request('/resolve',post(share))).json(),{lat:12.114125,lon:-86.296709});
});
test('Se siguen enlaces encadenados hasta el destino de la ruta',async t=>{
  const calls=[];
  const request=await open(t,{requestGoogle:async url=>{
    calls.push(url);
    return Response.redirect(calls.length===1?'https://maps.app.goo.gl/ABcd12?g_st=iw':'https://www.google.com/maps/dir/?api=1&origin=12.1,-86.3&destination=12.08,-86.17',302);
  }});
  assert.deepEqual(await (await request('/resolve',post({kind:'classic',code:'ABCD'}))).json(),{lat:12.08,lon:-86.17});
  assert.deepEqual(calls,['https://goo.gl/maps/ABCD','https://maps.app.goo.gl/ABcd12']);
});
test('Enlaces de Maps reconocibles en texto, incluso con redirección',async()=>{
  const {sharedLink}=await import('../src/links.mjs');
  for(const [domain,kind] of [['g.co/kgs','kgs'],['g.co/maps','gmaps'],['share.google','share'],['goo.gl/maps','classic'],['maps.app.goo.gl','maps']]){
    const input='https://'+domain+'/Ab-cD012';
    assert.deepEqual(sharedLink('Mi casa ('+input+')'),{kind,code:'Ab-cD012'});
    assert.deepEqual(sharedLink('https://www.google.com/url?q='+encodeURIComponent(input)),{kind,code:'Ab-cD012'});
  }
});
test('Una zona sin coordenadas no se deduce del punto de partida',async t=>{
  const request=await open(t,{requestGoogle:async()=>Response.redirect('https://www.google.com/maps/dir/12.15,-86.35//data=!3d12.15!4d-86.35',302)});
  assert.deepEqual(await (await request('/resolve',post({kind:'maps',code:'ABCD'}))).json(),{error:'missing'});
});
test('Se preserva la posición real del marcador aunque el encuadre sea distinto',async t=>{
  const request=await open(t,{requestGoogle:async()=>Response.redirect('https://www.google.com/maps/place/Prueba/@12.15,-86.35,12z/data=!3d12.080622!4d-86.166854',302)});
  assert.deepEqual(await (await request('/resolve',post({kind:'maps',code:'ABCD'}))).json(),{lat:12.080622,lon:-86.166854});
});
