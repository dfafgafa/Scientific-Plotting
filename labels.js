// Scientific labels are independent of the UI locale. Do not modify the user's table.
const labelTerms={
 '红外':'IR','紫外':'UV','激发光':'Excitation','波长':'Wavelength','激发波长':'Excitation wavelength','发射波长':'Emission wavelength',
 '波数':'Wavenumber','频率':'Frequency','能量':'Energy','时间':'Time','寿命':'Lifetime',
 '衰减时间':'Decay time','荧光寿命':'Fluorescence lifetime','延迟时间':'Delay time',
 '温度':'Temperature','浓度':'Concentration','质量浓度':'Mass concentration','体积':'Volume',
 '强度':'Intensity','荧光强度':'Fluorescence intensity','相对荧光强度':'Relative fluorescence intensity',
 '发光强度':'Luminescence intensity','发射强度':'Emission intensity','相对强度':'Relative intensity',
 '归一化强度':'Normalized intensity','归一化荧光强度':'Normalized fluorescence intensity',
 '透过率':'Transmittance','透射率':'Transmittance','透光率':'Transmittance','反射率':'Reflectance',
 '吸光度':'Absorbance','吸收强度':'Absorption intensity','衍射强度':'Diffraction intensity',
 '衍射角':'Diffraction angle','计数':'Counts','光子计数':'Photon counts','响应':'Response',
 '激发':'Excitation','发射':'Emission','激发光谱':'Excitation spectrum','发射光谱':'Emission spectrum',
 '吸收光谱':'Absorption spectrum','吸收光谱对比':'Absorption spectra','红外光谱':'IR spectrum',
 '荧光光谱':'Fluorescence spectrum','荧光衰减':'Fluorescence decay','衰减曲线':'Decay curve',
 '基线':'Baseline','空白':'Blank','空白组':'Blank','空白对照':'Blank control','对照':'Control',
 '对照组':'Control','实验组':'Experimental group','处理组':'Treatment','样品':'Sample','样本':'Sample',
 '实测值':'Measured','实验值':'Measured','拟合值':'Fitted','拟合曲线':'Fitted curve','标注':'Label',
 '标准差':'Standard deviation','平均值':'Mean','值':'Value','电流':'Current','电压':'Voltage',
 '电位':'Potential','质量':'Mass','长度':'Length','距离':'Distance','粒径':'Particle size','应力':'Stress',
 '应变':'Strain','列':'Column','纳米':'nm','微米':'µm','毫米':'mm','厘米':'cm','米':'m',
 '纳秒':'ns','微秒':'µs','毫秒':'ms','秒':'s','分钟':'min','小时':'h','摄氏度':'°C',
 '任意单位':'a.u.','相对单位':'a.u.','次':'cycles'
};
const han=/\p{Script=Han}/u;
function translatedLabel(raw){
 if(!han.test(raw))return raw;
 const text=raw.replace(/[（），：％]/g,c=>({'（':'(', '）':')','，':',','：':':','％':'%'})[c])
  .replace(/(样品|样本|列)(?=[A-Za-z0-9])/g,'$1 ')
  .replace(/\p{Script=Han}+/gu,word=>Object.hasOwn(labelTerms,word)?labelTerms[word]:word)
  .replace(/([a-zA-Z])\(/g,'$1 (').replace(/\bcm(?:\^?[-−]1)\b/g,'cm⁻¹')
  .replace(/^(Transmittance|Reflectance|Strain)\s*%$/,'$1 (%)');
 return han.test(text)?null:text
}
function figureLabel(raw,fallback){
 const unit=raw.match(/[（(]([^()（）]+)[)）]\s*$/)?.[1];
 const suffix=unit?translatedLabel(unit):'';
 return translatedLabel(raw)??(fallback+(suffix?' ('+suffix+')':''))
}
function figureView(){
 const review=[];
 function label(key,raw,fallback,caption){
  const text=figureLabel(raw,fallback);
  review.push({key,raw,text,caption,pending:translatedLabel(raw)===null});
  return text
 }
 const title=label('title',m.title,'Figure',tr('图题'));
 const a={...m.a,title:label('a.title',m.a.title,'X',tr('X 轴标题'))};
 const b={...m.b,title:label('b.title',m.b.title,'Y',tr('Y 轴标题'))};
 const used=new Set(m.series.map(s=>translatedLabel(s.name)).filter(Boolean));
 const series=m.series.map((s,i)=>{
  let number=i+1;
  while(used.has('Sample '+number))number++;
  const fallback='Sample '+number;
  const name=label('series.'+i+'.name',s.name,fallback,tr('系列 ')+(i+1));
  used.add(name);
  return {...s,name}
 });
 const notes=m.notes.map((t,i)=>({...t,text:label('notes.'+i+'.text',t.text,'Label '+(i+1),tr('标注 ')+(i+1))}));
 return {...m,name:figureLabel(m.name,'Scientific figure'),title,a,b,series,notes,review}
}
function updateLabelButton(view){
 const pending=view.review.filter(item=>item.pending).length;
 const b=$('labels');
 b.classList.toggle('pending',pending>0);
 b.textContent=pending?tr('检查图内英文')+' ('+pending+')':tr('图内英文');
 b.title=tr(pending?'有临时英文标签，请在导出前核对。':'图内文字始终使用英文')
}
function labelDialog(){
 const {review}=figureView();
 const fields=review.map(({caption,raw,text,pending},i)=>
  '<label class="labelRow"><span><b>'+esc(caption)+'</b> '+(pending?'<em>'+tr('待核对')+'</em>':'')+
  '<small>'+esc(raw||'—')+'</small></span><input lang="en" data-label="'+i+'" maxlength="250" value="'+esc(text)+'"></label>').join('');
 dialog(tr('编辑图内英文'),'<p>'+tr('仅修改图中的显示文字，原始表头和数值保持不变。请核对带标记的临时名称。')+'</p>'+
  '<div class="labelRow"><small>'+tr('原文')+'</small><small>'+tr('图中显示')+'</small></div><div id="labelRows">'+fields+'</div>'+
  '<div class="end"><button id="cancelLabels">'+tr('取消')+'</button><button class="primary" id="applyLabels">'+tr('应用修改')+'</button></div>');
 $('cancelLabels').onclick=closeModal;
 $('applyLabels').onclick=()=>{
  const changes=[];
  for(const input of qa('[data-label]',$('labelRows'))){
   const item=review[+input.dataset.label],v=input.value.trim();
   if(han.test(v)){input.focus();error(tr('请使用英文填写图内文字。'));return}
   if(v!==item.text||item.pending)changes.push([item.key,v])
  }
  if(changes.length){remember();for(const [key,text] of changes)pick(key,text);refresh()}
  closeModal()
 }
}
$('labels').onclick=labelDialog;

