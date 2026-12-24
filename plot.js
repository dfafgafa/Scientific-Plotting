// Geometry is expressed in typographic points, independently of the preview scale.
const measure=document.createElement('canvas').getContext('2d');
function widthOf(s,size,bold=false){measure.font=(bold?'bold ':'')+size+'px "'+m.face+'", "Microsoft YaHei", sans-serif';return measure.measureText(s).width}
function isWaveNumber(s){return /wave[\s-]*number|波数|cm\s*(?:\^?\s*[-−]\s*1|⁻¹)|1\s*\/\s*cm/i.test(s||'')}
function niceStep(raw){
 const base=10**Math.floor(Math.log10(raw));
 return ([1,1.5,2,2.5,5,10].find(n=>n*base>=raw*(1-1e-10))||10)*base
}
function scale(conf,lo,hi,which,opts={}){
 const log=conf.log,trans=log?Math.log10:x=>x,inv=log?x=>10**x:x=>x;
 if(!Number.isFinite(lo)||!Number.isFinite(hi))throw Error(which+tr(' 轴没有可绘制的值'));
 let a=trans(lo),b=trans(hi);
 if(a===b){let pad=log?.5:Math.abs(a)*.12||1;a-=pad;b+=pad}
 const autoLo=conf.min==='',autoHi=conf.max==='';
 const ir=which==='X'&&!log&&isWaveNumber(conf.title)&&!opts.markers&&hi>lo;
 if(!autoLo)a=trans(conf.min);
 if(!autoHi)b=trans(conf.max);
 const interval=b-a;
 if(interval>0&&!log){
  // A tick is not an axis limit. Round bounds on a finer grid than the tick spacing.
  const q=ir?10**Math.floor(Math.log10(interval/100)):niceStep(interval/(which==='X'?70:25));
  const pad=ir?0:interval*(which==='X'?(opts.markers ? .028 : .009):.04);
  function outer(value,sign){
   const near=Number((Math.round(value/q)*q).toPrecision(14));
   if(ir&&near===value)return value;
   const v=sign>0?Math.ceil((value+pad)/q-1e-10)*q:Math.floor((value-pad)/q+1e-10)*q;
   const bound=Number(v.toPrecision(14));
   return sign>0?Math.max(bound,value):Math.min(bound,value)
  }
  if(autoLo)a=outer(a,-1);
  if(autoHi)b=outer(b,1)
 }else if(log){
  if(autoLo)a=Math.floor(a-interval*.035);
  if(autoHi)b=Math.ceil(b+interval*.035)
 }
 if(!Number.isFinite(b-a)||b<=a)throw Error(which+tr(' 轴范围无效，请检查上下限及对数设置'));
 const slots=ir?Math.min(9,Math.max(3,Math.floor((opts.width||270)/(m.tickSize*3.15)))):which==='Y'?8:6;
 const step=log?Math.max(1,Math.ceil((b-a)/8)):conf.step||niceStep((b-a)/slots);
 if(step<=0||!isFinite(step)||(b-a)/step>60)throw Error(which+tr(' 轴主刻度间距过小'));
 const fraction=v=>conf.reverse?(b-trans(v))/(b-a):(trans(v)-a)/(b-a);
 const invert=f=>inv(a+(conf.reverse?1-f:f)*(b-a));
 const anchor=conf.anchor!==''?conf.anchor:autoLo?0:a;
 const ticks=[],sub=[],start=log?Math.ceil(a):anchor+Math.ceil((a-anchor)/step-1e-10)*step;
 if(!Number.isFinite(start)||(!log&&start>b))throw Error(which+tr(' 轴范围内没有主刻度，请调整刻度基准或间隔。'));
 function tick(u){
  let v=Math.abs(u)<step*1e-10&&!log?0:inv(u);
  if(!Number.isFinite(v)||v===0&&log)return;
  let label=conf.dec!==''?v.toFixed(conf.dec):String(+v.toPrecision(Math.min(15,Math.max(8,3+Math.floor(Math.log10(Math.abs(v)/step||1))))));
  if(conf.dec===''&&v!==0&&(Math.abs(v)>=1e5||Math.abs(v)<1e-3))label=(+v.toPrecision(Math.min(15,Math.max(4,3+Math.floor(Math.log10(Math.abs(v)/step)))))).toExponential().replace('e+','e');
  ticks.push([v,label.replaceAll('-','−')])
 }
 if(!log&&m.minor)for(let j=m.minor;j>0;j--){
  const v=start-step*j/(m.minor+1);if(v>a+step*1e-8&&v<b)sub.push(v)
 }
 for(let i=0;i<=61;i++){
  let u=start+i*step;if(u>b+step*1e-8)break;tick(u);
  if(!log)for(let j=1;j<=m.minor;j++){const v=u+step*j/(m.minor+1);if(v<b-step*1e-8)sub.push(v)}
 }
 if(log&&m.minor)for(let p=Math.floor(a);p<b&&p<309;p++)for(let i=2;i<=9;i++){const u=p+Math.log10(i);if(u>a&&u<b)sub.push(inv(u))}
 if(log&&ticks.length<=1){ticks.length=0;sub.length=0;for(let i=0;i<=4;i++)tick(a+(b-a)*i/4)}
 if(ir&&autoLo&&autoHi&&conf.anchor===''&&conf.step===''){
  // Keep the two measured ends legible even when e.g. 400 lies close to the 500 tick.
  for(const endpoint of [a,b]){
   const separation=Math.max(.44*step,(b-a)*m.tickSize*2.6/(opts.width||270));
   for(let j=ticks.length-1;j>=0;j--)if(Math.abs(ticks[j][0]-endpoint)<separation)ticks.splice(j,1);
   tick(endpoint)
  }
  ticks.sort((p,q)=>p[0]-q[0]);
 }
 return {ticks,sub,fraction,invert,min:inv(a),max:inv(b),step}
}
function symbol(kind,x,y,r,color,open,w){
 const style=' fill="'+(open?'#fff':color)+'" stroke="'+color+'" stroke-width="'+Math.min(w,r*.5)+'"';
 if(kind==='circle')return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+style+'/>';
 const xy=kind==='square'?[[-1,-1],[1,-1],[1,1],[-1,1]]:kind==='diamond'?[[0,-1.32],[1.18,0],[0,1.32],[-1.18,0]]:[[0,-1.25],[1.14,.85],[-1.14,.85]];
 return '<polygon points="'+xy.map(([i,j])=>rnd(x+i*r)+','+rnd(y+j*r)).join(' ')+'"'+style+'/>';
}
function plot(m=figureView()){
 if(m.water.on)return waterfall(m);
 const W=m.w*72/25.4,H=m.h*72/25.4;
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,skipped=0,errors=0,n=0;
 let viewMin=Infinity,viewMax=-Infinity;
 const visible=m.series.map((s,i)=>({...s,i})).filter(s=>s.show);
 if(!visible.length)throw Error(tr('请在左侧至少显示一条数据系列'));
 const valid=(v,c)=>v!==null&&Number.isFinite(v)&&(!c.log||v>0);
 for(const s of visible){
  for(const r of d.r){
   const x=r[m.x],y=r[s.k],err=r[s.err];
   if(!valid(x,m.a)||!valid(y,m.b)){skipped++;continue}
   n++;xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
   let dy=0;
   if(s.err>=0){if(err!==null&&err>=0&&valid(y-err,m.b))dy=err;else errors++}
   ymin=Math.min(ymin,y-dy);ymax=Math.max(ymax,y+dy)
   if((m.a.min===''||x>=m.a.min)&&(m.a.max===''||x<=m.a.max)){
    viewMin=Math.min(viewMin,y-dy);viewMax=Math.max(viewMax,y+dy)
   }
  }
 }
 if(!n)throw Error(tr('未找到有效的数值对。对数轴只显示正数。'));
 const Y=scale(m.b,viewMin===Infinity?ymin:viewMin,viewMin===Infinity?ymax:viewMax,'Y');
 const ts=m.tickSize,fs=m.labelSize,ls=m.legendSize;
 const gap=m.tick==='out'?7:3, yTick=Math.max(...Y.ticks.map(t=>widthOf(t[1],ts,m.boldTick)));
 const L=12+(m.b.title?fs*1.35:0)+yTick+gap;
 const tableMode=m.fit.k!==-1&&m.fit.table&&m.fit.showKey&&visible.length===1&&m.fit.kind!=='line';
 const T=(tableMode?H*.116:9+ts*.55)+(m.title?m.titleSize*1.5:0), B=H-(tableMode?4:10)-gap-ts*1.2-(m.a.title?1.3*fs:0),ph=B-T;
 const colWidth=Math.max(...visible.map(s=>widthOf(s.name,ls)))+ls*3.86, rowsPerCol=clip(Math.floor(((ph-10)/ls-.6)/1.52),1,visible.length),lw=colWidth*Math.ceil(visible.length/rowsPerCol),lh=ls*(rowsPerCol*1.52+.6);
 const outside=m.legend&&m.series.length>=5&&W-L-lw>145;
 const X=scale(m.a,xmin,xmax,'X',{width:W-L-(outside?lw+12:14),markers:visible.some(s=>s.type!=='line')});
 const R=W-Math.max(tableMode?W*.138:12,widthOf(X.ticks.at(m.a.reverse?0:-1)?.[1]||'',ts,m.boldTick)*.57+4,outside?lw+12:0),pw=R-L;
 if(pw<60||ph<50)throw Error(tr('绘图区太小，请扩大画布或减小字号。'));
 const px=v=>rnd(L+clip(X.fraction(v),-100,101)*pw),py=v=>rnd(B-clip(Y.fraction(v),-100,101)*ph);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+m.w+'mm" height="'+m.h+'mm" viewBox="0 0 '+W+' '+H+'" font-family="'+esc(m.face)+', Microsoft YaHei, sans-serif" fill="#17191e" role="img"><title>'+esc(m.title||m.name)+'</title><defs><clipPath id="plotregion"><rect x="'+(L-.3)+'" y="'+(T-.3)+'" width="'+(pw+.6)+'" height="'+(ph+.6)+'"/></clipPath></defs>';
 function line(x1,y1,x2,y2,w,color='#17191e',dash=''){svg+='<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" '+dash+'/>'}
 function textAt(x,y,t,size,bold=false,anchor='middle',angle=0){svg+='<text transform="translate('+rnd(x)+' '+rnd(y)+') rotate('+angle+')" y="'+rnd(.34*size)+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+(bold?700:400)+'">'+esc(t)+'</text>'}
 function start(k,i='',drag=''){svg+='<g data-kind="'+k+'" data-id="'+i+'" '+(drag?'data-drag="'+drag+'"':'')+'>'}
 function end(){svg+='</g>'}
 const dash=s=>s.dash==='solid'?'':'stroke-dasharray="'+(s.dash==='dash'?'6 3':s.dash==='dot'?'1 3':'7 3 1 3')+'"';
 if(!m.transparent)svg+='<rect width="100%" height="100%" fill="white"/>';
 if(m.grid){for(const [v] of X.ticks)line(px(v),T,px(v),B,.55,'#d7dce3');for(const [v] of Y.ticks)line(L,py(v),R,py(v),.55,'#d7dce3')}
 for(const s of visible){
  let path='',bars='',marks='',move=true;
  for(const r of d.r){
   const x=r[m.x],y=r[s.k],err=r[s.err];
   if(!valid(x,m.a)||!valid(y,m.b)){move=true;continue}
   let u=px(x),v=py(y);
   if(s.type!=='dots')path+=(move?'M':'L')+u+' '+v;
   move=false;
   if(u<L-.01||u>R+.01)continue;
   if(s.err>=0&&err!==null&&err>=0&&valid(y-err,m.b)){
    let a=py(y-err),b=py(y+err),c=s.cap/2;
    bars+='M'+u+' '+a+'V'+b+'M'+(u-c)+' '+a+'h'+s.cap+'M'+(u-c)+' '+b+'h'+s.cap
   }
   if((s.type!=='line'||d.r.length===1)&&v>=T-.01&&v<=B+.01)marks+=symbol(s.shape,u,v,s.size/2,s.color,s.open,1)
  }
  start('curve',s.i);svg+='<g clip-path="url(#plotregion)">';
  if(bars)svg+='<path d="'+bars+'" stroke="'+s.color+'" fill="none" stroke-width="'+s.eWidth+'"/>';
  if(path)svg+='<path d="'+path+'" stroke="'+s.color+'" stroke-linejoin="round" stroke-linecap="round" fill="none" stroke-width="'+s.width+'" '+dash(s)+'/>';
  if(path)svg+='<path data-hit="1" d="'+path+'" stroke="transparent" fill="none" stroke-width="7"/>';
  end();svg+=marks;end()
 }
 const aw=m.axisWidth,sgn=m.tick==='in'?1:m.tick==='out'?-1:0;
 start('axis','a');line(L,B,R,B,aw);if(m.frame)line(L,T,R,T,aw);
 function xtick(v,len){let p=px(v);line(p,B,p,B-len*sgn,aw*.88);if(m.mirror&&m.frame)line(p,T,p,T+len*sgn,aw*.88)}
 for(const [v,t] of X.ticks){xtick(v,5);textAt(px(v),B+gap+.65*ts,t,ts,m.boldTick)}
 X.sub.forEach(v=>xtick(v,2.6));end();
 start('axis','b');line(L,T,L,B,aw);if(m.frame)line(R,T,R,B,aw);
 function ytick(v,len){let p=py(v);line(L,p,L+len*sgn,p,aw*.88);if(m.mirror&&m.frame)line(R,p,R-len*sgn,p,aw*.88)}
 for(const [v,t] of Y.ticks){ytick(v,5);textAt(L-gap,py(v),t,ts,m.boldTick,'end')}
 Y.sub.forEach(v=>ytick(v,2.6));end();
 start('label','a','a');textAt((L+R)/2+m.a.dx,H-6-fs*.58+m.a.dy,m.a.title,fs,m.bold);end();
 start('label','b','b');textAt(6+fs*.58+m.b.dx,(T+B)/2+m.b.dy,m.b.title,fs,m.bold,'middle',-90);end();
 start('label','title','title');textAt((L+R)/2+m.titleX,m.titleSize*.8+5+m.titleY,m.title,m.titleSize,true);end();
 const lx=m.lx===null?(outside?R+5:R-lw-6):m.lx*W,ly=m.ly===null?(outside?T+(ph-lh)/2:T+6):m.ly*H;
 if(m.legend){
  start('legend','','legend');svg+='<rect x="'+lx+'" y="'+ly+'" width="'+lw+'" height="'+lh+'" fill="'+(m.legendBox?'white':'transparent')+'" stroke="'+(m.legendBox?'#444':'none')+'" stroke-width=".6"/>';
  visible.forEach((s,i)=>{
   const y=ly+ls*((i%rowsPerCol)*1.52+1.06),left=lx+Math.floor(i/rowsPerCol)*colWidth;
   if(s.type!=='dots')line(left+.48*ls,y,left+2.73*ls,y,s.width,s.color,dash(s));
   if(s.type!=='line')svg+=symbol(s.shape,left+1.6*ls,y,s.size/2,s.color,s.open,1);
   textAt(left+3.2*ls,y,s.name,ls,false,'start')
  });end()
 }
 m.notes.forEach((t,i)=>{start('note',i,'note');svg+='<g fill="'+t.color+'">';textAt(t.x*W,t.y*H,t.text,t.size,t.bold,'middle',t.angle);end();end()});
 geometry={W,H,X,Y,L,R,T,B,pw,ph,lx,ly,lw,lh,n};
 let warnings=[];
 if(m.fit.k!==-1){
  const overlay=fitOverlay(X,Y,px,py,L,T,R,B,W,H,lx,ly,lw,lh,m);
  svg+=overlay.svg;
  if(overlay.warn)warnings.push(overlay.warn)
 }
 if(skipped)warnings.push(skipped+tr(' 个点因缺失、非数值或对数限制跳过，已断线'));
 if(errors)warnings.push(errors+tr(' 条误差棒无效'));
 if(m.legend&&(lx<0||ly<0||lx+lw>W+1||ly+lh>H+1))warnings.push(tr('图例超出画布'));
 if((X.ticks.length-1)*Math.max(...X.ticks.map(t=>widthOf(t[1],ts,m.boldTick)+3))>pw || (Y.ticks.length-1)*ts*1.2>ph)warnings.push(tr('刻度过密，请调整间隔'));
 if(widthOf(m.b.title,fs,m.bold)>H-6||widthOf(m.a.title,fs,m.bold)>W-10)warnings.push(tr('轴标题较长，请缩小字号'));
 $('alert').textContent=warnings.join(' · ');$('alert').hidden=!warnings.length;
 return svg+'</svg>'
}
function resize(){
 if(!geometry)return;
 const stage=$('stage'),pad=parseFloat(getComputedStyle(stage).paddingLeft)*2;
 const w=Math.min(stage.clientWidth-pad-4,(stage.clientHeight-pad-4)*m.w/m.h);
 $('sheet').style.width=Math.max(120,w*zoom)+'px';
 $('fit').textContent=zoom===1?tr('适应'):Math.round(zoom*100)+'%';
}
function render(){
 $('threeD').textContent=m.water.on?(tab==='water'?tr('返回二维'):tr('3D · 视角')):tr('3D 瀑布图');
 $('threeD').classList.toggle('chosen',m.water.on);
 $('runfit').classList.toggle('chosen',tab==='fit');
 $('journalLabel').textContent=specs[m.journal]?specs[m.journal].short+' · '+m.w+' mm':'';
 try{
  const view=figureView();
  updateLabelButton(view);
  const preview=plot(view);
  showAxisLimits();
  $('sheet').innerHTML=preview;
  svgText=preview.replace(/<path data-hit="1"[^>]*\/>/g,'').replace(/ data-(kind|drag|id)="[^"]*"/g,'');
  $('size').textContent=m.w+' × '+m.h+' mm  ·  '+geometry.n+tr(' 点');
  resize()
 }catch(e){geometry=null;svgText='';$('sheet').replaceChildren();$('alert').hidden=false;$('alert').textContent=e.message;$('size').textContent=tr('请调整参数')}
 $('export').disabled=!svgText
}
new ResizeObserver(resize).observe($('stage'));
