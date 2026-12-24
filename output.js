// PNG physical resolution (pHYs) in pixels per metre.
function withDpi(bytes,dpi){
 const chunk=new Uint8Array(21),v=new DataView(chunk.buffer);
 v.setUint32(0,9);chunk.set([112,72,89,115],4);
 v.setUint32(8,Math.round(dpi/.0254));v.setUint32(12,Math.round(dpi/.0254));chunk[16]=1;
 let crc=0xffffffff;
 for(const byte of chunk.slice(4,17)){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 v.setUint32(17,(crc^0xffffffff)>>>0);
 const input=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parts=[bytes.slice(0,8)];
 for(let p=8;p<bytes.length;){
  const len=input.getUint32(p)+12,kind=String.fromCharCode(...bytes.slice(p+4,p+8));
  if(kind!=='pHYs')parts.push(bytes.slice(p,p+len));if(kind==='IHDR')parts.push(chunk);p+=len
 }
 return new Blob(parts,{type:'image/png'})
}
function tiffRGB(ctx,w,h,dpi){
 const offset=192,head=new Uint8Array(offset),v=new DataView(head.buffer);
 const short=(p,x)=>v.setUint16(p,x,true),long=(p,x)=>v.setUint32(p,x,true);
 short(0,0x4949);short(2,42);long(4,8);short(8,13);
 const tags=[[256,4,w],[257,4,h],[258,3,172,3],[259,3,1],[262,3,2],[273,4,offset],[277,3,3],[278,4,h],[279,4,w*h*3],[282,5,180],[283,5,180],[284,3,1],[296,3,2]];
 tags.forEach(([tag,t,value,n],i)=>{const p=10+i*12;short(p,tag);short(p+2,t);long(p+4,n||1);long(p+8,value)});
 short(172,8);short(174,8);short(176,8);long(180,dpi);long(184,1);
 const parts=[head];
 for(let row=0;row<h;row+=128){
  const count=w*Math.min(128,h-row),bytes=new Uint8Array(count*3),rgba=ctx.getImageData(0,row,w,count/w).data;
  for(let i=0,j=0;i<count*4;i+=4){bytes[j++]=rgba[i];bytes[j++]=rgba[i+1];bytes[j++]=rgba[i+2]}
  parts.push(bytes)
 }
 return new Blob(parts,{type:'image/tiff'})
}
function printPlot(){
 const st=document.createElement('style');
 st.textContent='@page{size:'+m.w+'mm '+m.h+'mm;margin:0}@media print{#sheet svg{width:'+m.w+'mm!important;height:'+m.h+'mm!important}}';
 document.head.appendChild(st);
 window.addEventListener('afterprint',()=>st.remove(),{once:true});
 window.print()
}
async function raster(svg,dpi,asTiff=false){
 const w=Math.round(m.w*dpi/25.4),h=Math.round(m.h*dpi/25.4);
 if(w*h>46000000||Math.max(w,h)>15000)throw Error(tr('像素过多，请减小画布或降低分辨率。'));
 const source=svg.replace(/width="[^"]+mm" height="[^"]+mm"/,'width="'+w+'" height="'+h+'"');
 const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));
 try{
  let img=new Image();img.src=url;await img.decode();
  let c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
  if(asTiff){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)}
  ctx.drawImage(img,0,0,w,h);
  if(asTiff)return tiffRGB(ctx,w,h,dpi);
  const b=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
  if(!b)throw Error(tr('导出失败，请调低分辨率。'));
  return withDpi(new Uint8Array(await b.arrayBuffer()),dpi)
 }finally{URL.revokeObjectURL(url)}
}
function exportDialog(){
 if(!svgText)return say(tr('请先修正图形参数'));
 dialog(tr('导出图片'),'<p>'+tr('SVG 保留文字与线条。TIFF 为白底 RGB 无压缩。PDF 通过浏览器打印，选择“另存为 PDF”，关闭页眉页脚，使用原始尺寸并复查纸张大小。')+'</p>'+
 pair('<label>'+tr('文件类型')+'<select id="format">'+opt(['PNG','SVG','TIFF','PDF'],m.journal==='rsc'?'TIFF':m.journal==='nature'?'SVG':'PNG')+'</select></label>','<label>'+tr('分辨率')+'<select id="dpi">'+opt([150,300,600,1200].map(n=>[n,n+' dpi']),600)+'</select></label>')+
 '<div class="sub" id="pixels"></div><div class="end"><button id="make" class="primary">'+tr('保存图片')+'</button></div>');
 if(figureView().review.some(item=>item.pending)){
  $('pixels').insertAdjacentHTML('beforebegin','<button id="reviewLabels" class="link">'+tr('有临时英文标签，请在导出前核对。')+' '+tr('检查图内英文')+' →</button>');
  $('reviewLabels').onclick=labelDialog
 }
 const update=()=>{let f=$('format').value,png=['PNG','TIFF'].includes(f),dpi=+$('dpi').value;$('dpi').disabled=!png;$('pixels').textContent=m.w+' × '+m.h+' mm · '+(png?Math.round(m.w*dpi/25.4)+' × '+Math.round(m.h*dpi/25.4)+' px':f==='PDF'?tr('浏览器打印'):tr('矢量图'))+(m.transparent&&['SVG','PNG'].includes(f)?tr(' · 透明背景'):tr(' · 白底'));$('make').textContent=f==='PDF'?tr('打开打印预览'):tr('保存图片')};
 $('dpi').onchange=$('format').onchange=update;update();
 $('make').onclick=async e=>{
  const b=e.target;b.disabled=true;
  try{
   if($('format').value==='PDF'){closeModal();printPlot();return}
   if($('format').value==='TIFF')download(await raster(svgText,+$('dpi').value,true),filename('.tif'));
   else if($('format').value==='PNG')download(await raster(svgText,+$('dpi').value),filename('.png'));
   else download(new Blob([svgText],{type:'image/svg+xml;charset=utf-8'}),filename('.svg'));
   closeModal();say(tr('已生成图片'))
  }catch(ex){error(ex)}finally{b.disabled=false}
 }
}
$('export').onclick=exportDialog;
function originName(value,fallback){
 return String(value).replace(/[^a-zA-Z0-9 \u4e00-\u9fff.,_+\-()[\]°μλ]/g,' ').trim().slice(0,60)||fallback
}
function originScript(m=figureView()){
 const shown=m.series.filter(s=>s.show),cols=[m.x,...shown.map(s=>s.k)];
 if(!shown.length)throw Error(tr('请选择待导出的曲线'));
 const script=['newbook sheet:=1;','wks.nCols='+cols.length+';'];
 for(const [j,k] of cols.entries()){
  const c=j+1;
  script.push('wks.col'+c+'.lname$="'+originName(j===0?m.a.title:shown[j-1].name,'Col '+c)+'";');
  for(let i=0;i<d.r.length;){
   if(d.r[i][k]===null){i++;continue}
   const start=i,chunk=[];
   while(i<d.r.length&&chunk.length<32&&d.r[i][k]!==null)chunk.push(String(d.r[i++][k]));
   if(chunk.length===1)script.push('col('+c+')['+i+']='+chunk[0]+';');
   else script.push('range cnTmpData='+c+'['+(start+1)+':'+i+'];','cnTmpData={'+chunk.join(',')+'};')
  }
 }
 const type={line:200,dots:201,both:202}[shown[0].type]||200;
 script.push('plotxy iy:=(1,'+(cols.length===2?'2':'2:'+cols.length)+') plot:='+type+';',
 'label -xb "'+originName(m.a.title,'X')+'";','label -yl "'+originName(m.b.title,'Y')+'";',
 'xb.fsize='+m.labelSize+';','yl.fsize='+m.labelSize+';','layer.x.label.pt='+m.tickSize+';','layer.y.label.pt='+m.tickSize+';','legend -r;','legend.fsize='+m.legendSize+';');
 if(shown.length>1)script.push('layer -gu;');
 shown.forEach((s,i)=>{
  const rgb=s.color.slice(1).match(/../g).map(t=>parseInt(t,16)).join(',');
  script.push('layer.plot='+(i+1)+';','set %C -c color('+rgb+');');
  if(type!==201)script.push('set %C -w '+Math.round(s.width*500)+';')
 });
 for(const [a,k] of [[m.a,'x'],[m.b,'y']]){
  if(!a.log&&!a.reverse){
   if(a.min!=='')script.push('layer.'+k+'.from='+a.min+';');
   if(a.max!=='')script.push('layer.'+k+'.to='+a.max+';');
   if(a.step!=='')script.push('layer.'+k+'.inc='+a.step+';')
  }
 }
 if(faces.includes(m.face))for(const obj of ['xb','yl','layer.x.label','layer.y.label','legend'])script.push(obj+'.font=font('+m.face+');');
 return script.join('\r\n')
}
function tsv(){
 const shown=m.series.filter(s=>s.show),idx=[m.x];for(const s of shown){idx.push(s.k);if(s.err>=0)idx.push(s.err)}
 return [idx.map(i=>originName(d.h[i],'Column '+(i+1)).replace(/^[=+\-@]/,"'$&")),...d.r.map(r=>idx.map(i=>r[i]))].map(r=>r.join('\t')).join('\r\n')
}
function originDialog(){
 if(!m.series.some(s=>s.show))return say(tr('请显示至少一个数据系列'));
 dialog(tr('在 Origin 中继续编辑'),'<p>'+tr('复制下方 LabTalk 脚本，在 Origin 中打开「窗口 → 脚本窗口」（Window → Script Window），粘贴后选中本次粘贴的全部命令，按 Enter 执行。建议先保存当前工程。')+'</p><p>'+tr('新建工作簿和图形，传入可见系列的 X、Y 值、简化名称、配色、字号和基础线宽。使用首条曲线的图型。误差列请用 TSV 转移；图幅、标注、线型、对数轴和反向轴等需在 Origin 里另调。')+'</p><textarea id="scriptBox" readonly spellcheck="false" aria-label="'+tr('生成的 Origin 脚本')+'"></textarea><small>'+tr('含实际数据，请只在本机使用。特殊字符会简化；长脚本也可以下载保存后再打开。')+'</small><div class="end"><button id="tsv">'+tr('数据 TSV')+'</button><button id="ogs">'+tr('保存 .ogs')+'</button><button id="copy" class="primary">'+tr('复制绘图脚本')+'</button></div>');
 const box=$('scriptBox');box.value=originScript();
 $('tsv').onclick=()=>download(new Blob(['\uFEFF'+tsv()],{type:'text/tab-separated-values;charset=utf-8'}),filename('.tsv'));
 $('ogs').onclick=()=>download(new Blob(['\uFEFF[Main]\r\n'+originScript()+'\r\n'],{type:'text/plain;charset=utf-8'}),filename('.ogs'));
 $('copy').onclick=async()=>{
  box.focus();box.select();
  try{if(navigator.clipboard)await navigator.clipboard.writeText(box.value);else if(!document.execCommand('copy'))throw Error();$('copy').textContent=tr('已复制')}
  catch{$('err').textContent=tr('已选中脚本，请按 Ctrl+C 手动复制。')}
 }
}
$('origin').onclick=originDialog;
setupLanguage();
refresh();
