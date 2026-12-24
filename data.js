function splitCSV(line,sep){
 let out=[],s='',quoted=false;
 for(let i=0;i<line.length;i++){
  let c=line[i];
  if(c==='"'&&(quoted||s.length===0)){
   if(quoted&&line[i+1]==='"'){s+='"';i++}else quoted=!quoted
  }else if(c===sep&&!quoted){out.push(s.trim());s=''}else s+=c
 }
 if(quoted)throw Error(tr('引号未闭合，请检查表格中是否含有换行单元格。'));
 out.push(s.trim());return out
}
function asNumber(s){
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s))return null;
 let v=Number(s);return Number.isFinite(v)&&Math.abs(v)<=1e100&&(v===0||Math.abs(v)>=1e-100)?v:null
}
function parse(input,first){
 const lines=input.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'').split(/\r\n?|\n/);
 if(lines.length>20001||input.length>10000000)throw Error(tr('请缩减至 20,000 行、10 MB 以内。'));
 const sep=['\t',',',';'].find(x=>lines[0].includes(x));
 if(!sep)throw Error(tr('请导入至少两列，用制表符、逗号或分号分隔。'));
 let sheet=lines.map(s=>splitCSV(s,sep)),h=sheet[0];
 if(h.length<2||h.length>80||sheet.length*h.length>450000)throw Error(tr('需要 2–80 列，最多 45 万个单元格。'));
 if(first)sheet.shift();
 h=h.map((s,i)=>first&&s?s.slice(0,90):tr('列 ')+(i+1));
 if(!sheet.length)throw Error(tr('没有可用的数据行'));
 let bad=0;const r=sheet.map((row,i)=>{
  if(row.length>h.length)throw Error(tr('第 ')+(i+(first?2:1))+tr(' 行列数超过表头，请检查分隔符。'));
  return h.map((_,j)=>{let v=asNumber(row[j]||'');if(v===null)bad++;return v})
 });
 return {d:{h,r},bad}
}
// Read the first XLSX worksheet locally. Formulas are never evaluated.
async function xlsx(buf){
 const dv=new DataView(buf),u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true);
 let end=buf.byteLength-22;
 while(end>Math.max(0,buf.byteLength-66000)&&u32(end)!==0x06054b50)end--;
 if(end<=0)throw Error(tr('无法读取此工作簿，请粘贴 Excel 区域。'));
 let pos=u32(end+16);const files=new Map(),dec=new TextDecoder();
 for(let i=0;i<u16(end+10);i++){
  if(u32(pos)!==0x02014b50)throw Error(tr('不支持此工作簿'));
  let l=u16(pos+28);files.set(dec.decode(new Uint8Array(buf,pos+46,l)),pos);pos+=46+l+u16(pos+30)+u16(pos+32)
 }
 async function xml(name){
  let j=files.get(name);if(j===undefined)throw Error(tr('无法解析工作表，请将需要的区域复制粘贴。'));
  const p=u32(j+42),start=p+30+u16(p+26)+u16(p+28),method=u16(j+10);
  if(u32(j+24)>20e6||![0,8].includes(method))throw Error(tr('文件过大或压缩格式不支持，请复制需要的区域。'));
  let stream=new Blob([buf.slice(start,start+u32(j+20))]).stream();
  if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
  const reader=stream.getReader(),parts=[];let bytes=0;
  for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>20e6){await reader.cancel();throw Error(tr('工作表解压后太大'))}parts.push(value)}
  const str=await new Blob(parts).text();
  if(/<!DOCTYPE/i.test(str))throw Error(tr('文件包含不支持的文档声明。'));
  const doc=new DOMParser().parseFromString(str,'application/xml');
  if(doc.querySelector('parsererror'))throw Error(tr('工作簿格式错误'));
  return doc
 }
 const nodes=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
 const sheet=nodes(await xml('xl/workbook.xml'),'sheet')[0],rid=sheet.getAttribute('r:id')||Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
 const target=nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(r=>r.getAttribute('Id')===rid)?.getAttribute('Target');
 if(!target)throw Error(tr('无法定位首张工作表。'));
 const sheetPath=target.startsWith('/')?target.slice(1):'xl/'+target;
 const strings=files.has('xl/sharedStrings.xml')?nodes(await xml('xl/sharedStrings.xml'),'si').map(s=>s.textContent):[];
 const rows=[];let width=0;
 for(const row of nodes(await xml(sheetPath),'row')){
  const cells=[];
  for(const c of nodes(row,'c')){
   const ref=c.getAttribute('r')||'',type=c.getAttribute('t');
   const col=(ref.match(/^[A-Z]+/)?.[0]||'').split('').reduce((n,v)=>n*26+v.charCodeAt(0)-64,0)-1;
   let s=nodes(c,'v')[0]?.textContent||'';if(type==='s')s=strings[+s]||'';if(type==='inlineStr')s=c.textContent;
   if(s==='')continue;
   if(col<0||col>=80)throw Error(tr('请把数据放在前 80 列内，或复制区域粘贴。'));
   cells[col]=s.replace(/[\r\n\t]/g,' ').replaceAll('"','”');width=Math.max(width,col+1)
  }
  if(!cells.length&&!rows.length)continue;
  const idx=+row.getAttribute('r')||rows.length+1;
  if(idx>20001||idx*width>450000)throw Error(tr('工作表太大，请复制目标区域。'));
  while(rows.length<idx-1)rows.push([]);rows.push(cells)
 }
 while(rows.length&&!rows[0].length)rows.shift();
 return rows.map(row=>Array.from({length:width},(_,i)=>row[i]||'').join('\t')).join('\n')
}
function importDialog(){
 dialog(tr('导入数据'),'<p>'+tr('支持 Excel 首表、CSV、TSV、TXT、ASC、DPT、XYE 和粘贴。按仪器表头、单位和数值区定位曲线。可关闭自动识别，手动指定列。')+'</p><div class="row"><button id="browse">'+tr('打开 表格或光谱文件')+'</button><input hidden id="local" type="file" accept=".csv,.tsv,.txt,.xlsx,.asc,.dpt,.xye"><label class="check"><input type="checkbox" id="first" checked>'+tr('第一行是列名')+'</label><label class="check"><input type="checkbox" id="smart" checked>'+tr('自动识别')+'</label></div><textarea id="paste" spellcheck="false" aria-label="'+tr('表格数据')+'" placeholder="'+tr('在此粘贴数据')+'"></textarea><div class="row"><small id="desc">'+tr('XLSX 读取首张表及已保存的公式值。不会执行公式。')+'</small><button class="link" id="current">'+tr('载入当前表格')+'</button></div><div class="end"><button class="primary" id="next">'+tr('下一步 · 设置数据列')+'</button></div>');
 let name='粘贴数据';
 const t=$('paste');
 t.focus();$('browse').onclick=()=>$('local').click();
 $('current').onclick=()=>{t.value=[d.h,...d.r].map(row=>row.join('\t')).join('\n');$('first').checked=true;name=m.source};
 $('local').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
   if(f.size>10e6)throw Error(tr('文件超过 10 MB，请选取部分数据。'));
   const raw=await f.arrayBuffer();
   let body;
   if(/\.xlsx$/i.test(f.name))body=await xlsx(raw);
   else {try{body=new TextDecoder('utf8',{fatal:true}).decode(raw)}catch{body=new TextDecoder('gb18030').decode(raw)}}
   t.value=body;name=f.name.slice(0,120);$('desc').textContent=name;
   const sample=body.split(/\r?\n/)[0].split(/[\t,;]/);
   $('first').checked=!sample.every(x=>asNumber(x.trim())!==null);$('err').textContent=''
  }catch(ex){error(ex)}finally{e.target.value=''}
 };
 $('next').onclick=()=>{try{if($('smart').checked){const g=spectroscopy(t.value,name,$('first').checked);if(g.length)return showScan(g,name)}const data=parse(t.value,$('first').checked);mapDialog(data.d,name,true,data.bad)}catch(e){error(e)}}
}
function mapDialog(data=d,name=m.source,fresh=false,bad=0,scan=null){
 let cols=data.h.map((v,k)=>[k,(k+1)+' · '+v]),x=fresh?0:m.x;
 dialog(tr('设置绘图列'),'<p>'+data.r.length+tr(' 行，')+data.h.length+tr(' 列。勾选 1–24 个 Y，共用一个 X 轴。误差列填入绝对误差量。')+(bad?tr('检测到 ')+bad+tr(' 个空白或非数值单元格，绘图时将留空。'):'')+'</p><label>'+tr('X 轴')+'<select id="xcol">'+opt(cols,x)+'</select></label>'+hr+'<div class="row"><small>'+tr('绘制为 Y')+'</small><small>'+tr('对应误差列 (±)')+'</small></div><div id="mapping"></div><div class="end"><button class="primary" id="draw">'+tr('应用到画布')+'</button></div>');
 if(fresh)q('.end',$('content')).insertAdjacentHTML('beforebegin','<label class="check"><input type="checkbox" id="keepStyle" checked>'+tr('沿用当前画幅、字体及各系列样式（按列顺序）')+'</label>');
 function fill(){
  x=+$('xcol').value;
  $('mapping').innerHTML=cols.filter(([k])=>k!==x).map(([k,n],i)=>{
   const s=fresh?null:m.series.find(v=>v.k===k);
   return '<div class="row"><label class="check"><input type="checkbox" value="'+k+'" '+((fresh?(scan?.pick?scan.pick.includes(k):i<(scan?24:3)):s)?'checked':'')+'>'+esc(n)+'</label><select aria-label="'+tr('误差列')+'">'+opt([[-1,tr('无误差棒')],...cols.filter(([z])=>z!==k&&z!==x)],s?.err??-1)+'</select></div>'
  }).join('')
 }
 fill();$('xcol').onchange=fill;
 $('draw').onclick=()=>{
  try{
   const sels=qa('#mapping input:checked');if(!sels.length||sels.length>24)throw Error(tr('请勾选 1 至 24 个 Y 列。'));
   const arr=sels.map((t,i)=>{
    let k=+t.value,err=+q('select',t.closest('.row')).value;
    if(!data.r.some(r=>r[x]!==null&&r[k]!==null))throw Error((uiLang==='en'?'Column ':'第 ')+(k+1)+tr(' 列与 X 列没有有效数值对。'));
    const old=fresh?null:m.series.find(s=>s.k===k);
    return {...(old||series(k,ink(i),i,data.h[k])),err}
   });
   remember();const diff=fresh||x!==m.x;
   if(fresh){
    const f=defaults();
    if($('keepStyle').checked){
     for(const k of ['face','labelSize','tickSize','legendSize','titleSize','bold','boldTick','grid','minor','frame','mirror','tick','axisWidth','w','h','legend','legendBox','preset','transparent','journal'])f[k]=m[k];
     arr.forEach((s,i)=>{
      const prev=m.series[i]||m.series[0];
      for(const k of ['type','width','dash','shape','open','size','eWidth','cap'])s[k]=prev[k];
      if(m.series[i])s.color=prev.color
     })
    }
    m={...f,source:name,name:name.replace(/\.[^.]+$/,'')||tr('新图形')};d=data;focusNote=-1
   }
   if(diff){m.a=ax(data.h[x]);m.a.reverse=isWaveNumber(m.a.title)}
   if(diff||m.b.title==='Y'||m.series.length===1&&m.b.title===m.series[0].name)m.b=ax(arr.length===1?arr[0].name:'Y');
   if(scan&&x===0){
    m.a.title=scan.x;m.a.reverse=!!scan.reverse||isWaveNumber(scan.x);
    if(scan.y)m.b.title=scan.y;
    if(scan.dots)arr.forEach(s=>s.type='dots');
    if(arr.length>6){m.legendSize=Math.min(9,m.legendSize);arr.forEach(s=>s.width=Math.min(s.width,1))}
   }
   if(diff||!arr.some(s=>s.k===m.fit.k))m.fit=fitDefaults();
   m.x=x;m.series=arr;sel=0;tab='curve';closeModal();refresh()
  }catch(e){error(e)}
 }
}
$('import').onclick=importDialog;$('map').onclick=()=>mapDialog();
$('save').onclick=()=>download(new Blob([JSON.stringify({version:2,m,d})],{type:'application/json'}),filename('.cn.json'));
$('open').onclick=()=>$('project').click();
function validateProject(p){
 const fail=()=>{throw Error(tr('无法读取此项目，请使用本工具保存的 .cn.json 文件。'))};
 const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e100&&(v===0||Math.abs(v)>=1e-100);
 if(p?.version!==2||!Array.isArray(p.d?.h)||!Array.isArray(p.d?.r))fail();
 const {h,r}=p.d,z=p.m;
 if(h.length<2||h.length>80||r.length<1||r.length>20000||r.length*h.length>450000||h.some(x=>typeof x!=='string'||x.length>200)||r.some(row=>!Array.isArray(row)||row.length!==h.length||row.some(v=>v!==null&&!numeric(v))))fail();
 const validIndex=k=>Number.isInteger(k)&&k>=0&&k<h.length;
 if(!z||!validIndex(z.x)||!faces.includes(z.face)||!Array.isArray(z.notes)||!Array.isArray(z.series)||z.series.length<1||z.series.length>24||z.notes.length>80)fail();
 function copy(template,obj){
  let out={};
  for(const [k,v] of Object.entries(template)){
   let t=obj[k];
   if(Array.isArray(v))continue;
   if(['max','min','step','dec','anchor'].includes(k)){if(t!==''&&!numeric(t))fail()}
   else if(v===null){if(t!==null&&!numeric(t))fail()}
   else if(typeof v==='object'){out[k]=copy(v,t);continue}
   else if(typeof v!==typeof t||(typeof v==='number'&&!numeric(t))||(typeof v==='string'&&t.length>250))fail();
   if(k==='color'&&!/^#[0-9a-f]{6}$/i.test(t))fail();
   out[k]=t
  }
  return out
 }
 const a=copy(defaults(),{...z,fit:{...fitDefaults(),...z.fit},water:z.water||waterDefaults()});
 const f=a.fit,w=a.water;
 if(!['line','one','two'].includes(f.kind)||f.k!==-1&&!z.series.some(s=>s.k===f.k)||f.size<5||f.size>30||f.width<.1||f.width>8)fail();
 if(w.depth<4||w.depth>48||w.rise<20||w.rise>75||w.opacity<0||w.opacity>100||!['peak','data'].includes(w.order)||!['series','rainbow'].includes(w.palette))fail();
 if(a.w<60||a.w>400||a.h<45||a.h>400||a.minor<0||a.minor>9)fail();
 a.series=z.series.map(s=>{if(!validIndex(s.k)||s.k===z.x||s.err!==-1&&!validIndex(s.err))fail();return copy(series(1,colors[0],0,''),s)});
 a.notes=z.notes.map(s=>copy({text:'',size:12,bold:false,color:'#111111',x:0,y:0,angle:0},s));
 return {m:a,d:{h,r}}
}
$('project').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{if(f.size>18e6)throw Error(tr('项目文件过大'));const state=validateProject(JSON.parse(await f.text()));remember();m=state.m;d=state.d;sel=0;tab='curve';focusNote=-1;zoom=1;refresh();say(tr('已打开项目'))}catch(e){error(e)}finally{e.target.value=''}
};
