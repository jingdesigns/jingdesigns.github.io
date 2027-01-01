// Keep wheel, touch and keyboard scrolling on the native dialog.
const reader=(()=>{
 const rail=detail.querySelector('.rail'),thumb=rail.firstElementChild,note=detail.querySelector('.step-hint')
 let max=0,travel=0,drag=null,frame=0,timer
 function paint(){
  frame=0
  thumb.style.transform='translateY('+(max?Math.max(0,Math.min(1,detail.scrollTop/max))*travel:0)+'px)'
 }
 function measure(){
  if(!detail.open)return
  const height=detail.clientHeight,top=detail.querySelector('.bar').offsetHeight+10
  detail.style.setProperty('--bar-height',(top-10)+'px')
  const length=Math.max(1,height-top-16)
  max=Math.max(0,detail.querySelector(".bar").offsetHeight+story.offsetHeight-height)
  const size=Math.min(length,Math.max(36,length*height/detail.scrollHeight))
  travel=length-size
  rail.hidden=max<1
  rail.style.top=top+'px'
  rail.style.height=length+'px'
  thumb.style.height=size+'px'
  detail.classList.toggle('short-panel',story.firstElementChild.offsetHeight>height-top+10-parseFloat(getComputedStyle(story).paddingTop))
  paint()
 }
 const observer=new ResizeObserver(measure)
 observer.observe(detail.querySelector('.bar'))
 observer.observe(story)
 observer.observe(detail)
 detail.addEventListener('scroll',()=>{
  if(!frame)frame=requestAnimationFrame(paint)
  rail.classList.add('moving')
  clearTimeout(timer)
  timer=setTimeout(()=>rail.classList.remove('moving'),440)
 },{passive:true})
 function reset(){
  stopWheel()
  drag=null
  detail.classList.remove('dragging','show-note')
  measure()
 }
 // Keep sub-pixel precision between wheel events. A reversal cancels residual travel.
 let wheel=0,target=0,position=0,last=0,press=null
 function stopWheel(){cancelAnimationFrame(wheel);wheel=0}
 function advance(now){
  const dt=Math.max(1,Math.min(50,now-last))
  last=now
  target=Math.min(max,target)
  position+=(target-position)*(1-Math.exp(-dt/66))
  if(Math.abs(position-target)<.45)position=target
  detail.scrollTop=position
  wheel=position===target?0:requestAnimationFrame(advance)
 }
 detail.addEventListener('wheel',e=>{
  if(motion.matches||e.ctrlKey||e.shiftKey||!max||!e.deltaY||!e.cancelable)return
  e.preventDefault()
  if(drag||pending)return
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?detail.clientHeight:1)
  if(!wheel||delta*(target-position)<0)position=target=detail.scrollTop
  target=Math.min(max,Math.max(0,target+delta))
  if(!wheel){last=performance.now();wheel=requestAnimationFrame(advance)}
 },{passive:false})
 detail.addEventListener('keydown',stopWheel)
 const desktop=matchMedia('(min-width:961px) and (any-hover:hover)')
 function direction(e){
  if(e.pointerType!=='mouse'||!desktop.matches||e.target.closest('button,.rail,.bar')||!detail.open)return ''
  if(outside(e))return 'Close'
  if(visible.length<2)return ''
  return e.clientX<innerWidth/2?'Previous work':'Next work'
 }
 detail.addEventListener('pointerdown',e=>{
  stopWheel()
  press=null
  if(e.button!==0||!e.isPrimary)return
  if(!rail.contains(e.target)){
   press={x:e.clientX,y:e.clientY,dir:direction(e)}
   return
  }
  e.preventDefault()
  const bounds=thumb.getBoundingClientRect()
  if(e.clientY<bounds.top||e.clientY>bounds.bottom)detail.scrollTop=(e.clientY-rail.getBoundingClientRect().top-thumb.offsetHeight/2)*max/Math.max(1,travel)
  drag={id:e.pointerId,y:e.clientY,start:detail.scrollTop,ratio:max/Math.max(1,travel)}
  rail.setPointerCapture(e.pointerId)
  detail.classList.add('dragging')
  detail.classList.remove('show-note')
 })
 detail.addEventListener('click',e=>{
  const down=press
  press=null
  if(!down||!down.dir||down.dir==='Close'||down.dir!==direction(e)||Math.hypot(e.clientX-down.x,e.clientY-down.y)>4||!getSelection().isCollapsed)return
  stepProject(down.dir==='Previous work'?-1:1)
 })
 detail.addEventListener('pointermove',e=>{
  if(drag){
   if(drag.id===e.pointerId)detail.scrollTop=drag.start+(e.clientY-drag.y)*drag.ratio
   return
  }
  const label=!e.buttons&&!detail.classList.contains('closing')&&direction(e)
  detail.classList.toggle('show-note',!!label)
  if(!label)return
  if(note.textContent!==label)note.textContent=label
  const x=e.clientX>innerWidth-148?e.clientX-138:e.clientX+17
  const y=e.clientY>innerHeight-55?e.clientY-46:e.clientY+16
  note.style.transform='translate3d('+x+'px,'+y+'px,0)'
 })
 detail.addEventListener('pointerleave',()=>detail.classList.remove('show-note'))
 rail.addEventListener('lostpointercapture',reset)
 detail.classList.add('enhanced')
 return {reset}
})()

