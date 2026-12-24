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
const textDelimiters=[['auto','自动判断'],['tab','制表符'],['comma','逗号'],['semicolon','分号'],['space','空白字符']];
const commentLine=/^\s*(?:[#%!]|\/\/)/;
const separator={tab:'\t',comma:',',semicolon:';'};
const inputLines=input=>input.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'').split(/\r\n?|\n/);
function splitDataLine(line,key){
 if(key!=='space')return splitCSV(line,separator[key]);
 // Spaces and tabs can be mixed in instrument text exports.
 return (line.trim().match(/"(?:[^"]|"")*"|\S+/g)||[]).map(v=>v.replace(/^"((?:[^"]|"")*)"$/,(m,s)=>s.replaceAll('""','"')))
}
function detectTextLayout(lines,key='auto',offset=0){
 const keys=key==='auto'?['tab','comma','semicolon','space']:[key];
 let best=null;
 for(const kind of keys){
  const check=line=>{try{return splitDataLine(line,kind)}catch{return []}};
  let hits=0,first=-1,wide=0;
  for(let i=offset;i<Math.min(lines.length,offset+2000);i++){
   if(commentLine.test(lines[i]))continue;
   const row=check(lines[i]);
   if(row.filter(v=>asNumber(v)!==null).length<2)continue;
   if(first<0)first=i;
   hits++;wide+=Math.min(80,row.length)
  }
  const score=hits?hits*100+wide/hits:check(lines[offset]||'').length;
  if(!best||score>best.score)best={kind,first,score}
 }
 const start=best.first<0?offset:best.first;
 let header=false;const headerAt=start-1;
 if(headerAt>=offset&&!commentLine.test(lines[headerAt])){
  const a=splitDataLine(lines[start],best.kind);
  let b=[];
  try{b=splitDataLine(lines[headerAt],best.kind)}catch{}
  header=a.length===b.length&&b.some(v=>v&&/[^\d+\-.eE\s]/.test(v));
 }
 return {kind:best.kind,start:header?headerAt:start,header}
}
function parse(input,first,key='auto',start=1,allowComments=false){
 const lines=inputLines(input);
 if(input.length>10000000||lines.length>25000)throw Error(tr('请缩减至 20,000 行、10 MB 以内。'));
 if(!Number.isInteger(start)||start<1||start>lines.length)throw Error(tr('起始行不在文件范围内。'));
 const offset=start-1;
 const kind=key==='auto'?detectTextLayout(lines,'auto',offset).kind:key;
 const rows=[];
 for(let i=offset;i<lines.length;i++){
  if(allowComments&&commentLine.test(lines[i]))continue;
  if(!lines[i].trim()&&!lines[i].includes(separator[kind]||'\t'))continue;
  rows.push({values:splitDataLine(lines[i],kind),line:i+1})
 }
 const width=rows[0]?.values.length||0;
 if(width<2)throw Error(tr('至少需要两列。请核对分隔符和起始行。'));
 if(width>80||rows.length*width>450000)throw Error(tr('需要 2–80 列，最多 45 万个单元格。'));
 const h=rows[0].values.map((s,i)=>first&&s?s.slice(0,90):tr('列 ')+(i+1));
 if(first)rows.shift();
 if(rows.length>20000)throw Error(tr('请缩减至 20,000 行、10 MB 以内。'));
 if(!rows.length)throw Error(tr('没有可用的数据行'));
 let bad=0;const r=rows.map(({values,line})=>{
  if(values.length>width)throw Error(tr('第 ')+line+tr(' 行列数超过表头，请检查分隔符。'));
  return h.map((_,j)=>{const v=asNumber(values[j]||'');if(v===null)bad++;return v})
 });
 return {d:{h,r},bad}
}
function decodeDataText(raw){
 const bytes=new Uint8Array(raw);
 if(bytes[0]===0xff&&bytes[1]===0xfe)return new TextDecoder('utf-16le').decode(raw);
 if(bytes[0]===0xfe&&bytes[1]===0xff)return new TextDecoder('utf-16be').decode(raw);
 if(bytes.includes(0))throw Error(tr('此文件似乎是二进制格式，请从仪器软件导出文本数据。'));
 try{return new TextDecoder('utf-8',{fatal:true}).decode(raw)}
 catch{return new TextDecoder('gb18030').decode(raw)}
}
// Workbooks and selected worksheets are read locally. Formulas are never evaluated.
async function openWorkbook(buf){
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
 const relationships=nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship');
 const sheets=nodes(await xml('xl/workbook.xml'),'sheet').flatMap(sheet=>{
  const rid=sheet.getAttribute('r:id')||Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
  const rel=relationships.find(r=>r.getAttribute('Id')===rid);
  if(!rel?.getAttribute('Type')?.endsWith('/worksheet')||rel.getAttribute('TargetMode')==='External')return [];
  const target=rel.getAttribute('Target');
  if(!target)return [];
  const path=new URL(target,'https://workbook.invalid/xl/workbook.xml');
  if(path.origin!=='https://workbook.invalid')return [];
  return [{name:sheet.getAttribute('name')||'Sheet',path:decodeURIComponent(path.pathname.slice(1))}]
 });
 if(!sheets.length)throw Error(tr('工作簿中没有可读的工作表。'));
 let sharedStrings;
 async function readSheet(index){
  const sheet=sheets[index];
  if(!sheet)throw Error(tr('工作簿中没有可读的工作表。'));
  sharedStrings??=files.has('xl/sharedStrings.xml')?xml('xl/sharedStrings.xml').then(doc=>nodes(doc,'si').map(s=>s.textContent)):Promise.resolve([]);
  const strings=await sharedStrings;
  const sheetPath=sheet.path;
  const rows=[];let width=0;
  for(const row of nodes(await xml(sheetPath),'row')){
   const cells=[];
   for(const c of nodes(row,'c')){
    const ref=c.getAttribute('r')||'',type=c.getAttribute('t');
    const col=(ref.match(/^[A-Z]+/)?.[0]||'').split('').reduce((n,v)=>n*26+v.charCodeAt(0)-64,0)-1;
    let s=nodes(c,'v')[0]?.textContent||'';if(type==='s')s=strings[+s]||'';if(type==='inlineStr')s=c.textContent;
    if(s==='')continue;
    if(col<0||col>=80)throw Error(tr('请把数据放在前 80 列内，或复制区域粘贴。'));
    cells[col]=s.replace(/[\r\n\t]/g,' ');width=Math.max(width,col+1)
   }
   const idx=Number(row.getAttribute('r')||rows.length+1);
   if(!Number.isInteger(idx)||idx<=rows.length||idx>20001||idx*width>450000)throw Error(tr('工作表太大，请复制目标区域。'));
   while(rows.length<idx-1)rows.push([]);rows.push(cells)
  }
  if(rows.length*width>450000)throw Error(tr('工作表太大，请复制目标区域。'));
  const textCell=value=>'"'+value.replaceAll('"','""')+'"';
  return rows.map(row=>Array.from({length:width},(_,i)=>row[i]===undefined?'':textCell(row[i])).join('\t')).join('\n')
 }
 return {sheets,readSheet}
}
function importDialog(){
 const ctrl=(key,label,html,attrs='')=>'<label '+attrs+' for="'+key+'">'+tr(label)+html+'</label>';
 const choose='<div class="row"><button id="browse">'+tr('打开 表格或光谱文件')+'</button><input hidden id="local" type="file" accept=".csv,.tsv,.txt,.xlsx,.asc,.dpt,.xye,.xy,.dat">'+
 '<button class="link" id="current">'+tr('载入当前表格')+'</button></div>';
 const options='<div class="import-options" id="importOptions">'+ctrl('sheetChoice','工作表','<select id="sheetChoice"></select>','id="sheetControl" hidden') +
  ctrl('delimiter','分隔符','<select id="delimiter">'+opt(textDelimiters.map(([key,label])=>[key,tr(label)]),'auto')+'</select>')+
  ctrl('startRow','起始行（含表头）','<input id="startRow" type="number" min="1" step="1" inputmode="numeric" placeholder="'+tr('自动')+'">')+'</div>'+
  '<div class="row"><label class="check"><input type="checkbox" id="first" checked>'+tr('第一行是列名')+'</label><label class="check"><input type="checkbox" id="smart" checked>'+tr('自动识别')+'</label></div>';
 dialog(tr('导入数据'),'<p>'+tr('可导入 XLSX、CSV、TSV、TXT、ASC、DPT、XYE、XY 和文本 DAT，也可粘贴数据。')+'</p>'+choose+options+
 '<details id="rawData" open><summary>'+tr('原始文本 / 粘贴数据')+'</summary><textarea id="paste" spellcheck="false" aria-label="'+tr('表格数据')+'" placeholder="'+tr('在此粘贴数据')+'"></textarea></details>'+
 '<div id="importPreview" aria-label="'+tr('数据预览')+'"></div><small id="desc"></small>'+
 '<div class="end"><button class="primary" id="next">'+tr('下一步 · 设置数据列')+'</button></div>');
 const t=$('paste'),choice=$('sheetChoice'),startBox=$('startRow'),sepBox=$('delimiter'),headers=$('first'),smart=$('smart'),next=$('next');
 let filename='粘贴数据',book=null,sheetName='',job=0,previewTimer,busy=false;
 function setBusy(value){busy=value;next.disabled=value;choice.disabled=value}
 const active=()=>t.isConnected&&$('modal').open;
 function usePlainText(){return /\.(?:xy|dat)$/i.test(filename)}
 function optionsFor(){
  const lines=inputLines(t.value),manualStart=startBox.value!=='';
  const row=manualStart?startBox.valueAsNumber:1;
  const valid=!startBox.validity.badInput&&Number.isInteger(row)&&row>=1&&row<=lines.length;
  const layout=detectTextLayout(lines,sepBox.value,valid?row-1:0);
  const manual=manualStart||sepBox.value!=='auto';
  const first=manualStart?row:layout.start+1;
  return {lines,layout,first,valid,manual}
 }
 function preview(){
  if(!active())return;
  const dest=$('importPreview');
  if(!t.value.trim()){dest.replaceChildren();startBox.placeholder=tr('自动');return}
  const {lines,layout,first,valid}=optionsFor();
  if(!valid){dest.textContent=tr('起始行不在文件范围内。');return}
  startBox.placeholder=String(layout.start+1);
  const rows=lines.slice(first-1,first+6).map((line,j)=>{
   let values;
   try{values=splitDataLine(line,layout.kind)}catch{values=[line]}
   return '<tr><th scope="row">'+(first+j)+'</th>'+values.slice(0,10).map(v=>'<td>'+esc(v.slice(0,100))+'</td>').join('')+(values.length>10?'<td>…</td>':'')+'</tr>'
  }).join('');
  const detected=textDelimiters.find(([k])=>k===layout.kind)?.[1];
  dest.innerHTML='<div class="row"><b>'+tr('数据预览')+'</b><small>'+tr(detected)+' · '+tr('起始行 ')+first+'</small></div><div class="import-grid"><table aria-label="'+tr('数据预览')+'">'+rows+'</table></div>'
 }
 function changePreview(){clearTimeout(previewTimer);previewTimer=setTimeout(preview,120)}
 function put(body,showRaw){
  t.value=body;startBox.value='';sepBox.value='auto';
  const auto=detectTextLayout(inputLines(body),sepBox.value);
  headers.checked=auto.header||auto.start===0&&splitDataLine(inputLines(body)[0],auto.kind).some(v=>v&&asNumber(v)===null);
  smart.checked=!usePlainText();
  $('rawData').open=showRaw;
  $('err').textContent='';
  preview()
 }
 function selectWorkbook(value){
  book=value;const hidden=!value;
  $('sheetControl').hidden=choice.hidden=hidden;choice.innerHTML=hidden?'':opt(book.sheets.map(({name},i)=>[i,name]),0)
 }
 async function readSelected(current){
  const index=Number(choice.value),selected=book.sheets[index];
  sheetName=selected.name;
  // Clear the previous sheet before beginning the read. Failed sheets cannot reuse stale rows.
  t.value='';preview();
  const body=await book.readSheet(index);
  if(active()&&job===current){put(body,false);$('desc').textContent=filename+' · '+sheetName+' · '+tr('XLSX 读取已保存的单元格值，不执行公式。')}
 }
 t.focus();$('browse').onclick=()=>$('local').click();
 for(const control of [t,startBox,sepBox,headers,smart])control.addEventListener('input',changePreview);
 t.addEventListener('input',()=>{
  if(book){job++;selectWorkbook(null);sheetName='';setBusy(false)}
  if(!t.value.trim())$('err').textContent=''
 });
 $('current').onclick=()=>{
  job++;selectWorkbook(null);sheetName='';filename=m.source;setBusy(false);
  put([d.h,...d.r].map(row=>row.map(v=>v===null?'':'"'+String(v).replaceAll('"','""')+'"').join('\t')).join('\n'),true);
  headers.checked=true;smart.checked=false;$('desc').textContent=sourceDisplayName()
 };
 $('local').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const current=++job;
  selectWorkbook(null);sheetName='';filename=file.name.slice(0,120);
  t.value='';$('desc').textContent=filename;$('err').textContent='';preview();setBusy(true);
  try{
   if(file.size>10000000)throw Error(tr('文件超过 10 MB，请选取部分数据。'));
   const raw=await file.arrayBuffer();
   if(!active()||job!==current)return;
   if(/\.xlsx$/i.test(filename)){
    const opened=await openWorkbook(raw);
    if(!active()||job!==current)return;
    selectWorkbook(opened);await readSelected(current)
   }else put(decodeDataText(raw),false)
  }catch(ex){if(active()&&job===current)error(ex)}
  finally{e.target.value='';if(active()&&job===current)setBusy(false)}
 };
 choice.onchange=async()=>{
  const current=++job;
  setBusy(true);$('err').textContent='';
  try{await readSelected(current)}
  catch(ex){if(active()&&job===current)error(ex)}
  finally{if(active()&&job===current)setBusy(false)}
 };
 next.onclick=()=>{
  if(busy)return;
  try{
   const {first,layout,valid,manual}=optionsFor();
   if(!valid)throw Error(tr('起始行不在文件范围内。'));
   const name=sheetName?filename+' · '+sheetName:filename;
   // Instrument detection is preserved unless the user explicitly chooses a layout.
   if(smart.checked&&!manual){
    const scans=spectroscopy(t.value,filename,headers.checked);
    if(scans.length)return showScan(scans,name)
   }
   const data=parse(t.value,headers.checked,layout.kind,first,usePlainText());
   mapDialog(data.d,name,true,data.bad)
  }catch(e){error(e)}
 }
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
    m={...f,source:name,name:name.replace(/\.[a-z0-9]+(?= · |$)/i,'')||tr('新图形')};d=data;focusNote=-1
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
