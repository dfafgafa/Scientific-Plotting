function decayStyle(state,s){
 Object.assign(state,{face:journalFace(state.journal),w:125,h:95.65,labelSize:15.5,tickSize:11.6,legendSize:10.5,bold:true,boldTick:true,tick:'out',minor:1,frame:true,axisWidth:1.9,grid:false,legend:false});
 Object.assign(s,{type:'line',width:.72,dash:'solid',color:'#28b9fa'});
 Object.assign(state.fit,{table:true,showKey:true,dashed:true,size:6.5,width:2.65,color:'#1722f7',posX:null,posY:null,keyX:null,keyY:null,equation:true,quality:true})
}
function parameterTable(g,s,L,T,R,B,W,H){
 const f=m.fit,isLine=g.kind==='line',dual=g.kind==='two';
 const short=(v)=>Math.abs(v)>=1e6||Math.abs(v)<1e-5&&v!==0?v.toExponential(4):v.toFixed(5).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
 const label={base:'y0',A1:'A1',tau1:'t1',A2:'A2',tau2:'t2',slope:'Slope',intercept:'Intercept'};
 const body=[['Model',isLine?'Linear':dual?'ExpDec2':'ExpDec1']];
 if(f.equation){
  const arg=g.shift===0?'x':'(x − x0)';
  if(isLine)body.push(['Equation','y = kx + b']);
  else body.push(['Equation','y = A1*exp(−'+arg+'/t1)'+(dual?' + A2*exp(−'+arg+'/t2)':''),'+ y0']);
  if(g.shift)body.push(['x0',fitNumber(g.shift)])
 }
 const col=s.k<26?String.fromCharCode(65+s.k):String.fromCharCode(64+Math.floor(s.k/26))+String.fromCharCode(65+s.k%26);
 body.push(['Plot',col]);
 for(const [name,v] of Object.entries(g.params))body.push([label[name],short(v)+(g.se?'  ±  '+short(g.se[name]):'')]);
 body.push(['Reduced Chi-Sqr',short(g.reduced)]);
 if(f.quality)body.push(['R-Square (COD)',r2str(g.r2)],['Adj. R-Square',r2str(g.adjusted)]);
 const n=body.reduce((sum,row)=>sum+row.length-1,0);
 const fs=Math.min(f.size,(R-L)*.83/25.9,(B-T)*(f.showKey?.7:.92)/(n*1.37)),w=25.9*fs,rh=fs*1.37,h=n*rh;
 const x=clip(f.posX===null?(isLine?L+6:R-(R-L)*.05-w):f.posX*W,0,W-w);
 const y=clip(f.posY===null?Math.min(B-h-3,T+(f.showKey?(B-T)*.25:7)):f.posY*H,0,H-h);
 geometry.fitBox={x,y,w,h};
 const div=x+.315*w;
 let svg='<g data-kind="fit" data-drag="formula"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="transparent"/>';
 function rule(x0,y0,x1,y1,tone='#aab0b4'){
  svg+='<path d="M'+x0+' '+y0+'L'+x1+' '+y1+'" stroke="'+tone+'" stroke-width=".36"/>'
 }
 function cell(u,v,msg,limit,anchor){
  const size=fs*Math.min(1,limit/Math.max(1,widthOf(msg,fs)));
  svg+='<text x="'+u+'" y="'+(v+size*.34)+'" text-anchor="'+anchor+'" font-size="'+size+'">'+esc(msg)+'</text>'
 }
 rule(x,y,x,y+h,'#151719');rule(div,y,div,y+h);
 let top=y;
 body.forEach(([heading,...values],i)=>{
  rule(x,top,x+w,top,i?'#aab0b4':'#151719');
  cell(x+1.5,top+rh*values.length*.5,heading,.315*w-3,'start');
  values.forEach((v,j)=>cell((div+x+w)/2,top+(j+.5)*rh,v,.685*w-4,'middle'));
  top+=rh*values.length
 });
 return svg+'</g>'
}
function fitKey(s,L,T,R,B,W,H){
 const f=m.fit,fs=Math.min(m.legendSize,(R-L)*.07,(B-T)*.066);
 const label=m.series.length>1?s.name:'Measured curve';
 const sw=fs*2.45,tw=Math.max(widthOf(label,fs),widthOf('Fitted curve',fs)),w=sw+fs*.32+tw,h=fs*2.55;
 let x=clip(f.keyX===null?R-w-(R-L)*.07:f.keyX*W,0,W-w);
 let y=clip(f.keyY===null?T+(B-T)*.046:f.keyY*H,0,H-h);
 geometry.keyBox={x,y,w,h};
 let svg='<g data-kind="fit" data-drag="fitKey"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="transparent"/>';
 for(let i=0;i<=1;i++){
  const v=y+fs*(.66+1.29*i),t=i?f:s;
  if(i||s.type!=='dots')svg+='<path d="M'+x+' '+v+'h'+sw+'" stroke-linecap="round" stroke="'+t.color+'" stroke-width="'+t.width+'" '+(i&&f.dashed?'stroke-dasharray="'+(f.width*1.9)+' '+(f.width*2.8)+'"':'')+'/>';
  if(!i&&s.type!=='line')svg+=symbol(s.shape,x+sw/2,v,s.size/2,s.color,s.open,1);
  svg+='<text x="'+(x+sw+fs*.3)+'" y="'+(v+.33*fs)+'" font-size="'+fs+'">'+esc(i?'Fitted curve':label)+'</text>'
 }
 return svg+'</g>'
}
