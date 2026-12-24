// Data detection is local. A header describes a measured quantity, never its chemistry.
const ink=i=>[...colors,'#1495b6','#854727','#c5468d','#55831f','#454370','#ba8217','#00978d','#823434','#6578bf','#a85221','#177144','#7327a0','#843955','#cb772c','#305069','#4d7533'][i%24];
function spectroscopy(body,name,first){
 if(body.length>1e7)throw Error(tr('文件过大'));
 const lines=body.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
 if(lines.length>25000)throw Error(tr('文件超过 25,000 行，请先选取数据区。'));
 const split=(s,sep)=>sep===' '?s.trim().split(/\s+/):splitCSV(s,sep);
 let sep,weight=0;
 for(const c of ['\t',',',';',' ']){
  let score=0;
  for(let i=0;i<lines.length;i+=Math.max(1,Math.floor(lines.length/1200))){
   const s=lines[i];if(!s.includes(c))continue;
   let row;try{row=split(s,c)}catch{continue}
   if(row.length>1&&row.slice(0,80).filter(v=>asNumber(v)!==null).length>=2)score++
  }
  if(score>weight){weight=score;sep=c}
 }
 if(!sep)return [];
 const rows=lines.map(s=>{try{return split(s,sep)}catch{return []}});
 if(rows.some(r=>r.length>500))throw Error(tr('列数过多，请按区域导入。'));
 const num=(r,k)=>asNumber(r?.[k]??''),present=(i,j)=>num(rows[i],j)!==null;
 const scans=[],meta=lines.slice(0,60).join('\n'),ir=/#DATA/i.test(meta)&&/cm-1/i.test(meta)||/\.dpt$/i.test(name),
 xrd=/Profile Data Ascii Dump \(XRD\)/i.test(meta)||/\.xye$/i.test(name),
 tm=/Xaxis,\s*Time\s*\(ns\)/i.test(meta),fl=/Type,\s*(?:Excitation|Emission) Scan/i.test(meta),
 wave=s=>/波长|wavelength|^λ/i.test(s||''),unit=s=>/^abs(?:orbance)?$|吸光度/i.test(s)?'Absorbance':/^(%R|R%|reflectance)|反射率/i.test(s)?'Reflectance (%)':/^(%T|T%|transmittance)|透过率|透射率/i.test(s)?'Transmittance (%)':s;
 function add(title,x,y,names,r,info,extra={}){
  if(!r.length||!names.length||r.length>20000||names.length>79||r.length*(names.length+1)>450000)return;
  const h=[x,...names].map(t=>String(t).slice(0,120)),bad=r.reduce((a,row)=>a+row.filter(t=>t===null).length,0);
  const hits=y==='Absorbance'?r.reduce((a,row)=>a+row.slice(1).filter(v=>v===10).length,0):0;
  let note=info+' · '+r.length+tr(' 行 × ')+names.length+tr(' 条曲线');
  if(hits)note+=tr('。有 ')+hits+tr(' 个 Abs 恰为 10，建议核对仪器量程，原值保留');
  scans.push({title,d:{h,r},bad,info:note,x,y,...extra})
 }
 // Find pairs under repeated wavelength / response headers. Never share mismatched x grids.
 let header=rows.findIndex(row=>row.some((s,i)=>wave(s)&&row[i+1]&&unit(row[i+1])!==row[i+1]||wave(s)&&/^Absorbance$/i.test(row[i+1])));
 if(header>=0){
  const head=rows[header],tags=rows[header-1]||[],packs=[],used=new Set();
  for(let k=0;k<head.length-1;k++){
   if(!wave(head[k])||!head[k+1])continue;
   let a=header+1;while(a<rows.length&&!present(a,k)&&a<header+5)a++;
   let b=a;while(present(b,k)||present(b,k+1))b++;
   if(b-a<2)continue;
   let X=rows.slice(a,b).map(z=>num(z,k)),Y=rows.slice(a,b).map(z=>num(z,k+1));
   const y=unit(head[k+1]),x=/nm|纳米/i.test(head[k])?'Wavelength (nm)':head[k];
   let g=packs.find(t=>t.y===y&&t.x===x&&t.X.length===X.length&&X.every((v,i)=>v===t.X[i]));
   if(!g){g={a,b,x,y,X,ys:[],names:[]};packs.push(g)}
   g.names.push(tags[k]||tags[k+1]||(head.length<=3?name.replace(/\.[^.]+$/,''):'Y '+(k+2)));g.ys.push(Y);used.add(k);used.add(k+1);k++
  }
  for(const g of packs){
   const rest=rows[g.a].map((v,k)=>!used.has(k)&&asNumber(v)!==null?k+1:null).filter(Boolean);
   let info=(uiLang==='en'?'Rows ':'第 ')+(g.a+1)+'–'+g.b+tr(' 行 · ')+g.x+' → '+g.y+(g.names.length>1?tr(' · 已逐点核对 X'):'');
   if(lines.slice(g.b).some(t=>t.trim()))info+=tr('。后续非连续区未并入');
   if(rest.length)info+=tr('。第 ')+rest.join(uiLang==='en'?', ':'、')+tr(' 列缺少配对表头，未选入');
   if(packs.length>1)info+=tr('。不同波长网格或单位分别列出');
   const groups=Object.create(null);
   g.names.forEach((s,i)=>{const m=s.match(/^([^\d]+?)\s*\d+$/);if(m)(groups[m[1]]??=[]).push(i+1)});
   const choices=Object.entries(groups).filter(([_,a])=>a.length>1).sort((a,b)=>b[1].length-a[1].length);
   const pick=choices[0]?.[1]||g.names.map((_,j)=>j+1).filter(k=>g.names.length===1||!/基线|baseline/i.test(g.names[k-1]));
   add(tr('光谱 · ')+g.y+' · '+g.names[0]+tr(' 等 ')+g.names.length+tr(' 组'),g.x,g.y,g.names,g.X.map((v,i)=>[v,...g.ys.map(y=>y[i])]),info,{pick:pick.slice(0,24),choices})
  }
  if(scans.length)return scans
 }
 // Many lab worksheets have interleaved pairs, with only a sample name above each X.
 // Require regular, monotonic grids. Keep experiments with different physical axes separate.
 const irBook=/红外|FT[-_ ]?IR/i.test(name),xrdBook=/XRD/i.test(name),flBook=/激发|发射|荧光|离子识别|水Vs湖水|实物检测数据/i.test(name),ltBook=/寿命|衰减/i.test(name);
 if(!ir&&!tm&&!fl&&!xrd&&rows.length>5&&first){
  const pairs=[],consumed=new Set(),h=rows[0];
  for(let k=0;k<Math.min(79,rows[1].length-1);k++){
   if(!present(1,k)||!present(1,k+1)||!present(2,k))continue;
   const step=num(rows[2],k)-num(rows[1],k);
   if(!step)continue;
   let b=2;while(present(b,k)&&Math.abs(num(rows[b],k)-num(rows[b-1],k)-step)<=Math.max(.00003,Math.abs(step)*.001))b++;
   if(b<6)continue;
   const X=rows.slice(1,b).map(row=>num(row,k)),Y=rows.slice(1,b).map(row=>num(row,k+1));
   if(Y.filter(v=>v!==null).length<4)continue;
   let label=h[k]||h[k+1]||tr('列 ')+(k+2),kind='';
   if(flBook&&!ltBook){
    kind=/激发/.test(label)?tr('激发'):/发射/.test(label)?tr('发射'):'';
    if(kind===tr('激发')&&h[k-1]&&present(1,k-1))label=h[k-1]+tr(' · 激发');
    if(kind===tr('发射')&&h[k-2]&&/激发/.test(h[k-1]))label=h[k-2]+tr(' · 发射')
   }
   pairs.push({k,X,Y,label,kind});consumed.add(k);consumed.add(k+1);k++
  }
  const unpaired=rows[1].some((v,k)=>asNumber(v)!==null&&!consumed.has(k));
  if(pairs.length>=2&&!unpaired&&!pairs.some(t=>!h[t.k]&&h[t.k+1]&&!flBook)){
   const grouped=[];
   for(let pair of pairs){
    let bucket=grouped.find(t=>t[0].kind===pair.kind&&t[0].X.length===pair.X.length&&t[0].X.every((x,i)=>pair.X[i]===x));
    if(bucket)bucket.push(pair);else grouped.push([pair])
   }
   for(let a of grouped){
    const {X,label,kind}=a[0];
    let x=irBook?'Wavenumber (cm⁻¹)':xrdBook?'2θ (°)':ltBook?'Time (source units)':flBook?'Wavelength (nm)':'X';
    let y=irBook?'IR signal (raw)':xrdBook||flBook||ltBook?'Intensity (a.u.)':'Y';
    let info=tr('配对原始列 ')+a.map(t=>(t.k+1)+'–'+(t.k+2)).join(uiLang==='en'?', ':'、')+tr('，第 2–')+(X.length+1)+tr(' 行。仅合并 X 逐点相同的列，请核对单位');
    if(a.some((p,i)=>a.slice(i+1).some(t=>p.Y.every((v,j)=>v===t.Y[j]))))info+=tr('。发现完全相同的 Y 列');
    add((kind||tr('配对光谱'))+' · '+label+' · '+X.length+tr(' 行'),x,y,a.map(t=>t.label),X.map((v,i)=>[v,...a.map(t=>t.Y[i])]),info,{reverse:irBook})
   }
   return scans
  }
 }
 // Read horizontal X and Y series when the first column contains axis labels.
 for(let i=0;i<Math.min(rows.length,20);i++){
  if(!/^(?:波长|wavelength|λ|time|时间|wavenumber|波数|浓度|concentration|x$)/i.test(rows[i][0])||!present(i,1)||!present(i,2))continue;
  let end=1;while(present(i,end))end++;
  let j=i+1;while(j<rows.length&&rows[j][0]&&!present(j,0)&&present(j,1)&&j-i<=24)j++;
  if(j<=i+1)continue;
  const labels=rows.slice(i+1,j).map(r=>r[0]);
  add(tr('横排数据 · 第 ')+(i+1)+(uiLang==='en'?'':' 行'),rows[i][0],labels.length===1?unit(labels[0]):'',labels,
   Array.from({length:end-1},(_,k)=>rows.slice(i,j).map(r=>num(r,k+1))),tr('横排 · 第 ')+(i+1)+'–'+j+tr(' 行，按列读取'));
  return scans
 }
 // Transposed concentration / intensity / I0/I rows can coexist with wavelength columns.
 let peakSummary=null;
 for(let j=0;j<Math.min(10,rows.length-2);j++){
  rows[j].forEach((label,k)=>{
   if(!/^(?:mM|[uµμ]M|M|nM)$/i.test(label)||!/I|强度/i.test(rows[j+1]?.[k]))return;
   const points=[];for(let l=k+1;present(j,l)&&present(j+1,l);l++)points.push([num(rows[j],l),num(rows[j+1],l),num(rows[j+2],l)]);
   const zero=points.find(p=>p[0]===0);
   if(!zero||points.length<3||!points.every(p=>p[1]&&p[2]!==null&&Math.abs(zero[1]/p[1]-p[2])<1e-5*Math.max(1,Math.abs(p[2]))))return;
   const unitLabel=label.replace(/^[uµμ]m$/i,'μM');
   const peak=parseFloat(rows[j+1][k]),at=rows.find(row=>num(row,0)===peak);
   let warn='';
   if(at&&points.length<k&&points.every((p,l)=>num(at,l+1)!==null)){
    const diff=points.filter((p,l)=>Math.abs(p[1]-num(at,l+1))>1e-5*Math.abs(p[1])).length;
    if(!peakSummary)peakSummary={points,unitLabel};
    warn=tr('。与左侧 ')+peak+tr(' nm 同序强度比对有 ')+diff+tr(' 处差异，需核对批次与零浓度列')
   }
   add(tr('横排 · Stern–Volmer · 第 ')+(k+1)+tr(' 列起'),'Concentration ('+unitLabel+')','I₀/I',['I₀/I'],points.map(([x,_,y])=>[x,y]),(uiLang==='en'?'Rows ':'第 ')+(j+1)+'–'+(j+3)+tr(' 行 · 本区比值与零浓度强度一致')+warn,{dots:true})
  })
 }
 let runs=[];
 for(let k=0;k<Math.min(79,Math.max(...rows.map(r=>r.length))-1);k++){
  for(let i=0;i<rows.length;){
   if(!present(i,k)||!present(i,k+1)){i++;continue}
   let a=i;while(i<rows.length&&present(i,k))i++;
   if(i-a<3||runs.some(t=>k<=t.last&&Math.min(i,t.b)-Math.max(a,t.a)>0.7*(t.b-t.a)))continue;
   let end=k+1;
   while(end<79&&!xrd&&[a,a+1,a+2].some(j=>present(j,end+1))&&[i-1,i-2,i-3].some(j=>present(j,end+1))){
    const next=end+1;
    if(i-a>=6&&present(a,next+1)&&num(rows[a],k)!==num(rows[i-1],k)&&
     [a,a+1,a+2,i-1].every(j=>num(rows[j],k)===num(rows[j],next))&&
     rows.slice(a,i).every(row=>num(row,k)===num(row,next)))break;
    end++
   }
   runs.push({a,b:i,k,last:end})
  }
 }
 runs.sort((a,b)=>(b.b-b.a)-(a.b-a.a));
 for(let {a,b,k,last} of runs.slice(0,16)){
  if(b-a<(peakSummary?10:4)&&runs[0].b-runs[0].a>20)continue;
  let head=first?rows[a-1]||[]:[];
  if(first&&a===0&&!ir&&!xrd&&!fl&&!tm&&rows[0].every(z=>z!==''&&asNumber(z)!==null)){head=rows[0];a++}
  let x=ir?'Wavenumber (cm⁻¹)':xrd?'2θ (°)':tm?'Time (ns)':fl?'Wavelength (nm)':head[k]||tr('列 ')+(k+1);
  let y=ir?(/%T/i.test(meta)?'Transmittance (%)':'IR signal (raw)'):xrd?'Intensity (a.u.)':tm||fl?'Counts':'';
  const measured=ir||xrd||tm||fl, cols=[];
  for(let i=k+1;i<=last;i++)cols.push(i);
  let names=cols.map(j=>measured&&cols.length===1?name.replace(/\.[^.]+$/,''):head[j]||tr('列 ')+(j+1));
  if(!measured&&b-a>=10&&(irBook||xrdBook||flBook||ltBook)){
   const hdr=head[k]||'';
   let isTime=ltBook||/寿命|衰减/.test(hdr);
   x=irBook?'Wavenumber (cm⁻¹)':xrdBook?'2θ (°)':isTime?'Time (source units)':'Wavelength (nm)';
   y=irBook?'IR signal (raw)':'Intensity (a.u.)';
   if(names.length===1)names[0]=hdr||name.replace(/\.[^.]+$/,'')
  }
  if(k===0&&peakSummary&&cols.length>=peakSummary.points.length){
   x='Wavelength (nm)';y='Intensity (a.u.)';
   names=cols.map((j,t)=>t<peakSummary.points.length?peakSummary.points[t][0]+' '+peakSummary.unitLabel:tr('待核对列 ')+(j+1))
  }
  if(!y&&names.length===1)y=unit(names[0]);
  const table=rows.slice(a,b).map(row=>[num(row,k),...cols.map(j=>num(row,j))]);
  let info=(uiLang==='en'?'Rows ':'第 ')+(a+1)+'–'+b+tr(' 行 · 原始第 ')+(k+1)+'–'+(last+1)+(uiLang==='en'?'':' 列')+(ir?tr(' · 红外，波数从高到低'):xrd?tr(' · 衍射强度，未指定误差列'):tm?tr(' · 时间扫描'):fl?tr(' · 荧光扫描'):tr(' · 请核对量纲'));
  if(a===1&&b===rows.length&&!measured&&!scans.length&&k===0&&last===rows[0].length-1&&!wave(x)&&y===(names.length===1?names[0]:''))return [];
  add(tr('数据区 · ')+x+tr(' · 第 ')+(a+1)+tr(' 行起 · 第 ')+(k+1)+(uiLang==='en'?'':' 列'),x,y,names,table,info,{reverse:ir||irBook,pick:k===0&&peakSummary?cols.slice(0,peakSummary.points.length):undefined})
 }
 return scans
}
function showScan(groups,name,i=0){
 const g=groups[i];mapDialog(g.d,name,true,g.bad,g);
 const p=q('#content p');
 p.insertAdjacentHTML('beforebegin','<div class="detect">'+(groups.length>1?'<select id="region">'+opt(groups.map((t,k)=>[k,t.title]),i)+'</select>':'')+'<b>'+tr('自动识别')+'</b>　'+esc(g.info)+'<div class="row" id="shortcuts"></div></div>');
 if($('region'))$('region').onchange=e=>showScan(groups,name,+e.target.value);
 function add(s,fn){const b=document.createElement('button');b.textContent=s;b.className='link';b.onclick=()=>qa('#mapping input').forEach((c,j)=>c.checked=fn(+c.value,j));$('shortcuts').append(b)}
 for(const [key,set] of (g.choices||[]))add(key+tr(' 组 (')+set.length+')',k=>set.includes(k));
 add(tr('全选（最多 24 条）'),(_,j)=>j<24);add(tr('清空'),()=>false)
}

