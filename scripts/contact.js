// Contact actions
for(const btn of document.querySelectorAll('.copy-list button')){
 const phone=btn.dataset.field==='phone'
 const value=about[btn.dataset.field],data=phone?value.replace(/\s/g,''):value
 btn.setAttribute('aria-label',(phone?'复制电话 ':'复制邮箱 ')+value)
 const symbol=phone
  ? '<path d="M7.5 3H4.8A1.8 1.8 0 0 0 3 5a18 18 0 0 0 16 16 1.8 1.8 0 0 0 2-1.8v-2.7a1.6 1.6 0 0 0-1.2-1.6l-3.3-.8a1.5 1.5 0 0 0-1.5.4l-1.4 1.4a14 14 0 0 1-5.5-5.5L9.5 9a1.5 1.5 0 0 0 .4-1.5l-.8-3.3A1.6 1.6 0 0 0 7.5 3Z"/>'
  : '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6 8.5 6.5L20.5 6"/>'
 btn.insertAdjacentHTML('afterbegin','<svg class="channel" aria-hidden="true" viewBox="0 0 24 24">'+symbol+'</svg>')
 btn.querySelector('span').textContent=value
 btn.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><g class="sheets"><rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 5q0-2-2-2H5Q3 3 3 5v9q0 2 2 2"/></g><path class="check" d="m4 12 5 5L20 6"/></svg>')
 btn.onclick=async()=>{

  clearTimeout(btn.timer)
  let ok=false
  try{await navigator.clipboard.writeText(data);ok=true}
  catch{
   const input=document.createElement('textarea')
   input.style.cssText='position:fixed;top:0;opacity:0'
   document.body.append(input);input.value=data;input.select()
   try{ok=document.execCommand('copy')}catch{}
   input.remove();btn.focus({preventScroll:true})
  }
  for(const el of document.querySelectorAll('.copy-list button'))delete el.dataset.state
  if(ok)btn.dataset.state='ok'
  else{
   const r=document.createRange(),sel=getSelection()
   r.selectNodeContents(btn.querySelector('span'));sel.removeAllRanges();sel.addRange(r)
  }
  btn.timer=setTimeout(()=>{delete btn.dataset.state},1500)
 }
}

