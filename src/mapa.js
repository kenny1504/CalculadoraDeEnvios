const layerPaths={};
for(const [k,lines] of Object.entries(D.lines)){
 const path=new Path2D();
 for(const ring of lines){
 path.moveTo(ring[0],ring[1]);for(let i=2;i<ring.length;i+=2)path.lineTo(ring[i],ring[i+1]);
 if(['water','park','airport'].includes(k))path.closePath();
 }layerPaths[k]=path;
}
let choice=null,mode='view',editBand=0,filterZone=null;
let view={x:(R+L)/2,y:(B+T)/2,scale:1,cw:1000,ch:650},knobs=[],hits=[];
const screen=(p,v=view)=>[(p[0]-v.x)*v.scale+v.cw/2,(p[1]-v.y)*v.scale+v.ch/2];
const world=([x,y],v=view)=>[(x-v.cw/2)/v.scale+v.x,(y-v.ch/2)/v.scale+v.y];
function circ(c,x,y,r,bg,stroke,width=1){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=bg;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function box(c,x,y,w,h,r,bg){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=bg;c.fill()}
const family='Inter, Arial, sans-serif';
function word(c,text,x,y,sz,color,weight=500,align='center',halo=0){
 c.font=weight+' '+sz+'px '+family;c.textAlign=align;c.textBaseline='middle';
 if(halo){c.lineWidth=halo;c.strokeStyle='rgba(255,255,255,.95)';c.strokeText(text,x,y)}
 c.fillStyle=color;c.fillText(text,x,y);
}
function pointPath(r){
 const p=new Path2D();p.moveTo(r[0],r[1]);for(let i=2;i<r.length;i+=2)p.lineTo(r[i],r[i+1]);p.closePath();return p
}
function draw(c,v,printing=false,fast=false){
 const {cw:w,ch:h,scale:s}=v;
 const poly=areas.map(pointPath),place=(p)=>screen(p,v);
 if(!printing){knobs=[];hits=[]}
 c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.lineJoin='round';c.lineCap='round';
 c.fillStyle='#eef1f3';c.fillRect(0,0,w,h);
 c.save();c.translate(w/2-v.x*s,h/2-v.y*s);c.scale(s,s);
 function clip(){c.beginPath();c.rect(L,T,W,H);c.clip()}
 c.save();clip();
 for(let i=4;i>=0;i--){c.fillStyle=(printing||filterZone===null||i===filterZone)?pale[i]:'#e9edf2';c.fill(poly[i])}
 c.restore();
 c.fillStyle='#649f7d32';c.fill(layerPaths.park);
 c.fillStyle='#a298a54c';c.fill(layerPaths.airport);
 const stroke=(name,color,weight)=>{c.strokeStyle=color;c.lineWidth=weight/s;c.stroke(layerPaths[name])};
 const z=clamp(Math.sqrt(s/.039),.68,3.3);
 if(!fast||s>.052)stroke('minor',s>.080?'#ffffffd9':'#ffffffa3',clamp(.72*z,.42,2.15));
 stroke('mid','#ffffffda',1.24*z);
 for(const [k,k1,k2] of [['secondary',1.95,1.2],['primary',2.8,1.9],['trunk',3.7,2.45]]){
 stroke(k,'#5d698d71',k1*z);stroke(k,'#fffefa',k2*z);
 }
 stroke('runway','#8c8892',3*z);stroke('runway','#ffffff',1.1*z);
 c.save();clip();
 for(let i=0;i<5;i++){
 c.lineWidth=(i===editBand&&mode==='edit'&&!printing?5:3.3)/s;c.strokeStyle='#ffffffcc';c.stroke(poly[i]);
 c.strokeStyle=colors[i];c.lineWidth=(i===editBand&&mode==='edit'&&!printing?3.1:1.75)/s;
 c.stroke(poly[i]);
 }
 c.restore();
 c.fillStyle='#a6dced';c.fill(layerPaths.water);stroke('water','#7fc5da',.86);
 c.restore();
 const reserve=[],over=(x,y,a,b)=>reserve.some(r=>x<r[2]&&a>r[0]&&y<r[3]&&b>r[1]);
 const keep=(x,y,ww,hh)=>reserve.push([x-ww/2,y-hh/2,x+ww/2,y+hh/2]);
 const within=(x,y,e=3)=>x>e&&x<w-e&&y>e&&y<h-e;
 if(!printing){keep(w-37,89,68,180);keep(100,h-14,200,29);keep(w-62,h-16,125,38)}
 let [ox,oy]=place(origin);
 const homeVisible=within(ox,oy,0)&&!printing;
 if(homeVisible){keep(ox,oy-11,34,55);if(ox>35&&ox<w-35)keep(ox,oy+20,58,24)}
 if(choice&&!printing){const [x,y]=place(choice.p);keep(x,y-17,37,50)}
 if(!printing&&mode==='edit'){
 for(let k=0;k<blocks;k++){
    const u=dir(k),d=cfg.edges[editBand][k],p=[origin[0]+u[0]*d,origin[1]+u[1]*d],[x,y]=place(p);
    if(onMap(p)&&within(x,y,4)){knobs.push({k,x,y});keep(x,y,23,23)}
 }}
 const setText=(text,x,y,sz,ang=0,color='#41677d',weight=500,outline=3)=>{
    c.font=weight+' '+sz+'px '+family;
    let wid=c.measureText(text).width,ww=Math.abs(wid*Math.cos(ang))+sz*Math.abs(Math.sin(ang))+7,hh=sz*Math.abs(Math.cos(ang))+wid*Math.abs(Math.sin(ang))+6;
    if(x<ww/2||x>w-ww/2||y<hh/2||y>h-hh/2||over(x-ww/2,y-hh/2,x+ww/2,y+hh/2))return;
    keep(x,y,ww,hh);c.save();c.translate(x,y);c.rotate(ang);word(c,text,0,0,sz,color,weight,'center',outline);c.restore()
 };
 let [lx,ly]=place(toXY(12.19,-86.246));
 if(ly<14)ly=33;if(lx<90||lx>w-90)lx=w/2;
 if(overWater(world([lx,ly],v)))setText('Lago Xolotlán',lx,ly,printing?22:16,0,'#217394','italic',0);
 const zoom=s/(w/W);
 const badges=[];
 if((printing||mode==='view'&&!choice&&!fast)&&w>680&&zoom<1.7){
   const targets=[[-.06,.54],[.225,.8],[.41,.86],[.61,.82],[.836,.57]];
   const bw=printing?125:93,bh=printing?36:28;
   for(let i=0;i<5;i++){
     if(!printing&&filterZone!==null&&filterZone!==i)continue;
     const [tx,ty]=targets[i];let best;
     for(let yy=bh;yy<h-bh-13;yy+=bh*.58)for(let xx=bw/2+16;xx<w-bw/2-8;xx+=bw*.38){
       const xp=xx-bw/2,yp=yy-bh/2;
       if(over(xp-3,yp-3,xp+bw+3,yp+bh+3))continue;
       const cost=Math.hypot(xx/w-tx,yy/h-ty);
       if(best&&cost>=best.cost)continue;
       if(![[0,0],[-.52,-.6],[.52,-.6],[.52,.6],[-.52,.6]].every(([u,q])=>zoneFor(world([xx+u*bw,yy+q*bh],v))===i))continue;
       if(places.slice(0,44).some(pl=>{const [a,b]=place(pl.p);return Math.abs(a-xx)<bw/2+14&&Math.abs(b-yy)<bh/2+10}))continue;
       best={cost,xx,yy};
     }
     if(best){const {xx,yy}=best;keep(xx,yy,bw+12,bh+11);badges.push([xx,yy,i,bw,bh])}
   }
 }
 const limitNames=printing?250:fast?55:s>.17?places.length:s>.085?680:s>.048?290:155;
 const shown=new Set();
 function drawLabel({i,name,p,lat,lon}){
    if(!printing&&choice&&distance(p,choice.p)<10)return;
    const [x,y]=place(p);
    if(!within(x,y,6)||over(x-4,y-4,x+4,y+4)||shown.has(name))return;
    const short=zoom<2.4||printing?clipNames[name]||name:name;
    if(short.length>31&&s<.095)return;
    const major=i<26,middle=i<87;
    const fs=printing?(major?20:middle?17.2:15.5):(major?clamp(w/78,12,15.5):middle?clamp(w/88,11.5,13.4):11.8);
    const weight=major?700:middle?600:500;
    const rr=major?3.7:2.65;
    c.font=weight+' '+fs+'px '+family;
    const options=[[short]];
    if(short.length>11&&short.includes(' ')){
       const a=short.split(' ');let best=1;
       for(let k=2;k<a.length;k++)if(Math.abs(a.slice(0,k).join(' ').length-short.length/2)<Math.abs(a.slice(0,best).join(' ').length-short.length/2))best=k;
       options.push([a.slice(0,best).join(' '),a.slice(best).join(' ')])
    }
    let best=null;
    for(const o of options){
      const ww=Math.max(...o.map(t=>c.measureText(t).width))+5,hh=fs*1.07*o.length+4;
      let dx=ww/2+rr+2,dy=hh/2+rr+1,rank=0;
      for(const [mx,my] of [[dx,0],[-dx,0],[0,-dy],[0,dy],[dx,-dy*.83],[-dx,-dy*.83],[dx,dy*.83],[-dx,dy*.83]]){
         rank++;
         const cx=x+mx,cy=y+my;
         if(cx-ww/2<3||cx+ww/2>w-3||cy-hh/2<3||cy+hh/2>h-3||over(cx-ww/2,cy-hh/2,cx+ww/2,cy+hh/2))continue;
         const score=rank*.45+ww/fs*.17+(o.length-1)*1.05+(major&&places.slice(i+1,27).some(nt=>{const [u,t]=place(nt.p);return Math.abs(cx-u)<ww/2+6&&Math.abs(cy-t)<hh/2+6})?7:0);
         if(!best||best.score>score)best={cx,cy,ww,hh,o,score};
      }
    }
    if(!best)return;
    const {cx,cy,ww,hh,o}=best;
    const z=zoneFor(p);
    if(z<0||(!printing&&filterZone!==null&&z!==filterZone))return;
    const unit=short.startsWith('Mercado')||short.startsWith('Aeropuerto')||short.startsWith('Hospital')||short==='Metrocentro';
    if(unit){c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle='#273a55';c.fillRect(-rr,-rr,rr*2,rr*2);c.restore()}
    else circ(c,x,y,rr,colors[z],'white',1.25);
    for(let j=0;j<o.length;j++)word(c,o[j],cx,cy+(j-(o.length-1)/2)*fs*1.07,fs,major?'#162b40':'#293d50',weight,'center',printing?4.4:3.2);
    keep(cx,cy,ww+3,hh+2);keep(x,y,rr*2+5,rr*2+5);shown.add(name);
    if(!printing)hits.push({i,x:cx,y:cy,w:ww,h:hh,px:x,py:y});
 }
 for(let i=0;i<Math.min(limitNames,places.length);i++)drawLabel(places[i]);
 if(!fast){
 const named=new Map();
 for(let [name,x,y,angle,len] of D.street){
    const [a,b]=place([x,y]);if(!within(a,b)||len*s<78|| (named.get(name)||[]).some(p=>distance([a,b],p)<390))continue;
    const size=printing?15:s>.09?11.7:10.8;
    const old=reserve.length;
    setText(name.replace('Carretera Managua - Masaya','Carretera a Masaya').replace('Carretera Panamericana Sur','Carretera Sur'),a,b,size,angle*Math.PI/180,'#50677a','italic',3);
    if(reserve.length>old)named.set(name,[...named.get(name)||[],[a,b]])
 }
 }
 for(const [x,y,i,bw,bh] of badges){
    box(c,x-bw/2-1.5,y-bh/2-1.5,bw+3,bh+3,9,'#ffffffed');box(c,x-bw/2,y-bh/2,bw,bh,8,colors[i]);
    let t='Z'+(i+1)+' · '+money(cfg.rates[i]),sz=printing?17.7:13;
    c.font='700 '+sz+'px '+family;sz=Math.min(sz,(bw-10)/c.measureText(t).width*sz);
    word(c,t,x,y+.4,sz,'#fff',700)
 }
 if(homeVisible&&!printing){
    circ(c,ox,oy,19,'#13294320');circ(c,ox,oy,13,'#102c45','#fff',2.5);
    c.save();c.translate(ox,oy);c.fillStyle='white';c.beginPath();c.moveTo(-7,0);c.lineTo(0,-6.7);c.lineTo(7,0);c.lineTo(5,0);c.lineTo(5,5.7);c.lineTo(1.7,5.7);c.lineTo(1.7,1.7);c.lineTo(-1.7,1.7);c.lineTo(-1.7,5.7);c.lineTo(-5,5.7);c.lineTo(-5,0);c.fill();c.restore();
    if(ox>30&&ox<w-30&&oy<h-40){box(c,ox-29,oy+16,58,21,6,'#102c45');word(c,'Salida',ox,oy+27,13,'white',700)}
 }
 if(choice&&!printing){
    const [x,y]=place(choice.p),zi=zoneFor(choice.p);
    c.save();c.translate(x,y);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-5,-8,-15,-14,-15,-24);c.arc(0,-24,15,Math.PI,2*Math.PI);c.bezierCurveTo(15,-14,5,-8,0,0);c.fillStyle=colors[zi]||'#314255';c.fill();c.lineWidth=2.6;c.strokeStyle='white';c.stroke();circ(c,0,-24,5.1,'#fff');c.restore()
 }
 if(!printing&&mode==='edit')for(const {x,y} of knobs){circ(c,x,y,8,'white',colors[editBand],3);circ(c,x,y,3,colors[editBand])}
 const m=[10000,5000,2000,1000,500,200,100,50,20,10].find(q=>q*s<=98)||10;
 const ax=18,ay=h-17;c.fillStyle='#223749';c.fillRect(ax,ay,m*s,2.5);c.fillRect(ax,ay-4,2,5);c.fillRect(ax+m*s-2,ay-4,2,5);
 word(c,m>=1000?m/1000+' km':m+' m',ax,ay-11,printing?16:11.5,'#1f344e',600,'left',3);
 c.restore();
}
function poster(canvas){
 canvas.width=3860;canvas.height=2680;
 const c=canvas.getContext('2d');c.scale(2,2);
 c.fillStyle='#fff';c.fillRect(0,0,1930,1340);
 word(c,'Managua',36,52,43,'#142d43',700,'left');
 word(c,'Tarifas de envío',1894,51,30,'#21394e',600,'right');
 for(let i=0;i<5;i++){
 const x=36+i*1858/5,bw=1858/5;
 c.fillStyle=colors[i];c.fillRect(Math.floor(x),98,Math.ceil(bw)+1,80);
 word(c,'Zona '+(i+1),x+19,125,23,'white',700,'left');
 word(c,limit(i),x+19,152,17,'white',500,'left');
 word(c,money(cfg.rates[i]),x+bw-19,139,Math.min(32,275/money(cfg.rates[i]).length),'white',700,'right')
 }
 c.save();c.translate(36,178);
 const v={cw:1858,ch:1061,x:(L+R)/2,y:(T+B)/2,scale:Math.min(1858/W,1061/H)};
 draw(c,v,true);c.restore();
 word(c,'El precio corresponde al punto de entrega. Si cae en el límite, se aplica la zona más cercana a la salida.',36,1273,19,'#16304b',600,'left');
 word(c,'Zonas de reparto en Managua y alrededores   ·   Distancias en línea recta',36,1308,16,'#415970',500,'left');
 word(c,'© OpenStreetMap   ·   openstreetmap.org/copyright   ·   Referencias de SINAPRED',1894,1308,16,'#415970',500,'right')
}
