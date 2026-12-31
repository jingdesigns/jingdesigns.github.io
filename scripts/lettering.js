(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const labels=[...document.querySelectorAll('h1,.folio i,.year,footer>span,.guide small')]
 const items=labels.map(el=>({el,text:el.textContent,small:!el.closest('article')||el.tagName==='SMALL',script:el.tagName==='I',digits:el.classList.contains('year'),cells:[]}))
 let frame=0,previous=null
 const alphabet='2345789ABDFGHKLMNPRSTUVXYZ#%?+=/'
 function restore(g){
  if(g.layer){g.layer.remove();g.el.style.opacity='';g.el.textContent=g.text;g.layer=null}
  g.cells=[]
 }
 function measure(){
  previous=null
  items.forEach(g=>{
   restore(g)
   const {el,text}=g,b=el.getBoundingClientRect()
   if(!b.width)return
   const scale=b.width/el.offsetWidth,r=document.createRange()
   g.width=el.offsetWidth;g.height=el.offsetHeight;g.rect={left:b.left,right:b.right,top:b.top+scrollY,height:b.height}
   for(let i=0;i<text.length;i++){
    r.setStart(el.firstChild,i);r.setEnd(el.firstChild,i+1)
    const q=r.getBoundingClientRect()
    g.cells.push({left:(q.left-b.left)/scale,width:q.width/scale,mid:q.left+q.width/2,letter:text[i],until:0})
   }
  })
 }
 function mount(g){
  const el=g.el
  const layer=document.createElement('span')
  layer.setAttribute('aria-hidden','true')
  layer.style.cssText='position:absolute;inset:0;pointer-events:none;white-space:pre;'
  const wrap=document.createElement('span')
  wrap.style.cssText='position:static;opacity:0;white-space:pre;pointer-events:none'
  wrap.textContent=g.text
  el.replaceChildren(wrap,layer);g.layer=layer
  for(const c of g.cells){
   const n=document.createElement('span')
   n.style.cssText='position:absolute;top:0;left:'+c.left+'px;pointer-events:none;transform-origin:left center'
   n.textContent=c.letter;layer.append(n);c.n=n
  }
 }

 const colors=['#ff632a','#ffce14','#b2d335','#ffffff','#aceaff','#ffb898','#eaf492']
 const choose=a=>a[Math.floor(Math.random()*a.length)]
 function draw(g,c){
  const n=c.n
  const pool=g.digits?'0123456789#%':g.small?alphabet:'23469ACENZX#%'
  const symbol=choose(pool.replace(c.letter,''))
  n.textContent=symbol
  n.style.color=c.color
  if(g.script){
   n.style.fontFamily='M';n.style.fontSize='198px';n.style.webkitTextStrokeWidth='0';n.style.lineHeight='401px'
  }
  n.style.transform='translateY('+c.shift+'px) scaleX('+Math.min(1.32,c.width/Math.max(n.offsetWidth,1))+')'
  if(c.tag)n.dataset.coord=(Math.abs(c.mid)%179).toFixed(4)+'° '+(c.mid<innerWidth/2?'W':'E')
 }
 function tick(){
  frame=0
  const now=performance.now()
  for(const g of items){
   if(!g.layer)continue
   let active=false
   for(const c of g.cells){
    if(!c.live)continue
    if(now>=c.until){
     c.live=false;c.n.textContent=c.letter;c.n.style.cssText=c.base;delete c.n.dataset.coord
    }else{
     active=true
     if(now>=c.next){c.next=now+86;draw(g,c)}
    }
   }
   if(!active){g.el.textContent=g.text;g.layer=null}
  }
  if(items.some(g=>g.layer))frame=setTimeout(tick,38)
 }
 function move(e){
  if(document.body.classList.contains("studio")||scrollY>innerHeight||document.querySelector('dialog[open]')||reduced.matches||e.type==='pointermove'&&(e.buttons||e.pointerType==='touch'))return
  const x=e.clientX,y=e.clientY+scrollY,now=performance.now()
  if(previous&&e.type==='pointermove'&&Math.hypot(previous.x-x,previous.y-y)<4)return
  previous={x,y}
  for(const g of items){
   if(!g.cells.length)continue
   const b=g.rect,small=g.small
   const radius=small?Math.max(34,b.height*4.6):b.height*.7
   const dy=Math.abs(y-b.top-b.height*(g.script?.52:.55))
   if(dy>radius||x<b.left-radius||x>b.right+radius)continue
   g.cells.forEach(c=>{
    if(c.letter===' '||c.live&&c.until-now>310)return
    const distance=Math.hypot((x-c.mid)*.9,dy)
    if(distance>radius||distance>radius*.68&&Math.random()<.46)return
    if(!g.layer)mount(g)
    if(!c.live)c.base=c.n.style.cssText
    c.live=true;c.color=choose(colors)
    c.tag=!small&&(distance<radius*.29||Math.random()<.28)
    if(!c.tag)delete c.n.dataset.coord
    c.shift=small?0:Math.round(Math.random()*11-5)
    c.until=now+400+Math.random()*270-140*distance/radius
    c.next=now+90
    draw(g,c)
   })
  }
  if(!frame&&items.some(g=>g.layer))frame=setTimeout(tick,38)
 }
 document.fonts.ready.then(()=>{
  for(const g of items)if(getComputedStyle(g.el).position==='static')g.el.style.position='relative'
  measure()
  addEventListener('pointermove',move,{passive:true})
  addEventListener('pointerdown',move,{passive:true})
  addEventListener('resize',measure)
  reduced.addEventListener('change',measure)
  document.documentElement.addEventListener('pointerleave',()=>previous=null)
 })
})()
