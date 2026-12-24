function leftPanel(){
 $('meta').textContent=sourceDisplayName()+' · '+d.r.length+tr(' 行 × ')+d.h.length+tr(' 列');
 const cols=[m.x,...m.series.slice(0,3).map(s=>s.k)];
 $('preview').innerHTML='<table><tr>'+cols.map((k,i)=>'<th title="'+esc(d.h[k])+'">'+(i?'Y'+i:'X')+'</th>').join('')+'</tr>'+d.r.slice(0,4).map(r=>'<tr>'+cols.map(k=>'<td title="'+esc(r[k]??tr('空'))+'">'+(r[k]===null?'—':fmt(r[k]))+'</td>').join('')+'</tr>').join('')+'</table>';
 $('total').textContent=m.series.length;
 $('series').innerHTML=m.series.map((s,i)=>'<div class="series '+(sel===i?'active ':'')+(s.show?'':'mute')+'"><button data-pick="'+i+'" title="'+esc(s.name)+'"><svg width="25" height="16" viewBox="0 0 25 16">'+(s.type!=='dots'?'<path d="M1 8H24" stroke="'+s.color+'" stroke-width="2" '+(s.dash!=='solid'?'stroke-dasharray="4 2"':'')+'/>':'')+(s.type!=='line'?symbol(s.shape,12,8,3,s.color,s.open,1):'')+'</svg><span>'+esc(s.name||tr('未命名'))+'</span></button><button data-show="'+i+'" title="'+(s.show?tr('隐藏'):tr('显示'))+'">'+icon(s.show?'eye':'off')+'</button></div>').join('');
 $('presets').innerHTML=[tr('经典'),tr('简洁'),tr('黑白')].map((n,i)=>'<button data-style="'+i+'" class="'+(m.preset===i?'active':'')+'"><svg viewBox="0 0 46 30" fill="none"><path d="M5 3V26H43'+(i===1?'':'V3H5')+'" stroke="#344461"/><path d="M7 22Q17 -7 26 13T41 6" stroke="'+(i===2?'#202631':i===0?colors[0]:'#078674')+'" stroke-width="1.6"/><path d="M7 23Q18 2 27 18T41 15" stroke="'+(i===2?'#202631':i===0?colors[1]:'#e38c13')+'" stroke-width="1.4" '+(i===2?'stroke-dasharray="3 2"':'')+'/></svg>'+n+'</button>').join('')
}
function applyStyle(i){
 remember();Object.assign(m,{face:journalFace(m.journal),frame:i!==1,grid:false,bold:i===1,preset:i,tick:i===1?'out':'in'});
 m.series.forEach((s,k)=>{s.color=i===2?'#15181b':i===1?['#087b71','#e08323','#6743b6','#bd425c',...colors][k]||ink(k):ink(k);s.dash=i===2?['solid','dash','dot','mix'][k%4]:'solid'});
 refresh()
}
function renderPanel(){
 qa('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 let h='';
 if(tab==='water')h=waterfallPanel();
 if(tab==='fit')h=fitPanel();
 if(tab==='curve'){
  const s=m.series[sel],k='series.'+sel+'.';
  h='<h2>'+tr('系列 ')+(sel+1)+' <span>／ '+m.series.length+'</span></h2>'+field(k+'name',tr('图例名称'))+
  segments([['line',tr('折线')],['both',tr('线 + 点')],['dots',tr('散点')]],s.type,'type')+
  '<div class="row"><h2>'+tr('颜色')+'</h2><small>'+s.color.toUpperCase()+'</small></div><div class="swatches">'+colors.map(c=>'<button title="'+c+'" data-paint="'+c+'" style="--swatch:'+c+'" class="'+(s.color===c?'active':'')+'"></button>').join('')+'</div>'+
  pair(field(k+'color',tr('自定义颜色'),'color'),num(k+'width',tr('线宽 (pt)'),.1,10,.1))+
  field(k+'dash',tr('线型'),[['solid',tr('实线  ━━━━')],['dash',tr('虚线  ━  ━  ━')],['dot',tr('点线  · · · · ·')],['mix',tr('点划线  ━ · ━')]]);
  if(s.type!=='line')h+=hr+'<h2>'+tr('数据点')+'</h2>'+pair(field(k+'shape',tr('形状'),[['circle',tr('圆形')],['square',tr('方形')],['diamond',tr('菱形')],['triangle',tr('三角形')]]),num(k+'size',tr('大小 (pt)'),1,30))+check(k+'open',tr('空心符号'));
  h+=hr+'<h2>'+tr('误差棒')+'</h2>'+field(k+'err',tr('对称误差 ±'),[[-1,tr('无')],...d.h.map((name,j)=>[j,(j+1)+' · '+name]).filter(([j])=>j!==s.k&&j!==m.x)])+
  (s.err!==-1?pair(num(k+'eWidth',tr('线宽 (pt)'),.1,6,.1),num(k+'cap',tr('端帽宽度 (pt)'),0,30)):'<p style="margin-top:8px">'+tr('指定一列非负数作为误差量，如 SD 或 SE。')+'</p>')+
  hr+'<button class="flat" data-do="apply">'+tr('将线型与符号应用到所有系列')+'</button>'
 }
 if(tab==='axis'){
  const k=axis+'.';
  h=segments([['a',tr('X 轴')],['b',tr('Y 轴')]],axis,'axis')+field(k+'title',tr('坐标轴标题'))+
  pair(num(k+'min',tr('最小值'),-1e100,1e100,'any'),num(k+'max',tr('最大值'),-1e100,1e100,'any'))+
  pair(m[axis].log?'<small>'+tr('对数主刻度自动计算')+'</small>':num(k+'step',tr('主刻度间隔'),1e-100,1e100,'any'),num(k+'dec',tr('小数位数'),0,10,1))+
  (m[axis].log?'':num(k+'anchor',tr('刻度基准值（可选）'),-1e100,1e100,'any'))+pair(check(k+'log',tr('对数 (10)')),check(k+'reverse',tr('反向坐标')))+
  '<button class="flat" data-do="auto">'+tr('当前轴恢复自动')+'</button><button style="margin-top:8px;width:100%" data-do="autoBoth">'+tr('X、Y 轴同时适应数据')+'</button><p>'+tr('留空时按可见曲线自动取值。限定 X 区间后，自动 Y 轴会跟随缩放。保留反向和对数设置。')+'</p>'+hr+'<h2>'+tr('边框与刻度')+'</h2>'+
  pair(field('tick',tr('刻度方向'),[['in',tr('向内')],['out',tr('向外')],['none',tr('隐藏')]]),num('minor',tr('次刻度数'),0,9,1))+
  pair(num('axisWidth',tr('轴线宽 (pt)'),.1,6,.1),check('grid',tr('网格线')))+check('frame',tr('四边框'))+check('mirror',tr('顶部和右侧显示刻度'))
 }
 if(tab==='font'){
  if(m.notes[focusNote]){
   let k='notes.'+focusNote+'.';
   h+='<h2 class="row">'+tr('文字标注 ')+'<button class="link danger" data-do="delete">'+tr('删除标注')+'</button></h2>'+field(k+'text',tr('内容'))+pair(num(k+'size',tr('字号 (pt)')),field(k+'color',tr('颜色'),'color'))+pair(num(k+'angle',tr('角度 (°)'),-180,180,1),check(k+'bold',tr('粗体')))+hr
  }
  h+='<h2>'+tr('字体与字号')+'</h2>'+field('face',tr('全图字体'),faces.map((f,i)=>[f,['Arial','Times New Roman','Calibri','Cambria','Helvetica','Georgia','Verdana',tr('微软雅黑'),tr('宋体'),tr('黑体'),tr('楷体')][i]]))+
  pair(num('labelSize',tr('轴标题 (pt)')),num('tickSize',tr('刻度 (pt)')))+pair(check('bold',tr('标题加粗')),check('boldTick',tr('刻度加粗')))+
  field('a.title',tr('X 轴标题'))+'<div style="height:10px"></div>'+field('b.title',tr('Y 轴标题'))+hr+
  '<h2>'+tr('图题与图例')+'</h2>'+field('title',tr('图题（可留空）'))+pair(num('titleSize',tr('图题 (pt)')),num('legendSize',tr('图例 (pt)')))+
  pair(check('legend',tr('显示图例')),check('legendBox',tr('图例边框')))+
  '<button data-do="reset" class="flat">'+tr('复位图题、轴标题和图例')+'</button><p style="margin-top:9px">'+tr('拖动文字移动位置。图例内容在各曲线的设置中修改。缺失字体由系统替代。')+'</p>'
 }
 if(tab==='page'){
  h='<button data-do="journal" class="import">'+tr('选择期刊和栏宽 · 检查字号')+'</button><h2>'+tr('图片尺寸')+'</h2>'+pair(num('w',tr('宽度 (mm)'),60,400,.1),num('h',tr('高度 (mm)'),45,400,.1))+
  segments([['85','85 mm'],['150','150 mm'],['180','180 mm']],m.w,'paper')+
  '<p>'+tr('预设会按宽度同比调整高度与字号。输入精确尺寸时，字号保持原值。')+'</p>'+hr+
  check('transparent',tr('导出透明背景'))+check('legend',tr('显示图例'))+check('grid',tr('显示网格'))+hr+
  '<h2>'+tr('图上编辑')+'</h2><p>'+tr('单击图中的曲线、轴标题或刻度即可修改。拖动图例或文字调整位置，双击文字编辑内容。')+'</p><br><p>'+tr('Ctrl + Z 撤销，Ctrl + Y 重做，Ctrl + S 保存可编辑项目。项目文件包含导入的数值。')+'</p>'+hr+'<button class="flat" data-do="export">'+tr('选择图片格式与分辨率')+'</button>'
 }
 $('panel').innerHTML=h;showAxisLimits()
}
function showAxisLimits(){
 if(tab!=='axis'||!geometry)return;
 const state=axis==='a'?geometry.X:geometry.Y;
 for(const key of ['min','max','step']){
  const cell=q('[data-field="'+axis+'.'+key+'"]');
  if(cell&&Number.isFinite(state[key]))cell.placeholder=tr('自动 ')+Number(state[key].toPrecision(9))
 }
}
$('panel').oninput=e=>{
 const t=e.target,k=t.dataset.field;if(!k||!['color','text'].includes(t.type))return;
 if(!t.dataset.started){remember();t.dataset.started='1'}
 pick(k,t.value);if(k.endsWith('.color')&&k.startsWith('series.'))m.water.palette='series';render();leftPanel()
};
$('panel').onchange=e=>{
 const t=e.target,k=t.dataset.field;
 if(t.id==='fitSeries'||t.id==='fitKind'){
  remember();if(t.id==='fitSeries')sel=+t.value;else m.fit.kind=t.value;
  if(m.fit.k!==-1)runFit();else refresh();return
 }
 if(!k)return;
 if(['color','text'].includes(t.type)){delete t.dataset.started;if(t.type==='color')renderPanel();return}
 let v=t.value;
 if(t.type==='checkbox')v=t.checked;
 if(t.type==='number'){
  if(v===''&&/\.(min|max|step|dec|anchor)$/.test(k))v='';
  else if(v===''||!Number.isFinite(+v)){t.value=pick(k);return}
  else {v=clip(+v,+t.min,+t.max);if(k==='minor'||k.endsWith('.dec'))v=Math.round(v);t.value=v}
 }
 if(k.endsWith('.err'))v=+v;
 remember();pick(k,v);render();leftPanel();
 if(k.endsWith('.err')||k.endsWith('.log'))renderPanel();
 if(k.startsWith('fit.')&&m.fit.k!==-1){
  const tmp=document.createElement('div');tmp.innerHTML=fitPanel();
  const start=q('.fitRun'),end=q('#panel .hr');
  while(start.nextElementSibling&&start.nextElementSibling!==end)start.nextElementSibling.remove();
  const newer=q('.fitRun',tmp),stop=q('.hr',tmp);
  if(stop)while(newer.nextElementSibling&&newer.nextElementSibling!==stop)end.before(newer.nextElementSibling)
 }
};
$('panel').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset;
 if(fitAction(a.do))return;
 if(a.do==='flat'){toggleWater(false);return}
 if(a.do==='waterReset'){remember();m.water={...waterDefaults(),on:true};refresh();return}
 if(a.axis){axis=a.axis;renderPanel();return}
 if(a.do==='export')return exportDialog();
 if(a.do==='journal')return journalDialog();
 remember();const s=m.series[sel];
 if(a.type)s.type=a.type;
 if(a.paint){s.color=a.paint;m.water.palette='series'}
 if(a.paper){
  const f=Number(a.paper)/m.w;
  m.w=Number(a.paper);m.h=clip(rnd(m.h*f),45,400);
  for(const k of ['titleSize','labelSize','tickSize','legendSize'])m[k]=clip(Math.round(m[k]*f*2)/2,4,48);
  for(const t of m.series){t.width=clip(rnd(t.width*f),.1,10);t.size=clip(rnd(t.size*f),1,30)}
 }
 if(a.do==='auto'||a.do==='autoBoth')for(const dir of a.do==='auto'?[axis]:['a','b']){
  Object.assign(m[dir],{min:'',max:'',step:'',anchor:'',dec:''})
 }
 if(a.do==='apply')for(let t of m.series)for(let k of ['type','width','dash','shape','open','size'])t[k]=s[k];
 if(a.do==='delete'){m.notes.splice(focusNote,1);focusNote=-1}
 if(a.do==='reset'){for(let c of [m.a,m.b])c.dx=c.dy=0;m.lx=m.ly=null;m.titleX=m.titleY=0}
 refresh()
};
$('series').onclick=e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-show')){remember();const s=m.series[+b.dataset.show];s.show=!s.show;refresh()}
 else{sel=+b.dataset.pick;leftPanel();if(tab==='fit'){remember();runFit()}else setPanel('curve')}
};
$('presets').onclick=e=>{const b=e.target.closest('button');if(b)applyStyle(+b.dataset.style)};
$('tabs').onclick=e=>{if(e.target.dataset.tab){focusNote=-1;if(e.target.dataset.tab==='fit')openFit();else {setMode('select');setPanel(e.target.dataset.tab);render()}}};
$('all').onclick=()=>{remember();m.series.forEach(s=>s.show=true);refresh()};
function pointer(e){
 const rect=$('sheet').getBoundingClientRect();return {x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}
}
function goToField(key){
 const t=q('[data-field="'+key+'"]');if(!t)return;
 t.focus();if(t.type==='text')t.select()
}
$('sheet').onpointerdown=e=>{
 if(!geometry||e.button!==0)return;const t=e.target.closest('[data-kind]'),p=pointer(e);
 if(mode==='range'){startRange(e,p);return}
 if(mode==='text'){
  if(m.notes.length>=80)return say(tr('最多添加 80 条标注'));
  remember();focusNote=m.notes.push({text:'Label',x:p.x,y:p.y,bold:false,color:'#17191e',size:12,angle:0})-1;setMode('select');setPanel('font');render();e.preventDefault();goToField('notes.'+focusNote+'.text');return
 }
 if(!t&&m.water.on){setPanel('water');drag={p,which:'view',old:snapshot(),g:geometry,changed:false};$('sheet').setPointerCapture(e.pointerId);return}
 if(!t){focusNote=-1;setPanel('page');return}
 let {kind,id,drag:which}=t.dataset;
 focusNote=kind==='note'?+id:-1;
 if(kind==='curve'){sel=+id;leftPanel();setPanel('curve')}
 else if(kind==='fit'){sel=Math.max(0,m.series.findIndex(s=>s.k===m.fit.k));setPanel('fit')}
 else if(kind==='axis'){axis=id;setPanel('axis')}
 else setPanel('font');
 if(e.detail>=2||e.type==='dblclick')return;
 if(which){drag={p,which,old:snapshot(),g:geometry,changed:false};$('sheet').setPointerCapture(e.pointerId)}
};
$('sheet').ondblclick=e=>{
 const t=e.target.closest('[data-kind]');if(!t)return;const k=t.dataset;
 if(k.kind==='label')goToField(k.id==='title'?'title':k.id+'.title');
 if(k.kind==='note')goToField('notes.'+k.id+'.text');
 if(k.kind==='curve')goToField('series.'+sel+'.name')
};
$('sheet').onpointermove=e=>{
 if(!geometry)return;const p=pointer(e);
 if(drag?.which==='range'){moveRange(p);return}
 if(!drag&&mode==='range')return;
 if(!drag&&m.water.on){$('hint').textContent=tr('空白处拖动调视角 · 点选样品调样式');return}
 if(!drag){const {W,H,L,B,pw,ph,X,Y}=geometry,fx=(p.x*W-L)/pw,fy=(B-p.y*H)/ph;
  if(mode==='select')$('hint').textContent=fx>=0&&fx<=1&&fy>=0&&fy<=1?'X  '+fmt(X.invert(fx))+'     ·     Y  '+fmt(Y.invert(fy)):tr('拖动图例或文字调整位置');return}
 const {old,which,g}=drag,dx=p.x-drag.p.x,dy=p.y-drag.p.y;
 if(!drag.changed){if(Math.abs(dx)+Math.abs(dy)<.002)return;remember(old);drag.changed=true}
 if(which==='fitKey'&&g.keyBox){
  const f=g.keyBox;m.fit.keyX=clip(f.x/g.W+dx,0,1-f.w/g.W);m.fit.keyY=clip(f.y/g.H+dy,0,1-f.h/g.H)
 }
 if(which==='formula'&&g.fitBox){
  const f=g.fitBox;m.fit.posX=clip(f.x/g.W+dx,0,1-f.w/g.W);m.fit.posY=clip(f.y/g.H+dy,0,1-f.h/g.H)
 }
 if(which==='view'){
  m.water.depth=clip(Math.round(old.m.water.depth+dx*105),4,48);
  m.water.rise=clip(Math.round(old.m.water.rise-dy*100),20,75);
  for(let key of ['depth','rise']){let target=q('[data-field="water.'+key+'"]');if(target)target.value=m.water[key]}
 }
 if(which==='legend'){m.lx=clip(g.lx/g.W+dx,0,Math.max(0,1-g.lw/g.W));m.ly=clip(g.ly/g.H+dy,0,Math.max(0,1-g.lh/g.H))}
 if(which==='a'||which==='b'){m[which].dx=old.m[which].dx+dx*g.W;m[which].dy=old.m[which].dy+dy*g.H}
 if(which==='title'){m.titleX=old.m.titleX+dx*g.W;m.titleY=old.m.titleY+dy*g.H}
 if(which==='note'){let a=m.notes[focusNote],b=old.m.notes[focusNote];a.x=clip(b.x+dx,0,1);a.y=clip(b.y+dy,0,1)}
 render()
};
$('sheet').onlostpointercapture=$('sheet').onpointerup=$('sheet').onpointercancel=endDrag;
$('sheet').onpointerleave=()=>{if(!drag&&mode==='select')$('hint').textContent=tr('点选曲线或坐标轴 · 拖动图例和文字')};
$('runfit').onclick=openFit;
$('threeD').onclick=()=>{if(!m.water.on)toggleWater(true);else if(tab==='water')toggleWater(false);else setPanel('water')};
$('text').onclick=()=>setMode(mode==='text'?'select':'text');$('select').onclick=()=>setMode('select');
for(let id of ['minus','plus','fit'])$(id).onclick=()=>{zoom=id==='fit'?1:clip(rnd(zoom+(id==='plus'?.15:-.15)),.4,3);resize()};
$('filename').onchange=e=>{remember();m.name=e.target.value.trim()||tr('未命名图形');e.target.value=m.name;render()};
$('close').onclick=closeModal;
$('undo').onclick=()=>back(undo,redo);
$('redo').onclick=()=>back(redo,undo);
document.addEventListener('keydown',e=>{
 if($('modal').open)return;
 if(e.key==='Escape'){endDrag();setMode('select')}
 if(e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click();return}
 if(e.target.matches('input,textarea,select'))return;
 if(e.ctrlKey&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();$(e.key==='y'||e.shiftKey?'redo':'undo').click()}
});
$('samples').onclick=()=>{
 dialog(tr('切换模拟数据'),'<p>'+tr('选择一组示例体验绘图。可以撤销切换。使用自己的数据前，建议先保存当前项目。')+'</p><div class="fields"><button id="s1">'+tr('吸收光谱 · 三条曲线')+'</button><button id="s2">'+tr('时间序列 · 散点与误差棒')+'</button></div>');
 [0,1].forEach(i=>$('s'+(i+1)).onclick=()=>{remember();({m,d}=sample(i));sel=0;focusNote=-1;zoom=1;tab='curve';refresh();closeModal()})
};
