const $=s=>document.getElementById(s),text=(s,v)=>$(s).textContent=v,show=(s,v=true)=>$(s).hidden=!v;
const canvas=$('map'),ctx=canvas.getContext('2d'),input=$('query');
for(const row of cfg.edges)Object.freeze(row);
for(const value of [cfg.origin,cfg.rates,cfg.distance,cfg.edges,cfg])Object.freeze(value);
const localResolver=document.querySelector('meta[name="map-resolver"]').content;
const resolver=localResolver||'https://envios-managua-5-zonas.stony-swift-9917.chatgpt.site/resolve';
const helpText='Pegá la ubicación de Google Maps del cliente o buscá un barrio.';
show('networkInfo',!localResolver);
let activeLookup=null;
function stopLookup(){
 if(activeLookup){activeLookup.abort();activeLookup=null}
 $('help').classList.remove('busy');
}
text('intro',helpText);
const ll=p=>toLL(p).map(t=>t.toFixed(6)).join(', ');
let dpr=1,elapsed,queued,gestureTimer,drawFast=false,sequence=0;
function theme(node,z){node.style.setProperty('--tone',colors[z]);node.style.setProperty('--tint',pale[z])}
function toast(s){text('msg',s);show('msg');clearTimeout(elapsed);elapsed=setTimeout(()=>show('msg',false),3300)}
const mobile=()=>window.innerWidth<=850;
const fitScale=()=>Math.min(view.cw/W,view.ch/H);
const startScale=()=>mobile()?Math.max(view.ch/H*.96,view.cw/W):Math.max(view.cw/W,Math.min(view.ch/H*.93,view.cw/W*1.12));
function paint(quick=false){
 drawFast=quick;
 if(quick){clearTimeout(gestureTimer);gestureTimer=setTimeout(()=>paint(false),145)}
 if(queued)return;
 queued=requestAnimationFrame(()=>{
 queued=0;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 draw(ctx,view,false,drawFast);
 $('minus').disabled=view.scale<=fitScale()*1.001;$('plus').disabled=view.scale>=1.68;
 });
}
function adjust(fast=false){
 view.scale=clamp(view.scale,fitScale(),1.7);
 const ww=view.cw/view.scale/2,hh=view.ch/view.scale/2;
 view.x=ww>=W/2?(R+L)/2:clamp(view.x,L+ww*.82,R-ww*.82);
 view.y=hh>=H/2?(B+T)/2:clamp(view.y,T+hh*.76,B-hh*.76);
 paint(fast)
}
function resetView(full=false){
 view.scale=full?fitScale():startScale();
 view.x=mobile()&&!full?8600:(L+R)/2-(view.cw/W<view.scale?Math.min(1200,(W-view.cw/view.scale)/2):0);
 view.y=(T+B)/2;adjust()
}
function resize(){
 const b=canvas.getBoundingClientRect(),first=!canvas.dataset.ready,old=view.scale,changed=Math.abs(b.width-view.cw)>24;
 if(!b.width||!b.height)return;
 dpr=Math.min(2.5,window.devicePixelRatio||1);
 canvas.width=Math.round(b.width*dpr);canvas.height=Math.round(b.height*dpr);
 view.cw=b.width;view.ch=b.height;canvas.dataset.ready=1;
 if(first||changed&&!choice)resetView();else{view.scale=old;adjust()}
}
function fly(p,scale=.096){
 view.x=p[0];view.y=p[1];view.scale=Math.max(startScale(),scale);adjust()
}
function zoom(factor,xy=[view.cw/2,view.ch/2]){
 let p=world(xy);view.scale=clamp(view.scale*factor,fitScale(),1.7);
 let after=world(xy);view.x+=p[0]-after[0];view.y+=p[1]-after[1];adjust(true)
}
function list(){
 text('originName',cfg.label);$('originName').title=ll(origin);$('list').replaceChildren();
 const q=choice?zoneFor(choice.p):-1;
 cfg.rates.forEach((r,i)=>{
   const el=document.createElement('button');el.className='priceRow';theme(el,i);
   el.setAttribute('aria-pressed',String(filterZone===i));
   el.classList.toggle('selected',filterZone===i||(filterZone===null&&q===i));
   el.innerHTML='<span class="num">'+(i+1)+'</span><span class="zn">Zona '+(i+1)+'</span><span class="lim">'+limit(i)+'</span><strong>'+money(r)+'</strong>';
   el.onclick=()=>{const prev=filterZone;resetField();filterZone=prev===i?null:i;list();resetView(true)};
   $('list').append(el);
 });
 show('viewAll',filterZone!==null);
 text('tariffNote',cfg.edges.some((a,i)=>irregular(i))?'Los bordes personalizados del mapa determinan la tarifa. La zona interior tiene prioridad en los límites.':'Los radios se miden en línea recta. En el límite se cobra la zona interior. El área gris queda fuera de cobertura.');
 show('mapCaption',filterZone!==null);if(filterZone!==null)text('mapCaption','Zona '+(filterZone+1)+' · '+money(cfg.rates[filterZone]));
}
$('viewAll').onclick=()=>{filterZone=null;list();resetView()};
function warn(message,act=null){
 show('openShared',false);show('message');text('warning',message);show('help',false);show('confirm',!!act);$('confirm').onclick=act;show('result',false)
}
function hideChoices(){show('matches',false);input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1}
function empty(){
 stopLookup();++sequence;hideChoices();choice=null;filterZone=null;show('message',false);show('help');text('help','También podés tocar el mapa para cotizar.');show('result',false);list();paint()
}
function resetField(){input.value='';show('clear',false);empty()}
function result(){
 show('help',!choice);show('message',false);show('result',false);
 if(!choice)return;
 const {name,p,approx}=choice,z=zoneFor(p);
 if(z<0){warn(z===-2?'La ubicación cae en el agua. Elegí un punto de entrega en tierra.':'Fuera de cobertura. Consultá el envío por separado.');return}
 show('result');theme($('result'),z);text('amount',money(cfg.rates[z]));text('zoneName','Zona '+(z+1));
 const nearest=choice.fromMaps?nearby(p):'';
 text('target',choice.fromMaps?(nearest?'Cerca de '+nearest:'Destino de Google Maps'):name||'Punto de entrega');
 $('seePin').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(ll(p).replace(' ',''));
 text('detail',fmt.format(Math.round(distance(p,origin)/10)/100)+' km en línea recta · '+ll(p));
 const edge=borderDistance(p);
 let note=approx?'La tarifa corresponde al punto de referencia. Para confirmar, pegá la ubicación exacta.':'';
 if(edge<.05)note='Sobre el límite. Se aplicó la tarifa de la zona interior.';
 else if(edge<250)note='A menos de 250 m de un límite. Confirmá el punto exacto de entrega.';
 text('caution',note);show('caution',!!note)
}
function nearby(point){
 let max=1100, nearest='';
 for(const place of places){
  const d=distance(place.p,point);
  if(d<max){max=d;nearest=place.name}
 }
 return nearest;
}
function select(p,name='',approx=false,center=true,fromMaps=false){
 stopLookup();sequence++;hideChoices();input.blur();filterZone=null;show('clear');input.value=name||ll(p);
 choice={p,name,approx,fromMaps};result();list();
 if(center&&onMap(p))fly(p,Math.max(view.scale,Math.min(.129,Math.max(.062,startScale()*2.15))));
 else paint();
}
$('copy').onclick=async()=>{if(!choice)return;const z=zoneFor(choice.p);
 const msg='Onstep · Envío '+(choice.name?'a '+choice.name:'al punto indicado')+' · Zona '+(z+1)+' · '+money(cfg.rates[z])+(choice.approx?' (por confirmar con la ubicación exacta)':'');
 try{await navigator.clipboard.writeText(msg);toast('Cotización copiada.')}catch{window.prompt('Copiá la cotización',msg)}
};
let active=-1,suggestions=[];
const frequency=new Map();
for(let pl of places)frequency.set(pl.key,1+(frequency.get(pl.key)||0));
function find(s){
 const q=clean(s);if(!q)return [];
 const words=q.split(' ').filter(w=>!['barrio','residencial','colonia','comarca','reparto','de','las','los','del','el','la'].includes(w));
 const a=words.length?words:q.split(' ');
 return places.filter(e=>a.every(w=>e.key.includes(w))).map(e=>[e,e.key===q?0:e.key.startsWith(q)?1:e.key.includes(q)?2:3]).sort((a,b)=>a[1]-b[1]||a[0].i-b[0].i).map(a=>a[0])
}
function suggest(){
 hideChoices();let s=input.value.trim();if(!s||parseLocation(s)&&!/^\d{1,3}$/.test(s))return;
 const hits=find(s);suggestions=hits.slice(0,24);const ul=$('matches');ul.replaceChildren();
 if(!hits.length)return;
 for(const [i,pl] of suggestions.entries()){
    const li=document.createElement('li'),span=document.createElement('span'),small=document.createElement('small'),pr=document.createElement('strong');
    li.id='hit'+i;li.setAttribute('role','option');li.dataset.id=i;
    const z=zoneFor(pl.p);span.textContent=pl.name;small.textContent=(z<0?'Fuera de cobertura':'Zona '+(z+1))+(frequency.get(pl.key)>1?' · '+ll(pl.p):'');
    span.append(small);if(z>=0){pr.textContent=money(cfg.rates[z]);pr.style.color=colors[z]}
    li.append(span,pr);ul.append(li)
 }
 show('matches');ul.scrollTop=0;input.setAttribute('aria-expanded','true')
}
function choose(pl){select(pl.p,pl.name,true)}
$('matches').onclick=e=>{const li=e.target.closest('li');if(li)choose(suggestions[li.dataset.id])};
document.addEventListener('pointerdown',e=>{if(!$('search').contains(e.target))hideChoices()});
input.oninput=e=>{
 empty();show('clear',!!input.value);suggest();
 if(e?.inputType==='insertFromPaste'||e?.inputType==='insertFromDrop')quoteIfPoint();
};
input.onfocus=()=>{if(input.value)input.select()};
input.onkeydown=e=>{
 if(e.key==='Escape'||e.key==='Tab')hideChoices();
 if(!['ArrowUp','ArrowDown'].includes(e.key)||$('matches').hidden)return;
 e.preventDefault();
 if(active>=0)$('hit'+active).classList.remove('active');
 active=(active+(e.key==='ArrowDown'?1:active<0?0:-1)+suggestions.length)%suggestions.length;
 const li=$('hit'+active);li.classList.add('active');input.setAttribute('aria-activedescendant',li.id);li.scrollIntoView({block:'nearest'})
};
$('clear').onclick=()=>{resetField();resetView();input.focus()};
async function submit(){
 if(active>=0&&!$('matches').hidden){choose(suggestions[active]);return}
 const s=input.value.trim();if(!s){input.focus();return}
 empty();const id=sequence;let q=parseLocation(s);
 const viaMaps=q?.error==='short'||/(?:https?:\/\/|google\.|goo\.gl|geo:)/i.test(s);
 if(q?.error==='short'){
    const share=sharedLink(s);
    if(!share){warn('El enlace parece incompleto. Copiá de nuevo la ubicación desde Google Maps.');return}
    const controller=new AbortController();activeLookup=controller;
    const timer=setTimeout(()=>controller.abort(),12000);
    text('help','Buscando el punto en Google Maps…');$('help').classList.add('busy');
    let issue='';
    try{
      const resp=await fetch(new URL(resolver,document.baseURI),{
        method:'POST',credentials:'same-origin',referrerPolicy:'no-referrer',
        headers:{'Content-Type':localResolver?'application/json':'text/plain;charset=UTF-8'},
        body:JSON.stringify(share),signal:controller.signal
      });
      if(!resp.ok)throw Error();
      const val=await resp.json();
      if(id!==sequence)return;
      if(Number.isFinite(val?.lat)&&Math.abs(val.lat)<=90&&Number.isFinite(val?.lon)&&Math.abs(val.lon)<=180&&(!val.error||val.error==='center'))q=val;
      else issue='El enlace no contiene un marcador legible. Abrilo y pegá las coordenadas del punto de entrega.';
    }catch{
      issue='No se pudo consultar Google Maps. Revisá la conexión o pegá las coordenadas del marcador.';
    }finally{
      clearTimeout(timer);
      if(activeLookup===controller){activeLookup=null;$('help').classList.remove('busy')}
    }
    if(id!==sequence)return;
    text('help','También podés tocar el mapa para cotizar.');
    if(issue){
      warn(issue);$('openShared').href=providers[share.kind]+share.code;show('openShared');return
    }
 }
 if(!q){
    const hits=find(s);
    if(hits.length===1||hits.length&&hits[0].key===clean(s)&&frequency.get(hits[0].key)===1)choose(hits[0]);
    else if(hits.length)suggest();
    else warn('No encontré ese nombre. Pegá las coordenadas o marcá el destino en el mapa.');
    return
 }
 if(q.error==='center'){warn('El enlace solo indica el centro de la vista. Confirmá si es el punto correcto ('+q.lat.toFixed(6)+', '+q.lon.toFixed(6)+').',()=>select(toXY(q.lat,q.lon),'',false,true,viaMaps));return}
 if(q.error||!Number.isFinite(q.lat)||!Number.isFinite(q.lon)){warn(q.error==='invalid'?'Usá el formato latitud, longitud. Por ejemplo, 12.1200, -86.2500.':'No pude obtener el marcador del enlace. Copiá las coordenadas del pin de Google Maps o elegí el punto en el mapa.');return}
 select(toXY(q.lat,q.lon),'',false,true,viaMaps)
}
$('search').onsubmit=e=>{e.preventDefault();submit()};
function quoteIfPoint(){
 const s=input.value.trim();
 if(s&&parseLocation(s)&&!/^\d+$/.test(s))submit()
}
function pasteValue(textValue){
 if(!textValue.trim())return;
 input.value=textValue.trim().replace(/[\n\r]+/g,' ');
 empty();show('clear');suggest();
 const q=parseLocation(input.value);
 if(q&&!/^\d+$/.test(input.value))submit();
 else if(!q&&find(input.value).length===1)submit();
 else input.focus();
}
input.addEventListener('paste',event=>{
 const raw=event.clipboardData?.getData('text/plain');
 if(!raw)return;
 // Al pegar una ubicación completa, sustituir cualquier consulta previa.
 const parsed=parseLocation(raw);
 if(parsed&&(!parsed.error||['short','center','missing'].includes(parsed.error))){
   event.preventDefault();pasteValue(raw)
 }
});
$('pasteMap').onclick=async()=>{
 const before=sequence;
 try{
   const str=await navigator.clipboard.readText();
    if(sequence!==before)return;
   if(!str.trim())throw Error();
   pasteValue(str)
 }catch{
    if(sequence!==before)return;
   input.focus();toast('Pegá la ubicación directamente en el campo de búsqueda.')
 }
};
$('export').onclick=async()=>{
 const c=document.createElement('canvas');$('export').disabled=true;
 try{await $('onstepLogo').decode();poster(c,$('onstepLogo'));c.toBlob(blob=>{if(!blob){toast('No se pudo crear la imagen.');$('export').disabled=false;return}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.download='Tarifas-Managua-Onstep.png';a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);$('export').disabled=false
 },'image/png')}catch{toast('No se pudo crear el mapa.');$('export').disabled=false}
};
const fingers=new Map();let drag=null,moved=false;
function local(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function gesture(){
 const [a,b]=fingers.values();
 return b?{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:distance(a,b)}:{x:a[0],y:a[1],d:0}
}
function hold(){drag={...gesture(),x0:view.x,y0:view.y,s:view.scale}}
function getHit(x,y){return hits.find(a=>(Math.abs(a.x-x)<a.w/2&&Math.abs(a.y-y)<a.h/2)||Math.hypot(a.px-x,a.py-y)<6)}
function hover(e){
 if(e.pointerType!=='mouse')return;
 let [x,y]=local(e);canvas.style.cursor='crosshair';
 const hit=getHit(x,y),pt=hit?places[hit.i].p:world([x,y]),z=zoneFor(pt);
 if(z<0){show('hover',false);return}
 const el=$('hover');text('hover','Zona '+(z+1)+' · '+money(cfg.rates[z]));show('hover');
 el.style.left=Math.max(4,Math.min(view.cw-157,x+14))+'px';el.style.top=(y>55?y-45:y+17)+'px'
}
canvas.onpointerleave=()=>show('hover',false);
canvas.onpointerdown=e=>{
 if(e.button!==0)return;show('hover',false);hideChoices();canvas.setPointerCapture(e.pointerId);
 const xy=local(e);fingers.set(e.pointerId,xy);moved=fingers.size>1;hold()
};
canvas.onpointermove=e=>{
 if(!fingers.has(e.pointerId)){hover(e);return}
 fingers.set(e.pointerId,local(e));const g=gesture();
 if(!moved&&Math.hypot(g.x-drag.x,g.y-drag.y)<4)return;
 moved=true;canvas.style.cursor='grabbing';
 view.scale=drag.d?clamp(drag.s*g.d/drag.d,fitScale(),1.7):drag.s;
 view.x=drag.x0+(drag.x-view.cw/2)/drag.s-(g.x-view.cw/2)/view.scale;
 view.y=drag.y0+(drag.y-view.ch/2)/drag.s-(g.y-view.ch/2)/view.scale;adjust(true)
};
function endPointer(e){
 if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);if(fingers.size){moved=true;hold();return}
 canvas.style.cursor='crosshair';
 if(e.type==='pointerup'&&!moved){
    const xy=local(e),hit=getHit(...xy);
    if(hit)select(places[hit.i].p,places[hit.i].name,true,false);
    else select(world(xy),'',false,false)
 }
 paint()
}
for(let key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,endPointer);
canvas.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();show('hover',false);zoom(Math.exp(clamp(-e.deltaY*(e.deltaMode?16:1),-180,180)*.0023),local(e))},{passive:false});
$('plus').onclick=()=>zoom(1.5);$('minus').onclick=()=>zoom(1/1.5);$('home').onclick=()=>fly(origin,.12);
$('fit').onclick=()=>{filterZone=null;list();resetView(true)};
canvas.onkeydown=e=>{
 if(e.ctrlKey||e.metaKey)return;
 switch(e.key){
 case 'ArrowLeft':view.x-=70/view.scale;break;case 'ArrowRight':view.x+=70/view.scale;break;
 case 'ArrowUp':view.y-=70/view.scale;break;case 'ArrowDown':view.y+=70/view.scale;break;
 case '+':case '=':zoom(1.5);break;case '-':zoom(1/1.5);break;case '0':resetView(true);break;
 case 'Enter':select([view.x,view.y],'',false,false);break;default:return
 }e.preventDefault();adjust()
};
list();resize();new ResizeObserver(resize).observe($('mapWrap'));
