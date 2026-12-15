const ref=[12.1481185,-86.3515426], mx=108860,my=110630, toXY=(lat,lon)=>[(lon-ref[1])*mx,(ref[0]-lat)*my],toLL=([x,y])=>[ref[0]-y/my,ref[1]+x/mx];
const [wlon,slat,elon,nlat]=D.bounds,[L,T]=toXY(nlat,wlon),[R,B]=toXY(slat,elon);
const W=R-L,H=B-T, blocks=24,tau=Math.PI*2;
// La referencia de proyección es fija. La salida y las tarifas se leen del archivo de configuración.
const baseCfg=()=>{
 const {origin,label,rates,distance,edges}=SETTINGS;
 return {origin:origin.slice(),label,rates:rates.slice(),distance:distance.slice(),
  edges:edges?edges.map(row=>row.slice()):distance.map(d=>Array(blocks).fill(d*1000))};
};
const fmt=new Intl.NumberFormat('es-NI',{maximumFractionDigits:2}),money=n=>'C$ '+fmt.format(n), colors=['#007969','#205DC7','#7846C5','#C05B0B','#C32F56'],pale=['#D0F0E4','#DCEBFF','#EAE0FC','#FFE7CB','#FDDCE4'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
function onMap([x,y]){return x>=L&&x<=R&&y>=T&&y<=B}
function inside(p,v){
 let yes=false,x=p[0],y=p[1];
 for(let i=0,j=v.length-2;i<v.length;j=i,i+=2){
 const a=v[j],b=v[j+1],u=v[i],w=v[i+1];
 if(x>=Math.min(a,u)-1e-6&&x<=Math.max(a,u)+1e-6&&y>=Math.min(b,w)-1e-6&&y<=Math.max(b,w)+1e-6&&Math.abs((x-a)*(w-b)-(y-b)*(u-a))<=.0001)return true;
 if((b>y)!=(w>y)&&x<(u-a)*(y-b)/(w-b)+a)yes=!yes;
 }return yes;
}
const lakes=D.lines.water.map(a=>{let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(let i=0;i<a.length;i+=2){left=Math.min(left,a[i]);top=Math.min(top,a[i+1]);right=Math.max(right,a[i]);bottom=Math.max(bottom,a[i+1])}return {a,left,right,top,bottom}});
function overWater(p){return lakes.some(({a,left,right,top,bottom})=>p[0]>=left&&p[0]<=right&&p[1]>=top&&p[1]<=bottom&&inside(p,a))}
function validate(c){
 if(!c||!Array.isArray(c.origin)||c.origin.length!==2||!c.origin.every(Number.isFinite)||!onMap(toXY(...c.origin))||overWater(toXY(...c.origin))||typeof c.label!=='string'||c.label.length>110)return false;
 if(![c.edges,c.distance,c.rates].every(a=>Array.isArray(a)&&a.length===5))return false;
 return c.rates.every(n=>Number.isFinite(n)&&n>=0&&n<=1e6)&&c.distance.every((n,i)=>Number.isFinite(n)&&n>=.2&&n<=60&&(!i||n-c.distance[i-1]>.09999))&&c.edges.every((a,i)=>Array.isArray(a)&&a.length===blocks&&a.every((n,k)=>Number.isFinite(n)&&n>=200&&n<=60000&&(!i||n-c.edges[i-1][k]>=99.999)));
}
const dir=k=>[Math.cos(tau*k/blocks),Math.sin(tau*k/blocks)];
function ring(cent,radii){
 const pts=[];
 for(let i=0;i<blocks;i++)for(let j=0;j<15;j++){
    const t=j/15,r=radii[i]+(radii[(i+1)%blocks]-radii[i])*t,[vx,vy]=dir(i+t);
    pts.push(cent[0]+r*vx,cent[1]+r*vy);
 }return pts;
}
let cfg=baseCfg(),origin,areas;
function recompute(){origin=toXY(...cfg.origin);areas=cfg.edges.map(rr=>ring(origin,rr))}
recompute();
function zoneFor(p){return !onMap(p)?-1:overWater(p)?-2:areas.findIndex(r=>inside(p,r))}
function borderDistance(p){
 let min=Math.min(p[0]-L,R-p[0],p[1]-T,B-p[1]);
 for(const ring of areas){
 for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
 const x=ring[j],y=ring[j+1],a=ring[i]-x,b=ring[i+1]-y,t=clamp(((p[0]-x)*a+(p[1]-y)*b)/(a*a+b*b),0,1);
 min=Math.min(min,Math.hypot(p[0]-x-t*a,p[1]-y-t*b));
 }}return min
}
function moveEdge(z,k,radius){
 const lo=z===0?200:cfg.edges[z-1][k]+100,hi=z===4?60000:cfg.edges[z+1][k]-100;
 cfg.edges[z][k]=clamp(Math.round(radius/10)*10,lo,hi);
 areas[z]=ring(origin,cfg.edges[z]);
}
function irregular(i){return cfg.edges[i].some(r=>Math.abs(r-cfg.distance[i]*1000)>.01)}
function limit(i){return irregular(i)?'Personalizada':'Hasta '+fmt.format(cfg.distance[i])+' km'}
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const places=D.places.map(([name,lat,lon],i)=>({i,name,lat,lon,p:toXY(lat,lon),key:clean(name)}));
const clipNames={'Aeropuerto Augusto C. Sandino':'Aeropuerto','Mercado de Mayoreo':'Mercado Mayoreo','Mercado Roberto Huembes':'Mercado Huembes','Colonia Centroamérica':'Centroamérica','Linda Vista Norte':'Linda Vista','Comarca Los Ladinos':'Los Ladinos','San José de La Cañada':'San José de la Cañada','Los Robles (Tipitapa)':'Los Robles','Hospital Vivian Pellas':'Hospital Vivian Pellas','Altos de Santo Domingo':'Altos de Sto. Domingo'};
