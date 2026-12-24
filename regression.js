// Least squares on the original Y scale. The nonlinear search works in log(time constants).
function regress(points,kind){
 const n=points.length,order=kind==='two'?2:kind==='one'?1:0;
 if(n<[3,5,7][order])throw Error(tr('有效点不足，此模型至少需要 ')+[3,5,7][order]+tr(' 个点。'));
 const a=points.slice().sort((a,b)=>a[0]-b[0]),lo=a[0][0],hi=a[n-1][0],span=hi-lo;
 const distinct=new Set(a.map(p=>p[0])).size;
 if(!(span>0)||distinct<[2,4,6][order])throw Error(tr('不同的 X 值不足，请扩大区间。'));
 const mean=a.reduce((v,r)=>v+r[1]/n,0),ys=Math.max(...a.map(r=>Math.abs(r[1]-mean)));
 if(!ys||ys<Math.abs(mean)*1e-14)throw Error(tr('该区间内 Y 几乎不变，无法计算可靠的 R²。'));
 const x=Float64Array.from(a,r=>(r[0]-lo)/span),y=Float64Array.from(a,r=>(r[1]-mean)/ys);
 let predict,params,shift=0,note='';
 if(!order){
  const xm=x.reduce((v,p)=>v+p,0)/n;
  let xx=0,xy=0;for(let i=0;i<n;i++){xx+=(x[i]-xm)**2;xy+=(x[i]-xm)*y[i]}
  const slope=xy/xx*ys/span,intercept=mean-slope*(lo+xm*span);
  predict=v=>mean+slope*((v-lo)-xm*span);
  params={slope,intercept}
 }else{
  // At each candidate pair, project onto the constant and the centered exponential columns.
  const u=new Float64Array(n),v=new Float64Array(n);
  let dx=1;for(let i=1;i<n;i++)if(x[i]>x[i-1])dx=Math.min(dx,x[i]-x[i-1]);
  const low=Math.log(Math.max(dx*.15,1e-9)),high=Math.log(50);
  function trial(z){
   const l=z[0],h=order===2?z[1]:0;
   if(l<low||l>high||order===2&&(h>high||h-l<.008))return {z,rss:Infinity};
   const t=Math.exp(l),s=Math.exp(h);
   let mu=0,mv=0;
   for(let i=0;i<n;i++){mu+=u[i]=Math.exp(-x[i]/t);if(order===2)mv+=v[i]=Math.exp(-x[i]/s)}
   mu/=n;mv/=n;
   let uu=0,uv=0,vv=0,uy=0,vy=0;
   for(let i=0;i<n;i++){
    const p=u[i]-mu,q=v[i]-mv;
    uu+=p*p;uy+=p*y[i];uv+=p*q;vv+=q*q;vy+=q*y[i]
   }
   let det=uu*vv-uv*uv;
   if(!uu||order===2&&!(det>1e-11*uu*vv))return {z,rss:Infinity};
   const A=order===1?uy/uu:(uy*vv-vy*uv)/det,B=order===1?0:(vy*uu-uy*uv)/det,C=-A*mu-B*mv;
   if(!(A>0)||order===2&&!(B>0))return {z,rss:Infinity};
   let rss=0;for(let i=0;i<n;i++)rss+=(A*u[i]+B*v[i]+C-y[i])**2;
   return {z,rss,A,B,C,t,s}
  }
  const byCost=(a,b)=>a.rss-b.rss;
  // Multi-start simplex refinement. A different initial point for each lifetime.
  function refine(start,delta){
   const vs=[start];
   for(let i=0;i<order;i++){
    let z=start.z.slice();z[i]+=delta;
    let trial1=trial(z);if(!isFinite(trial1.rss)){z=z.slice();z[i]-=2*delta;trial1=trial(z)}
    vs.push(trial1)
   }
   for(let step=0;step<160;step++){
    vs.sort(byCost);
    const worst=vs[order],best=vs[0];
    if(vs.slice(1).every(o=>o.z.every((p,j)=>Math.abs(p-best.z[j])<1e-9)))break;
    const c=best.z.map((p,j)=>order===1?p:(p+vs[1].z[j])/2);
    const stepTo=k=>trial(c.map((w,j)=>w+(w-worst.z[j])*k));
    const r=stepTo(1);
    if(r.rss<best.rss){let e=stepTo(2);vs[order]=e.rss<r.rss?e:r}
    else if(r.rss<vs[order-1].rss)vs[order]=r;
    else{
     const t=stepTo(r.rss<worst.rss?.5:-.5);
     if(t.rss<Math.min(worst.rss,r.rss))vs[order]=t;
     else for(let j=1;j<=order;j++)vs[j]=trial(vs[j].z.map((w,k)=>(w+best.z[k])/2))
    }
   }
   return vs.sort(byCost)[0]
  }
  const grid=[],count=order===1?35:22,dl=(high-low)/count;
  for(let i=0;i<=count;i++){
   if(order===1)grid.push(trial([low+i*dl]));
   else for(let j=i+1;j<=count;j++)grid.push(trial([low+i*dl,low+j*dl]))
  }
  const seeds=grid.filter(c=>Number.isFinite(c.rss)).sort(byCost).slice(0,order===1?1:4);
  if(!seeds.length)throw Error(tr('该区间不支持正振幅衰减，请从峰后开始或改用更简单的模型。'));
  const best=seeds.map(t=>refine(t,dl*.28)).sort(byCost)[0];
  const {A,B,C,t,s}=best,base=mean+C*ys,a1=A*ys,a2=B*ys,t1=t*span,t2=s*span;
  if(best.z.some(p=>p-low<1e-4||high-p<1e-4)||order===2&&(s/t<1.04||Math.min(A,B)<1e-5*(A+B)))throw Error(tr('时间常数触及边界或两分量无法区分。请调整范围或改用单指数。'));
  if(t<dx||s>1&&order===2||t>1)note=tr('存在短于采样间隔或长于观察窗口的寿命，估计可能不稳定。');
  if(order===2&&(s/t<1.25||Math.min(A,B)<.01*(A+B)))note+=tr(' 两分量区分度较低，请同时检查单指数。');
  if(Math.max(...a.map(p=>p[1]))-a[0][1]>ys*.15)note+=tr(' 选区可能含上升段。');
  shift=Math.abs(lo/t1)>18?lo:0;
  params={base,A1:a1*Math.exp((lo-shift)/t1),tau1:t1};
  if(order===2)Object.assign(params,{A2:a2*Math.exp((lo-shift)/t2),tau2:t2});
  predict=p=>base+a1*Math.exp(-(p-lo)/t1)+(order===2?a2*Math.exp(-(p-lo)/t2):0)
 }
 const rows=a.map(([p,q])=>{let v=predict(p);return [p,q,v,q-v]});
 const sse=rows.reduce((s,r)=>s+r[3]**2,0),sst=rows.reduce((s,r)=>s+(r[1]-mean)**2,0);
 let r2=1-sse/sst,rmse=Math.sqrt(sse/n);
 if(![...Object.values(params),r2,rmse].every(Number.isFinite))throw Error(tr('数值范围过大，请换用其他单位。'));
 const p=Object.keys(params).length,reduced=sse/(n-p),adjusted=1-(1-r2)*(n-1)/(n-p);
 const se=parameterErrors(rows,params,shift,reduced);
 if(!se)note+=tr(' 参数相关性过高，未报告标准误差。');
 return {kind,n,lo,hi,params,shift,rows,predict,r2,rmse,note,se,reduced,adjusted}
}
// Local covariance for unweighted fits, via a column-scaled QR decomposition of the Jacobian.
function parameterErrors(rows,par,shift,variance){
 const names=Object.keys(par),p=names.length;
 const cols=names.map(()=>new Float64Array(rows.length));
 for(let i=0;i<rows.length;i++){
  const x=rows[i][0],u=x-shift;
  if(p===2){cols[0][i]=x;cols[1][i]=1;continue}
  cols[0][i]=1;
  for(let j=1;j<=(p-1)/2;j++){
   const t=par['tau'+j],v=Math.exp(-u/t);
   cols[j*2-1][i]=v;cols[j*2][i]=par['A'+j]*v*(u/t)/t
  }
 }
 const dot=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum};
 const R=names.map(()=>new Float64Array(p)),inv=names.map(()=>new Float64Array(p));
 const norms=cols.map(c=>Math.sqrt(dot(c,c)));
 for(let j=0;j<p;j++){
  const v=cols[j];
  if(!norms[j]||!Number.isFinite(norms[j]))return null;
  for(let i=0;i<v.length;i++)v[i]/=norms[j];
  for(let a=0;a<2;a++)for(let k=0;k<j;k++){
   const proj=dot(cols[k],v);R[k][j]+=proj;
   for(let i=0;i<v.length;i++)v[i]-=cols[k][i]*proj
  }
  R[j][j]=Math.sqrt(dot(v,v));if(!(R[j][j]>1e-10))return null;
  for(let i=0;i<v.length;i++)v[i]/=R[j][j]
 }
 for(let j=0;j<p;j++)for(let i=j;i>=0;i--){
  let v=+(i===j);for(let k=i+1;k<=j;k++)v-=R[i][k]*inv[k][j];
  inv[i][j]=v/R[i][i]
 }
 const errors=inv.map((row,i)=>Math.sqrt(variance*dot(row,row))/norms[i]);
 if(!errors.every(Number.isFinite))return null;
 return Object.fromEntries(names.map((key,i)=>[key,errors[i]]))
}

