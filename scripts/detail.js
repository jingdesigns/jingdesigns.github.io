function figure(project,page,index){
 const dir='media/'+project.id+'/'
 const caption=index===0?'':'<figcaption>'+num(index)+'　'+page.caption+'</figcaption>'
 if(page.phone){
  const video=page.clips?'<video class="ad-clip" muted loop playsinline preload="none" aria-hidden="true">'+(page.clips[1]?'<source media="(max-width:700px)" src="'+dir+page.clips[1]+'">':'')+'<source src="'+dir+page.clips[0]+'"></video>':''
  return '<figure class="flat-web">'+(index>1?caption:'')+'<div class="flat-sheet sheet-'+index+'"><picture><source media="(max-width:700px)" srcset="'+dir+page.phone+'" width="'+page.pw+'" height="'+page.ph+'"><img width="'+page.width+'" height="'+page.height+'" decoding="async" loading="lazy" src="'+dir+page.image+'" alt="'+project.title+' '+page.caption+'"></picture>'+video+'</div></figure>'
 }
 if(page.items){
  if(!index)return '<figure class="case-intro">'+artwork(project.id,project.covers)+'</figure>'
  const labels={scan:['任务引导','权限检查','步行任务','实时地图'],overview:['贡献看板'],inventory:['设备管理列表'],field:['地图上的设备信息','我的设备'],badges:['Mapper','Evaluator','Expert','Researcher','Telenaut','OG','首次解锁']}
  const images=page.items.map(([file,w,h],i)=>'<img loading="lazy" decoding="async" src="'+dir+file+'" width="'+w+'" height="'+h+'" alt="'+labels[page.layout][i]+'">')
  if(page.portrait){
   const [src,w,h]=page.portrait
   images[0]='<picture><source media="(max-width:620px)" srcset="'+dir+src+'" width="'+w+'" height="'+h+'">'+images[0]+'</picture>'
  }
  if(page.layout==='field')images.forEach((img,i)=>images[i]='<div>'+img+'<span>'+(i?'我的设备':'附近的设备')+'</span></div>')
  const body=page.layout==='badges'?'<div>'+images.slice(0,6).join('')+'</div>'+images[6]:images.join('')
  return '<figure class="om"><figcaption><b>'+num(index)+'　'+page.caption+'</b><span>'+page.note+'</span></figcaption><div class="om-stage om-'+page.layout+'">'+body+'</div></figure>'
 }
 if(page.visual){
  return '<figure class="case-intro">'+caption+artwork(project.id,page.visual)+'</figure>'
 }
 if(page.video){
  return '<figure>'+caption+'<div class="film film-'+project.id+'"><video muted loop playsinline preload="none" aria-label="'+page.description+'" poster="'+dir+page.poster+'" src="'+dir+page.video+'"></video></div></figure>'
 }
 const small=page.small?'<source media="(max-width: 700px), (max-width: 1450px) and (max-resolution: 1dppx)" srcset="'+dir+page.small+'">':''
 return '<figure>'+caption+'<picture>'+small+'<img decoding="async" '+(index?'loading="lazy"':'')+' src="'+dir+page.image+'" alt="'+project.title+' · '+page.caption+'" width="'+page.width+'" height="'+page.height+'"></picture></figure>'
}

let observer25
function stop25(){
 observer25?.disconnect()
 story.querySelectorAll('video').forEach(v=>{v.pause();v.classList.remove('playing')})
}
function start25(){
 if(motion.matches)return
 observer25=new IntersectionObserver(entries=>{
  for(const e of entries){
   const v=e.target
   if(e.isIntersecting&&detail.open&&v.isConnected&&!document.hidden)v.play().catch(()=>{})
   else v.pause()
  }
 },{root:detail})
 story.querySelectorAll('video').forEach(v=>{
  v.muted=true
  v.onplaying=()=>v.classList.add('playing')
  v.onerror=()=>v.classList.remove('playing')
  observer25.observe(v)
 })
}
matchMedia('(max-width:700px)').addEventListener('change',()=>{
 const v=story.querySelector('.sheet-1 video')
 if(!v||!detail.open)return
 stop25();v.load();start25()
})
document.addEventListener('visibilitychange',()=>{stop25();if(!document.hidden&&detail.open)start25()})
motion.addEventListener('change',()=>{stop25();if(detail.open)start25()})

