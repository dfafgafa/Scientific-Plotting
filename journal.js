const specs={
 acs:{short:'ACS',name:'ACS · JACS / Analytical Chemistry',widths:[84.5,177.8],heights:[61,111],sizes:[8,7,.9,.65],fontMin:4.5,lineMin:.5,limit:660*25.4/72,
 rule:'单栏最多 240 pt（约 84.67 mm），双栏 300–504 pt（约 105.83–177.8 mm），含图注总高最多 660 pt。最终文字至少 4.5 pt，线宽至少 0.5 pt。彩色、灰度、黑白线稿的最低分辨率分别为 300、600、1200 dpi。',
 links:[['JACS · 附录 2','https://researcher-resources.acs.org/publish/author_guidelines?coden=jacsat'],['Analytical Chemistry · 附录 2','https://researcher-resources.acs.org/publish/author_guidelines?coden=ancham']]},
 nature:{face:'Arial',short:'Nature',name:'Nature 主刊 · 终稿',widths:[89,183],heights:[63,112],sizes:[7,6,.8,.6],fontMin:5,fontMax:7,lineMin:.25,lineMax:1,limit:170,
 rule:'图内用无衬线字体，模板采用 Arial。单栏 89 mm，双栏 183 mm，制图指南建议图高不超过 170 mm。普通图中文字 5–7 pt，分图编号用 8 pt 加粗正体小写字母。线宽 0.25–1 pt。优先保留可编辑的矢量文字和线条。',
 links:[['Nature 终稿说明','https://www.nature.com/nature/for-authors/final-submission'],['组合图指南','https://research-figure-guide.nature.com/figures/building-and-exporting-figure-panels/']]},
 rsc:{short:'RSC',name:'RSC · Chemical Science',widths:[83,171],heights:[60,108],sizes:[8,7,.9,.65],limit:233,
 rule:'单栏 83 mm，双栏 171 mm，高度不超过 233 mm。图中文字及数值应清楚易读，本页图表说明未列统一字号和线宽下限。推荐 TIFF ≥600 dpi，也接受 EPS 或 PDF。',
 links:[['Chemical Science 作者指南','https://www.rsc.org/publishing/publish-with-us/publish-a-journal-article/chemical-science']]}
};
function journalFace(key){return Object.hasOwn(specs,key)&&specs[key].face||defaultFace}
function useSpec(key,which){
 const s=specs[key], [labelSize,tickSize,stroke,axisWidth]=s.sizes;
 remember();
 Object.assign(m,{journal:key,w:s.widths[which],h:s.heights[which],face:journalFace(key),labelSize,tickSize,titleSize:labelSize,legendSize:tickSize,bold:false,boldTick:false,axisWidth,titleX:0,titleY:0});
 for(const a of [m.a,m.b]){a.dx=0;a.dy=0}
 for(const c of m.series)Object.assign(c,{width:stroke,size:3.6,eWidth:axisWidth,cap:3.8});
 for(const t of m.notes)t.size=key==='nature'&&/^[a-z]$/.test(t.text)&&t.bold?8:tickSize;
 tab='font';zoom=1;refresh()
}
function specCheck(key,w){
 const s=specs[key],scale=w/m.w,ht=m.h*scale;
 const pts=n=>+(n*scale).toFixed(2);
 const vals=[[tr('轴标题'),m.labelSize],[tr('刻度'),m.tickSize]];
 if(m.legend)vals.push([tr('图例'),m.legendSize]);if(m.title)vals.push([tr('图题'),m.titleSize]);
 m.notes.forEach((t,i)=>{if(!(key==='nature'&&/^[a-z]$/.test(t.text)&&t.bold&&pts(t.size)===8))vals.push([tr('标注 ')+(i+1),t.size])});
 const lines=[[tr('轴线'),m.axisWidth]];
 if(m.tick!=='none')lines.push([tr('刻度线'),m.axisWidth*.88]);
 if(m.grid)lines.push([tr('网格'),.55]);if(m.legendBox)lines.push([tr('图例框'),.6]);
 m.series.forEach((c,i)=>{if(c.show){if(c.type!=='dots')lines.push([tr('曲线 ')+(i+1),c.width]);if(c.err!==-1)lines.push([tr('误差棒 ')+(i+1),c.eWidth]);if(c.type!=='line')lines.push([tr('标记描边 ')+(i+1),Math.min(1,c.size/4)])}});
 const alerts=[];
 for(const [list,lo,hi] of [[vals,s.fontMin,s.fontMax],[lines,s.lineMin,s.lineMax]])for(const [k,v] of list)if(v*scale<lo-1e-8||v*scale>hi+1e-8)alerts.push(k+' '+pts(v)+' pt');
 if(ht>s.limit)alerts.push(tr('高度超限'));
 if(key==='acs'&&w>240*25.4/72&&(w<300*25.4/72||w>504*25.4/72))alerts.push(tr('栏宽超出范围'));
 if(key!=='acs'&&!s.widths.includes(w))alerts.push(tr('宽度与标准栏宽不同'));
 if(key==='nature'&&!['Arial','Helvetica'].includes(m.face))alerts.push(tr('建议用 Arial 或 Helvetica'));
 const note=alerts.length?tr('需要复核：')+alerts.join(uiLang==='en'?', ':'、'):key==='rsc'?tr('请按最终尺寸目视检查清晰度。'):tr('未检出超出以上数值范围的项目。');
 const detail=[...vals,...lines].slice(0,15).map(([k,v])=>k+' '+pts(v)).join(' · ');
 return '<div class="specresult"><b>'+tr('排版后 ')+w+' × '+(+ht.toFixed(2))+' mm · '+(scale*100).toFixed(1)+'%</b><p>'+detail+(uiLang==='en'?' (pt)':'（pt）')+'</p><div style="color:'+(alerts.length?'#a34214':'#166551')+'">'+note+'</div></div>'
}
function journalDialog(){
 const key=Object.hasOwn(specs,m.journal)?m.journal:'acs';
 dialog(tr('期刊规格与缩放检查'),'<p>'+tr('选择目标期刊和排版宽度，先检查现有图形，再决定是否套用预设。')+'</p><label>'+tr('作者指南')+'<select id="publication">'+opt(Object.entries(specs).map(([k,v])=>[k,tr(v.name)]),key)+'</select></label><div id="policy"></div><div class="fields"><label>'+tr('栏宽')+'<select id="column"></select></label><label>'+tr('排版宽度 (mm)')+'<input type="number" id="target" min="5" max="500" step="0.1"></label></div><div id="inspection"></div><p id="proposal"></p><small>'+tr('检查仅覆盖图内选定指标。组合图、图注、字号可读性和最后的投稿文件请另外核对。普通图、ACS 和 RSC 用 Times New Roman。Nature 主刊图内采用无衬线字体 Arial。应用后可以撤销。')+'</small><div class="end"><button id="dismiss">'+tr('保持现状')+'</button><button class="primary" id="use">'+tr('应用期刊预设')+'</button></div>');
 const policy=() =>specs[$('publication').value];
 function inspect(){
  const w=+$('target').value,k=$('publication').value,s=policy(),i=+$('column').value;
  $('inspection').innerHTML=w>=5&&w<=500?specCheck(k,w):tr('请填写 5–500 mm 的排版宽度');
  $('proposal').textContent=tr('软件推荐值 · ')+s.widths[i]+' × '+s.heights[i]+(uiLang==='en'?' mm, ':' mm，')+journalFace(k)+tr('，轴标题 ')+s.sizes[0]+tr(' pt，刻度与图例 ')+s.sizes[1]+tr(' pt，曲线 ')+s.sizes[2]+tr(' pt，轴线 ')+s.sizes[3]+(uiLang==='en'?' pt.':' pt。');
  $('use').textContent=tr('应用 ')+s.widths[i]+tr(' mm 预设')
 }
 function col(){$('target').value=policy().widths[+$('column').value];inspect()}
 function change(){
  let s=policy();
  $('policy').innerHTML='<p>'+tr(s.rule)+'</p><small>'+s.links.map(([t,u])=>'<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+tr(t)+' ↗</a>').join('　')+'</small>';
  $('column').innerHTML=opt([[0,tr('单栏 · ')+s.widths[0]+' mm'],[1,tr('双栏 · ')+s.widths[1]+' mm']],m.w===s.widths[1]?1:0);
  col()
 }
 $('publication').onchange=change;$('column').onchange=col;$('target').oninput=inspect;change();
 $('dismiss').onclick=closeModal;$('use').onclick=()=>{useSpec($('publication').value,+$('column').value);closeModal();say(tr('已应用排版尺寸，仍可调整各项格式'))}
}
$('journal').onclick=journalDialog;
