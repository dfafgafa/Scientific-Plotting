const $=id=>document.getElementById(id), q=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=x=>String(x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const clip=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=n=>+n.toFixed(4), fmt=v=>String(+v.toPrecision(5));
const paths={undo:'M9 4 4 9l5 5 M4 9h10a6 6 0 0 1 0 12h-3',redo:'M15 4l5 5-5 5M20 9H10a6 6 0 0 0 0 12h3',folder:'M3 18V5h7l2 3h9v3M2 19l3-8h17l-3 8Z',save:'M3 3h13l5 5v13H3ZM7 3v6h9V3M8 21v-8h8v8',external:'M13 4h7v7M20 4 10 14M9 5H4v15h15v-5',down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',sheet:'M4 4h16v16H4ZM4 9h16M9 9v11m6-11v11M4 14h16',columns:'M3 4h18v16H3ZM9 4v16M15 4v16',select:'M5 3l15 9-7 1 4 7-3 1-4-7-5 5Z',type:'M4 8V4h16v4M12 4v16m-4 0h8',plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M19 5 5 19',eye:'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',off:'M2 3l20 18M4 9l-2 3q5 8 13 6M9 6q7-2 13 6l-2 3'};
const icon=name=>'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
qa('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const colors=['#215bb4','#ce453c','#10866e','#8c4cba','#e48923','#193246','#b63076','#69727e'];
const defaultFace='Times New Roman';
const faces=['Arial',defaultFace,'Calibri','Cambria','Helvetica','Georgia','Verdana','Microsoft YaHei','SimSun','SimHei','KaiTi'];
const ax=title=>({title,min:'',max:'',step:'',anchor:'',log:false,reverse:false,dec:'',dx:0,dy:0});
function series(k,c,i,label){return {k,err:-1,name:label,color:c,show:true,type:'line',dash:'solid',width:1.55,shape:['circle','square','triangle','diamond'][i%4],size:5,open:false,eWidth:.9,cap:5}}
function defaults(){return {fit:fitDefaults(),water:waterDefaults(),name:tr('未命名图形'),source:'示例',x:0,series:[],a:ax('X'),b:ax('Y'),title:'',face:defaultFace,labelSize:14,tickSize:11,legendSize:11,titleSize:15,bold:false,boldTick:false,titleX:0,titleY:0,grid:false,minor:1,frame:true,mirror:false,tick:'in',axisWidth:1.05,
w:150,h:108,legend:true,lx:null,ly:null,legendBox:false,notes:[],preset:0,transparent:false,journal:''}}
function sample(n){
 let h=[],r=[],m=defaults();
 if(n===0){
  m.name='吸收光谱对比';h=['λ (nm)','Sample A','Sample B','Sample C'];m.a.title='Wavelength (nm)';m.b.title='Absorbance (a.u.)';Object.assign(m.a,{min:250,max:750,step:100});Object.assign(m.b,{min:0,max:1.2,step:.2,dec:1});
  const peak=(x,c,w)=>Math.exp(-.5*((x-c)/w)**2);
  for(let x=250;x<=750;x+=2)r.push([x,...[0,1,2].map(i=>rnd(.027+.011*i+(.28-.045*i)*peak(x,281+5*i,23)+(1.01-i*.208)*peak(x,401+i*31,39+i*4)+(.18+i*.01)*peak(x,494+21*i,47)+.002*Math.sin(x*.74+i)))]);
 }else{
  m.name='测量值与误差';h=['Time','Control','SD 1','Treatment','SD 2'];m.a.title='Time (min)';m.b.title='Response (%)';Object.assign(m.a,{min:0,max:60,step:10});Object.assign(m.b,{min:0,max:100,step:20});
  for(let x=0;x<=60;x+=5)r.push([x,rnd(8+32*(1-Math.exp(-x/21))),2+x%3,rnd(8+79*(1-Math.exp(-x/18))),2.5+x%4]);
 }
 m.source='模拟数据';m.series=(n?[1,3]:[1,2,3]).map((k,i)=>({...series(k,colors[i],i,h[k]),...(n?{err:k+1,type:'both',open:i===0}:{})}));
  if(n){m.lx=.19;m.ly=.105;Object.assign(m.a,{min:-3,max:63,anchor:0})}
 return {m,d:{h,r}}
}
let {m,d}=sample(0),sel=0,tab='curve',axis='a',focusNote=-1,zoom=1,mode='select',geometry,svgText='',timer,drag=null;
const undo=[],redo=[];
const snapshot=()=>({m:structuredClone(m),d,sel});
function history(){ $('undo').disabled=!undo.length;$('redo').disabled=!redo.length }
function remember(prev=snapshot()){
 undo.push(prev);if(undo.length>36)undo.shift();redo.length=0;history()
}
function back(from,to){
 if(!from.length)return;to.push(snapshot());const state=from.pop();m=state.m;d=state.d;sel=state.sel;focusNote=-1;refresh()
}
function say(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3400)}
function download(blob,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function filename(ext){return (m.name.trim()||'figure').replace(/[<>:"/\\|?*\x00-\x1F]/g,'_')+ext}
function dialog(title,html){$('dt').textContent=title;$('content').innerHTML=html+'<div id="err" role="alert"></div>';if(!$('modal').open)$('modal').showModal()}
function closeModal(){$('modal').close()}
function error(e){const s=e.message||String(e);if($('modal').open)$('err').textContent=s;else say(s)}
function opt(opts,val){return opts.map((x,i)=>{let [k,n]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(k)+'" '+(String(k)===String(val)?'selected':'')+'>'+esc(n)+'</option>'}).join('')}
function pick(field,value){const parent=field.split('.');let o=m;for(const key of parent.slice(0,-1))o=o[key];if(arguments.length===2)o[parent.at(-1)]=value;return o[parent.at(-1)]}
const hr='<div class="hr"></div>';
const pair=(...items)=>'<div class="fields">'+items.join('')+'</div>';
function field(key,name,type='text',a,b,step){
 let v=pick(key),props='data-field="'+key+'"';
 if(type==='check')return '<label class="check"><input type="checkbox" '+props+' '+(v?'checked':'')+'>'+name+'</label>';
 let html=Array.isArray(type)?'<select '+props+'>'+opt(type,v)+'</select>':'<input '+props+' type="'+type+'" value="'+esc(v)+'" '+(type==='number'?'min="'+a+'" max="'+b+'" step="'+(step||'any')+'" placeholder="'+tr('自动')+'"':'maxlength="100"')+'>';
 return '<label>'+name+html+'</label>'
}
const num=(key,n,a=4,b=48,step=.5)=>field(key,n,'number',a,b,step);
const check=(key,n)=>field(key,n,'check');
const segments=(items,val,id)=>'<div class="segments">'+items.map(([k,s])=>'<button data-'+id+'="'+k+'" class="'+(k==val?'active':'')+'">'+s+'</button>').join('')+'</div>';
function setMode(v){mode=v;for(const id of ['select','text'])$(id).classList.toggle('chosen',mode===id);$('sheet').classList.toggle('adding',mode==='text'||v==='range');$('hint').textContent=v==='range'?tr('在画布上水平拖选 X 区间 · Esc 取消'):v==='text'?tr('点击画布放置文字'):tr('点选曲线或坐标轴 · 拖动图例和文字')}
function setPanel(t){tab=t;renderPanel();$('right').scrollTop=0}
function refresh(){if(tab==='water'&&!m.water.on)tab='curve';if(tab==='fit'&&m.water.on)tab='water';sel=clip(sel,0,m.series.length-1);$('filename').value=projectDisplayName();setMode('select');history();leftPanel();renderPanel();render()}

