function fitDefaults(){return {k:-1,kind:'line',table:false,showKey:false,dashed:false,keyX:null,keyY:null,min:'',max:'',equation:true,quality:true,color:'#c43b24',width:1.4,size:10,posX:null,posY:null}}
const modelLabels={line:'线性拟合',one:'荧光寿命 · 单指数',two:'荧光寿命 · 双指数'};
const fitNumber=(v,n=6)=>Number(v.toPrecision(n)).toString().replace(/e\+/,'e');
const r2str=v=>v<1&&v>.999995?v.toPrecision(9):v.toFixed(5);
let fitCache=null;
function fitted(){
 const f=m.fit,s=m.series.find(s=>s.k===f.k);
 if(!s)return null;
 const key=[uiLang,f.kind,f.min,f.max,m.x,s.k].join('|');
 if(fitCache&&fitCache.d===d&&fitCache.key===key)return fitCache.result;
 let result;
 try{
  if(f.min!==''&&f.max!==''&&f.min>=f.max)throw Error(tr('起点必须小于终点。'));
  const points=d.r.filter(r=>r[m.x]!==null&&r[s.k]!==null&&(f.min===''||r[m.x]>=f.min)&&(f.max===''||r[m.x]<=f.max)).map(r=>[r[m.x],r[s.k]]);
  result=regress(points,f.kind)
 }catch(err){result={error:err.message}}
 fitCache={d,key,result};return result
}
function fitText(g,showEq=true,showR=true){
 let lines=[],p=g.params,F=v=>fitNumber(v,6),u=figureLabel(m.a.title,'X').match(/[(（]([^()（）]+)[)）]/)?.[1]||'';
 if(showEq){
  if(g.kind==='line')lines=['y = '+F(p.slope)+'x '+(p.intercept<0?'− ':'+ ')+F(Math.abs(p.intercept))];
  else {
   const arg=g.shift===0?'t':'(t '+(g.shift>0?'− ':'+ ')+F(Math.abs(g.shift))+')';
   lines.push('I = '+F(p.base)+' + '+F(p.A1)+' exp(−'+arg+'/'+F(p.tau1)+')');
   if(g.kind==='two')lines.push('     + '+F(p.A2)+' exp(−'+arg+'/'+F(p.tau2)+')');
   lines.push((g.kind==='one'?'τ':'τ₁')+' = '+F(p.tau1)+' '+u+(g.kind==='two'?'     τ₂ = '+F(p.tau2)+' '+u:''))
  }
 }
 if(showR)lines.push('R² = '+r2str(g.r2)+'     n = '+g.n);
 return lines
}
function fitOverlay(X,Y,px,py,L,T,R,B,W,H,lx,ly,lw,lh,m){
 const f=m.fit,g=fitted(),s=m.series.find(s=>s.k===f.k);
 if(!s?.show||!g)return {svg:''};
 if(g.error)return {svg:'',warn:g.error};
 const a=Math.max(g.lo,Math.min(X.invert(0),X.invert(1))),b=Math.min(g.hi,Math.max(X.invert(0),X.invert(1)));
 if(!(a<b))return {svg:'',warn:tr('当前坐标范围外有拟合结果。')};
 let path='',move=true;
 for(let i=0;i<=520;i++){
  const x=m.a.log?a*(b/a)**(i/520):a+(b-a)*i/520,y=g.predict(x);
  if(m.b.log&&y<=0){move=true;continue}
  path+=(move?'M':'L')+px(x)+' '+py(y);move=false
 }
 let svg='<g data-kind="fit"><path clip-path="url(#plotregion)" d="'+path+'" fill="none" stroke="'+f.color+'" stroke-width="'+f.width+'" stroke-linejoin="round" stroke-linecap="round" '+(f.dashed?'stroke-dasharray="'+f.width*1.9+' '+f.width*2.8+'"':'')+'/></g>';
 if(f.showKey)svg+=fitKey(s,L,T,R,B,W,H);
 if(f.table)return {svg:svg+parameterTable(g,s,L,T,R,B,W,H),warn:g.note};
 const lines=fitText(g,f.equation,f.quality);
 if(lines.length){
  const fs=Math.min(f.size,(R-L-18)/Math.max(...lines.map(t=>widthOf(t,1))),(B-T-14)/(lines.length*1.37));
  const w=Math.max(...lines.map(t=>widthOf(t,fs)))+12,h=fs*1.37*lines.length+8;
  const choices=[[R-w-5,T+5],[L+5,T+5],[R-w-5,B-h-5],[L+5,B-h-5]];
  const weight=choices.map(([x,y])=>{
   let score=m.legend&&x<lx+lw&&x+w>lx&&y<ly+lh&&y+h>ly?10000:0;
   for(let s of m.series.filter(t=>t.show)){
    const stride=Math.max(1,Math.floor(d.r.length/500));
    for(let i=0;i<d.r.length;i+=stride){
     let r=d.r[i];if(r[m.x]===null||r[s.k]===null)continue;
     const u=px(r[m.x]),v=py(r[s.k]);if(u>x-3&&u<x+w+3&&v>y-3&&v<y+h+3)score++
    }
   }
   return score
  });
  let [x,y]=choices[weight.indexOf(Math.min(...weight))];
  if(f.posX!==null)x=clip(f.posX*W,0,W-w);
  if(f.posY!==null)y=clip(f.posY*H,0,H-h);
  Object.assign(geometry,{fitBox:{x,y,w,h}});
  svg+='<g data-kind="fit" data-drag="formula"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+(m.transparent?'transparent':'#fff')+'" opacity=".88"/>';
  lines.forEach((line,i)=>{svg+='<text x="'+(x+6)+'" y="'+(y+4+fs*(1+i*1.37))+'" font-size="'+fs+'" fill="#18222e">'+esc(line)+'</text>'});
  svg+='</g>'
 }
 return {svg,warn:g.note}
}
function fitPanel(){
 const f=m.fit,s=m.series[sel],g=fitted();
 let str='<h2>'+tr('自动拟合')+'</h2><label>'+tr('数据系列')+'<select id="fitSeries">'+opt(m.series.map((t,i)=>[i,t.name+(t.show?'':tr(' · 已隐藏'))]),sel)+'</select></label><label class="topgap">'+tr('模型')+'<select id="fitKind">'+opt(Object.entries(modelLabels).map(([k,v])=>[k,tr(v)]),f.kind)+'</select></label>';
 str+=pair(num('fit.min',tr('X 起点'),-1e100,1e100,'any'),num('fit.max',tr('X 终点'),-1e100,1e100,'any'))+
 '<div class="fitActions"><button data-do="range">'+tr('框选范围')+'</button><button data-do="whole">'+tr('全区间')+'</button>'+(f.kind!=='line'?'<button data-do="peak">'+tr('峰后')+'</button>':'')+'</div>'+
 '<button class="flat" data-do="originFit" style="margin-top:8px">'+tr('实测线 + 虚线拟合 + 参数表')+'</button>'+
 '<button class="primary fitRun" data-do="calculate">'+tr('拟合所选曲线')+'</button>';
 if(g&&f.k===s.k){
  if(g.error)str+='<p class="fitWarn">'+esc(g.error)+'</p>';
  else{
   const r=g.rows,M=Math.max(...r.map(v=>Math.abs(v[3])))||1;
   const path=r.map((v,i)=>(i?'L':'M')+rnd(4+(v[0]-g.lo)/(g.hi-g.lo)*212)+' '+rnd(27-23*v[3]/M)).join('');
   str+='<div class="results"><strong>R²　'+r2str(g.r2)+'</strong><small>n = '+g.n+'　 RMSE = '+fitNumber(g.rmse,5)+'</small><div>'+fitText(g,true,false).map(esc).join('<br>')+'</div><small>X　'+fitNumber(g.lo)+' — '+fitNumber(g.hi)+'</small><svg viewBox="0 0 220 54" role="img" aria-label="'+tr('残差随 X 的变化')+'"><path d="M2 27H218" stroke="#9ea7af" stroke-dasharray="3 2"/><path d="'+path+'" stroke="#3457bc" stroke-width=".85" fill="none"/></svg><small>'+tr('残差　±')+fitNumber(M,4)+'</small></div>';
   if(g.note||!s.show)str+='<p class="fitWarn">'+esc(s.show?g.note:tr('此曲线已隐藏，取消隐藏后可显示拟合线。'))+'</p>';
   str+='<button class="flat" data-do="fitcsv">'+tr('导出参数、拟合值和残差 CSV')+'</button>'
  }
  str+='<button class="link danger" data-do="clearFit">'+tr('移除本图拟合')+'</button>'
 }
 str+=hr+pair(check('fit.table',tr('参数表')),check('fit.showKey',tr('双图例')))+check('fit.dashed',tr('虚线拟合'))+pair(check('fit.equation',tr('显示方程')),check('fit.quality',tr('显示 R²')))+pair(field('fit.color',tr('拟合线颜色'),'color'),num('fit.width',tr('线宽 (pt)'),.1,8,.1))+num('fit.size',tr('方程或表格字号 (pt)'),5,30,.5)+'<p>'+tr('拖动图中公式、表格或双图例调整位置。每张图保留一组拟合，替换前可另存项目。')+'</p><p>'+tr('只使用选区内原始有效点，等权最小二乘，包含截距或常数背景。')+(f.kind==='line'?'':tr('正振幅，τ 与 X 同单位。未做仪器响应去卷积，请检查峰后范围和残差。'))+'</p>';
 return str
}
function openFit(){
 if(m.water.on){remember();m.water.on=false}
 const s=m.series.findIndex(t=>t.k===m.fit.k);
 if(s>=0)sel=s;
 if(m.fit.k===-1&&/time|时间/i.test(m.a.title)&&m.fit.kind==='line')m.fit.kind='one';
 setMode('select');tab='fit';refresh();$('right').scrollTop=0
}
function runFit(range=''){
 const f=m.fit,s=m.series[sel];
 if(range==='whole'||range==='peak')f.min=f.max='';
 if(range==='peak'){
  let best=-Infinity;for(let row of d.r)if(row[m.x]!==null&&row[s.k]!==null&&row[s.k]>best){best=row[s.k];f.min=row[m.x]}
 }
 if(f.k!==s.k){f.posX=f.posY=null}
 f.k=s.k;s.show=true;m.water.on=false;tab='fit';refresh()
}
function resultFile(){
 let g=fitted();if(!g||g.error)return;
 const text=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const rows=[['Series',text(m.series.find(s=>s.k===m.fit.k).name)],['X',text(m.a.title)],['Y',text(m.b.title)],['Model',text(englishUI[modelLabels[g.kind]])],['X_min',g.lo],['X_max',g.hi],['N',g.n],['R2',g.r2],['RMSE',g.rmse],['Time_shift',g.shift],...Object.entries(g.params),...Object.entries(g.se||{}).map(([k,v])=>['SE_'+k,v]),['Reduced Chi-Sqr',g.reduced],['Adjusted R2',g.adjusted],['Note',text(g.note)],[],['X','Y','Fitted','Residual'],...g.rows];
 download(new Blob(['\uFEFF'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}),filename('-fit.csv'))
}
function fitAction(a){
 if(a==='originFit'){
  remember();decayStyle(m,m.series[sel]);runFit();return true
 }
 if(a==='fitcsv'){resultFile();return true}
 if(a==='range'){
  if(!geometry)return true;
  setMode('range');$('hint').textContent=tr('在画布上水平拖选 X 区间 · Esc 取消');return true
 }
 if(a==='clearFit'){remember();m.fit.k=-1;refresh();return true}
 if(!['calculate','whole','peak'].includes(a))return false;
 remember();runFit(a);return true
}
function startRange(e,p){
 const g=geometry,x=clip(p.x*g.W,g.L,g.R);
 const box=document.createElement('div');box.className='rangeBox';box.style.top=g.T/g.H*100+'%';box.style.height=g.ph/g.H*100+'%';
 $('sheet').append(box);drag={which:'range',g,x,box,stop:x};$('sheet').setPointerCapture(e.pointerId)
}
function moveRange(p){
 const {g,x,box}=drag;drag.stop=clip(p.x*g.W,g.L,g.R);
 box.style.left=Math.min(x,drag.stop)/g.W*100+'%';box.style.width=Math.abs(x-drag.stop)/g.W*100+'%';
 const v=[x,drag.stop].map(q=>g.X.invert((q-g.L)/g.pw)).sort((a,b)=>a-b);
 $('hint').textContent='X　'+v.map(q=>fitNumber(q,7)).join(' – ');drag.val=v
}
function endDrag(e){
 const r=drag;drag=null;
 if(!r||r.which!=='range')return;
 r.box.remove();setMode('select');
 if(e?.type!=='pointerup'||!r.val||Math.abs(r.stop-r.x)<1)return;
 remember();[m.fit.min,m.fit.max]=r.val;runFit()
}