// Two angular coordinates: a light strap and a rigid rectangular plate.
// Lengths in plate heights, gravity in plate heights per second squared.
;(()=>{
 const area=document.querySelector('#lanyard'), card=document.querySelector('#badge')
 const strap=document.querySelector('#strapLink'), path=document.querySelector('#ribbon')
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
 const {sin,cos,abs}=Math
 const r=.55, g=22
 let h=0,L,I,limit,angle=0,plate=0,v=0,u=0
 let active=false,armed=true,frame=0,last=0,drag=null,skipTap=false
 let light=0,aim=0
 function measure(){
  h=card.offsetHeight
  if(!h)return
  L=card.offsetTop/h-.05
  I=(1+(card.offsetWidth/h)**2)/12
  limit=clamp((area.clientWidth-card.offsetWidth-14)/(2*h*(L+1.05)),.105,.37)
  path.setAttribute('d','M0 -12 L0 '+(L*h+3))
  strap.querySelector('textPath').setAttribute('textLength',Math.min(80,L*h*.73))
  draw()
 }
 function draw(){
  const x=L*h*sin(angle),y=L*h*(cos(angle)-1)
  strap.setAttribute('transform','translate('+(area.clientWidth/2)+' 0) rotate('+(-angle*180/Math.PI)+')')
  card.style.transform='translate3d(calc(-50% + '+x+'px),'+y+'px,0) rotate('+(-plate)+'rad)'
  const shine=clamp(50+plate*105+light*34,0,100)
  card.style.setProperty('--shine',shine+'%')
  card.style.setProperty('--bevel',(plate*3+light*.6).toFixed(2)+'px')
 }
 function step(dt){
  const diff=angle-plate,k=L*r*cos(diff),A=L*L,B=r*r+I
  const joint=.075*(v-u)
  let f=-g*L*sin(angle)-L*r*sin(diff)*u*u-joint
  let b=-g*r*sin(plate)+L*r*sin(diff)*v*v+joint
  if(drag){
   // Apply force at the point held by the pointer, including its lever arm.
   const px=drag.x*cos(plate)+drag.y*sin(plate),py=drag.y*cos(plate)-drag.x*sin(plate)
   const fx=clamp(330*(drag.targetX-L*sin(angle)-px)-26*(L*cos(angle)*v+py*u),-28,28)
   const fy=clamp(330*(drag.targetY-L*cos(angle)-py)+26*(L*sin(angle)*v+px*u),-14,14)
   f+=L*(fx*cos(angle)-fy*sin(angle))
   b+=fx*py-fy*px
  }
  const det=A*B-k*k
  const damping=Math.exp(-(1.55+.17*(abs(v)+abs(u)))*dt)
  v=(v+dt*(B*f-k*b)/det)*damping
  u=(u+dt*(A*b-k*f)/det)*damping
  angle+=v*dt;plate+=u*dt
  // Keep the swung card within the interactive area on narrow displays.
  if(abs(angle)>limit*1.5){angle=Math.sign(angle)*limit*1.5;v*=-.18}
  if(abs(plate)>limit*.86){plate=Math.sign(plate)*limit*.86;u*=-.18}
 }
 function settle(){angle=plate=v=u=0}
 function run(now){
  frame=0
  if(!active||!h)return
  const dt=clamp((now-last)/1000,0,.12);last=now
  const steps=Math.max(1,Math.ceil(dt*180))
  if(motion.matches){settle();light=aim=0}
  else{
   for(let i=0;i<steps;i++)step(dt/steps)
   light+=(aim-light)*(1-Math.exp(-dt*12))
  }
  const still=abs(v)+abs(u)+abs(angle)+abs(plate)<.005
  if(still&&!drag)settle()
  draw()
  if(!still||drag||abs(light-aim)>.001)frame=requestAnimationFrame(run)
 }
 function wake(){
  if(active&&!frame){last=performance.now();frame=requestAnimationFrame(run)}
 }
 function swing(){
  if(motion.matches||drag)return
  v=limit*5.3;u=limit*2.55
  wake()
 }
 new ResizeObserver(measure).observe(area)
 new IntersectionObserver(([entry])=>{
  active=entry.isIntersecting
  if(!active){armed=true;drag=null;settle();light=aim=0;return}
  measure()
  if(armed&&entry.intersectionRatio>=.42){armed=false;swing()}
 },{threshold:[0,.42]}).observe(area)
 function coordinates(e){
  const box=area.getBoundingClientRect()
  return [(e.clientX-box.left-box.width/2)/h,(e.clientY-box.top)/h]
 }
 card.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!h)return
  skipTap=false
  if(motion.matches)return
  card.setPointerCapture(e.pointerId)
  const [X,Y]=coordinates(e),x=X-L*sin(angle),y=Y-L*cos(angle)
  drag={id:e.pointerId,x:x*cos(plate)-y*sin(plate),y:x*sin(plate)+y*cos(plate),targetX:X,targetY:Y,sx:e.clientX,sy:e.clientY}
  wake()
 })
 card.addEventListener('pointermove',e=>{
  if(drag&&drag.id===e.pointerId){
   if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>4)skipTap=true
   const [x,y]=coordinates(e);drag.targetX=x;drag.targetY=y
  }else if(e.pointerType==='mouse'&&!motion.matches){
   const box=card.getBoundingClientRect()
   aim=2*(e.clientX-box.left)/box.width-1;wake()
  }
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])card.addEventListener(type,e=>{
  if(drag?.id===e.pointerId){drag=null;wake()}
 })
 card.addEventListener('pointerleave',()=>{aim=0;wake()})
 card.addEventListener('click',e=>{if(!skipTap||!e.detail)swing();skipTap=false})
 motion.addEventListener('change',wake)
})()