function show(p,way=1){
 clearTimeout(swapTimer)
 pending=null
 stop25()
 current=p
 const {id,title,type,subtitle,copy,pages}=p, tags=p.tags.map(tag=>'<span>'+tag+'</span>').join('')
 if(!visible.includes(p))render('All')
 for(const control of [$('#prev'),$('#next')])control.hidden=visible.length<2
 $('#counter').textContent=num(visible.indexOf(p)+1)+' / '+num(visible.length)


 const text='<div class="case-head"><div><div class="eyebrow">'+category[type]+'</div><h2 id="caseName">'+title+'</h2></div><div><h3>'+subtitle+'</h3><p>'+copy+'</p></div><div class="case-tags">'+tags+'</div></div>'
 story.innerHTML=text+'<div class="case-media">'+pages.map((page,j)=>figure(p,page,j)).join('')+'</div>'
 clearTimeout(closeTimer)
 detail.classList.remove('closing')
 prepareMedia(story)
 const switching=detail.open
 if(!switching)detail.showModal()
 detail.scrollTop=0
 start25()
 if(!switching)$('#close').focus({preventScroll:true})
 reader.reset()
 if(!motion.matches){
  const ease='cubic-bezier(.18,.78,.14,1)'
  const parts=story.querySelectorAll('.case-head>div')
  parts.forEach((el,i)=>el.animate([{opacity:0},{opacity:1}],
   {duration:300,delay:(switching?30:190)+i*38,fill:'backwards',easing:'ease-out'}))
  story.querySelector('.case-media').animate([
   {translate:'0 '+(switching?way*35:0)+'dvh',opacity:0},{translate:'0 0',opacity:1}
  ],{duration:switching?470:450,delay:switching?0:95,fill:'backwards',easing:ease})
 }
}
let swapTimer,pending=null
function stepProject(way){
 if(visible.length<2||!detail.open||detail.classList.contains('closing'))return
 const busy=!!pending
 pending=visible[(visible.indexOf(pending||current)+way+visible.length)%visible.length]
 if(busy)return
 const finish=()=>{
  if(!pending)return
  history.replaceState(history.state,'','#case/'+pending.id)
  show(pending,way)
 }
 reader.reset()
 if(motion.matches)return finish()
 for(const el of story.children){
  const shift=el.classList.contains('case-media')?'-38dvh':'-15px'
  el.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(way<0?shift.slice(1):shift)}],
   {duration:220,easing:'cubic-bezier(.54,0,.85,.42)',fill:'forwards'})
 }
 swapTimer=setTimeout(finish,220)
}
$('#prev').onclick=()=>stepProject(-1)
$('#next').onclick=()=>stepProject(1)
detail.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 if(!e.repeat)stepProject(e.key==='ArrowLeft'?-1:1)
})
let closeTimer,backdropDown=false
function dismiss(){
 clearTimeout(swapTimer)
 pending=null
 reader.reset()
 clearTimeout(closeTimer)
 stop25()
 const end=()=>{
  detail.close();detail.classList.remove('closing')
  current=null
  previousFocus?.focus({preventScroll:true})
  previousFocus=null
 }
 if(motion.matches)return end()
 detail.classList.add('closing')
 closeTimer=setTimeout(end,320)
}
function outside(e){
 const b=detail.getBoundingClientRect()
 return e.target===detail&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)
}
detail.onpointerdown=e=>{backdropDown=outside(e)}
detail.onclick=e=>{if(backdropDown&&outside(e))exitDetail();backdropDown=false}
grid.onclick=e=>{
 const card=e.target.closest('a');if(!card||e.metaKey||e.ctrlKey)return
 e.preventDefault();previousFocus=card
 history.pushState({internal:true},'',card.hash);route()
}
function route(){
 if(location.hash==='#case/jirasan-play')history.replaceState(history.state,'','#case/mooni')
 const p=projects.find(p=>location.hash==='#case/'+p.id)

 if(p){
  switchPage('#work')
  if(!detail.open&&!previousFocus){
   previousFocus=grid.querySelector('[href="#case/'+p.id+'"]')
   previousFocus?.scrollIntoView({block:'center',behavior:'instant'})
  }
  show(p);return
 }
 if(detail.open){dismiss();return}
 if(!location.hash){scrollTo({top:0,behavior:'instant'});switchPage('#home');track();return}
 go(location.hash)
}
function exitDetail(){
 if(detail.classList.contains('closing'))return
 if(history.state?.internal)history.back()
 else {history.replaceState(null,'','#work');route()}
}
$('#close').onclick=exitDetail
detail.oncancel=e=>{e.preventDefault();exitDetail()}
addEventListener('popstate',route)
route()



