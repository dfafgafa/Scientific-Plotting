function waterDefaults(){return {on:false,depth:27,rise:51,opacity:94,fill:true,walls:true,guide:true,scale:true,reverse:false,order:'peak',palette:'rainbow'}}
function waterfallPanel(){
 return '<h2>'+tr('三维瀑布图')+'</h2>'+field('water.order',tr('前排 → 后排'),[['peak',tr('峰值从低到高')],['data',tr('按数据系列排列')]])+check('water.reverse',tr('反转样品顺序'))+hr+
 '<h2>'+tr('视角与层距')+'</h2>'+pair(num('water.depth',tr('水平纵深 (%)'),4,48,1),num('water.rise',tr('层间展开 (%)'),20,75,1))+
 '<p>'+tr('拖动画布空白处改变视角，或输入精确比例。')+'</p>'+hr+
 field('water.palette',tr('着色方案'),[['rainbow',tr('彩虹 · 经典')],['series',tr('使用曲线自定义颜色')]])+pair(check('water.fill',tr('峰下填色')),num('water.opacity',tr('不透明度 (%)'),0,100,1))+
 check('water.walls',tr('蓝色侧墙与浅黄背墙'))+check('water.guide',tr('显示网格'))+check('water.scale',tr('显示强度刻度'))+check('legend',tr('显示样品标签'))+
 hr+'<p>'+tr('曲线使用相同强度标尺，未按峰值归一化。标签是系列名称。可在左栏隐藏曲线或修改名称。拟合和误差棒只在二维图显示。')+'</p><br><button class="flat" data-do="waterReset">'+tr('恢复三维默认视角')+'</button><br><br><button class="flat" data-do="flat">'+tr('返回二维曲线')+'</button>'
}
function toggleWater(on){
 if(on&&!m.water.on&&m.series.filter(s=>s.show).length<2)say(tr('当前只有一条可见曲线，建议选择两条以上。'));
 if(on!==m.water.on){remember();m.water.on=on}
 tab=on?'water':'curve';refresh();$('right').scrollTop=0
}
function waterfall(m=figureView()){
 const w=m.water,W=m.w*72/25.4,H=m.h*72/25.4,ts=m.tickSize,fs=m.labelSize;
 const valid=(v,c)=>Number.isFinite(v)&&(!c.log||v>0);
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,n=0,skipped=0;
 const curves=m.series.map((s,i)=>({...s,i,peak:-Infinity})).filter(s=>s.show);
 if(!curves.length)throw Error(tr('请先显示至少一条曲线。'));
 for(let s of curves)for(let r of d.r){
  const x=r[m.x],y=r[s.k];if(!valid(x,m.a)||!valid(y,m.b)){skipped++;continue}
  xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
  if(m.a.min!==''&&x<m.a.min||m.a.max!==''&&x>m.a.max)continue;
  ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);s.peak=Math.max(s.peak,y);n++
 }
 if(!n)throw Error(tr('当前范围内没有可绘制的点。'));
 if(w.order==='peak')curves.sort((a,b)=>a.peak-b.peak);
 if(w.reverse)curves.reverse();
 const N=curves.length,xa={...m.a},ya={...m.b};
 if(!xa.log&&xmin<xmax){if(xa.min==='')xa.min=xmin;if(xa.max==='')xa.max=xmax;if(xa.anchor==='')xa.anchor=0}
 if(!ya.log&&!ya.reverse){
  if(ya.min==='')ya.min=Math.min(0,ymin);if(ya.max==='')ya.max=ymax+Math.max(1e-90,ymax-ya.min)*.075;
  if(ya.anchor==='')ya.anchor=0
 }
 const X=scale(xa,xmin,xmax,'X'),Y=scale(ya,ymin,ymax,'Y');
 const T=(m.title?m.titleSize*1.55:0)+ts+3,B=H-ts*1.6-fs*1.7-6;
 const rise=(B-T)*w.rise/100,ph=B-T-rise,step=rise/Math.max(N-1,1);
 const ls=Math.min(m.legendSize,step*.85),nameW=Math.max(m.legend?Math.max(...curves.map(s=>widthOf(s.name,ls)))+13:6,w.scale?Math.max(...Y.ticks.map(t=>widthOf(t[1],ts*.86)))+10:6);
 const L=Math.max(12,ts*1.7),end=W-nameW-fs*1.6-6,deep=(end-L)*w.depth/100,pw=end-deep-L,R=L+pw;
 if(ph<24||pw<55||ls<2.4)throw Error(tr('三维画布太小，请增大图幅或减少系列。'));
 const col=['#ce198d','#e83829','#f4771c','#e7a10b','#508924','#32ae40','#96c400','#edc719','#2437c5','#dd1820'];
 const pair=(x,y)=>rnd(x)+','+rnd(y);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+m.w+'mm" height="'+m.h+'mm" viewBox="0 0 '+W+' '+H+'" font-family="'+esc(m.face)+', Microsoft YaHei, sans-serif" fill="#17191e" role="img"><title>'+esc(m.title||m.name)+'</title>';
 if(!m.transparent)svg+='<rect width="100%" height="100%" fill="white"/>';
 function line(x,y,a,b,weight=m.axisWidth*.75,color='#222b36'){
  svg+='<path d="M'+pair(x,y)+'L'+pair(a,b)+'" stroke="'+color+'" fill="none" stroke-width="'+weight+'"/>'
 }
 function txt(x,y,s,size,anchor='middle',angle=0,bold=false){
  svg+='<text transform="translate('+rnd(x)+' '+rnd(y)+') rotate('+angle+')" y="'+rnd(.33*size)+'" text-anchor="'+anchor+'" font-weight="'+(bold?700:400)+'" font-size="'+size+'">'+esc(s)+'</text>'
 }
 function wall(points,fill){svg+='<polygon points="'+points.map(([x,y])=>pair(x,y)).join(' ')+'" fill="'+fill+'" stroke="#263341" stroke-width="'+m.axisWidth*.74+'"/>'}
 wall([[L,B],[L+deep,B-rise],[end,B-rise],[R,B]],m.transparent?'none':'#fff');
 wall([[L,B],[L,B-ph],[L+deep,T],[L+deep,B-rise]],w.walls?'#58bff2':'none');
 wall([[L+deep,T],[end,T],[end,B-rise],[L+deep,B-rise]],w.walls?'#fff6c8':'none');
 const xt=X.ticks.filter((_,i,v)=>i%Math.max(1,Math.ceil(v.length*ts*3.15/pw))===0);
 const yt=Y.ticks.filter((_,i,v)=>i%Math.max(1,Math.ceil(v.length*ts*1.46/ph))===0).map(([v,t])=>[v,t.replace(/e([−\d]+)/,(_,exp)=>'×10'+exp.replace(/[−\d]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹⁻'['0123456789−'.indexOf(c)]))]);
 const light=(x,y,a,b)=>line(x,y,a,b,.38,'#94a3ae');
 if(w.guide){
  for(const [v] of xt){let x=L+X.fraction(v)*pw;light(x,B,x+deep,B-rise);light(x+deep,B-rise,x+deep,T)}
  for(const [v] of yt){let y=B-Y.fraction(v)*ph;light(L,y,L+deep,y-rise);light(L+deep,y-rise,end,y-rise)}
 }
 const labelZ=Math.min(ts*.86,ph/Math.max(1,yt.length)*.8);
 if(w.scale)for(const [v,s] of yt){
  const y=B-rise-Y.fraction(v)*ph;
  if(m.legend&&y>B-rise-ls*1.3)continue;
  line(end-3,y,end,y);txt(end+4,y,s,labelZ,'start')
 }
 const zero=m.b.log?0:clip(Y.fraction(0),0,1);
 for(let j=N-1;j>=0;j--){
  const s=curves[j],f=N===1?0:j/(N-1),u=L+deep*f,v=B-rise*f;
  const color=w.palette==='series'?s.color:col[Math.round(f*(col.length-1))];
  if(w.guide){light(u,v,u,v-ph);light(u,v,u+pw,v)}
  let lineD='',fillD='',run='',x0=0,x1=0;
  function finish(){
   if(!run)return;
   lineD+=run;fillD+=run+'L'+pair(x1,v-zero*ph)+'L'+pair(x0,v-zero*ph)+'Z';run=''
  }
  for(const r of d.r){
   const x=r[m.x],y=r[s.k];
   if(!valid(x,m.a)||!valid(y,m.b)){finish();continue}
   const frac=X.fraction(x);
   if(frac< -1e-9||frac>1+1e-9){finish();continue}
   x1=u+frac*pw;
   if(!run)x0=x1;
   run+=(run?'L':'M')+pair(x1,v-clip(Y.fraction(y),-100,101)*ph)
  }
  finish();
  svg+='<defs><clipPath id="layer'+j+'"><rect x="'+(u-.4)+'" y="'+(v-ph-.5)+'" width="'+(pw+.8)+'" height="'+(ph+1)+'"/></clipPath></defs>';
  svg+='<g data-kind="curve" data-id="'+s.i+'"><g clip-path="url(#layer'+j+')">';
  if(w.fill)svg+='<path d="'+fillD+'" fill="'+color+'" opacity="'+(w.opacity/100)+'"/>';
  svg+='<path d="'+lineD+'" stroke="'+color+'" stroke-width="'+s.width+'" stroke-linejoin="round" fill="none"/>';
  svg+='</g>';
  if(m.legend){line(u+pw,v,u+pw+3,v,.6);txt(u+pw+6,v,s.name,ls,'start')}
  svg+='</g>'
 }
 svg+='<g data-kind="axis" data-id="a">';
 for(const [v,s] of xt){
  const x=L+X.fraction(v)*pw;line(x,B,x,B+3);txt(x,B+ts*.96,s,ts,'middle',0,m.boldTick)
 }
 svg+='</g><g data-kind="label" data-id="a" data-drag="a">';
 txt(L+pw/2+m.a.dx,H-fs*.85+m.a.dy,m.a.title,fs,'middle',0,m.bold);
 svg+='</g><g data-kind="label" data-id="b" data-drag="b">';
 txt(W-fs*.93+m.b.dx,(T+B)/2+m.b.dy,m.b.title,Math.min(fs,fs*(B-T)/Math.max(1,widthOf(m.b.title,fs,m.bold))),'middle',-90,m.bold);
 svg+='</g><g data-kind="label" data-id="title" data-drag="title">';
 txt(W/2+m.titleX,m.titleSize*.9+m.titleY,m.title,m.titleSize,'middle',0,true);svg+='</g>';
 m.notes.forEach((t,i)=>{svg+='<g data-kind="note" data-id="'+i+'" data-drag="note" fill="'+t.color+'">';txt(t.x*W,t.y*H,t.text,t.size,'middle',t.angle,t.bold);svg+='</g>'});
 geometry={W,H,n,X,Y,L,R,T,B,pw,ph,water:true};
 const alerts=[];if(ls<5&&m.legend)alerts.push(tr('层间标签较小，请增加画布高度或层间展开'));
 if(skipped)alerts.push(tr('无效值已断线'));
 $('alert').textContent=alerts.join(' · ');$('alert').hidden=!alerts.length;
 return svg+'</svg>'
}
