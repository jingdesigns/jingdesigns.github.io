const nav=$('nav'),sections=['home','work','about','contact'].map(id=>$('#'+id))
function track(){
 if(studio()){syncStudio();return}
 nav.classList.toggle('scrolled',scrollY>20)
 let a=sections.filter(x=>x.id!=="about").filter(x=>x.getBoundingClientRect().top<=innerHeight*.35).pop()||sections[0]
 if(scrollY+innerHeight>=document.documentElement.scrollHeight-4)a=sections[3]
 for(const link of $$('nav div a')){
  const active=link.hash==='#'+a.id
  if(active!==link.hasAttribute('aria-current')){if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')}
 }
}
addEventListener('scroll',track,{passive:true});addEventListener('resize',track)
const intro=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){animate(e.target,rise,620);intro.unobserve(e.target)}})
$$('.line,.bio,#contact h2').forEach(node=>intro.observe(node))
const studio=()=>document.body.classList.contains('studio')
function syncStudio(){
 const yes=studio()
 nav.classList.toggle('scrolled',scrollY>20)
 if(yes){
  const show=Math.max(0,1-scrollY/(innerHeight*.65))
  $('#stage').style.setProperty('--show',show)
  $('.identity').style.visibility=show===0?'hidden':'visible'
  $$('nav div a').forEach(a=>a.hash==='#about'?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))
 }
}
function switchPage(hash){
 const yes=hash==='#about'||hash==='#profile'
 const changed=yes!==studio()
 document.body.classList.toggle('studio',yes)
 document.body.classList.remove('hint')
 document.title=yes?'About — Wang Jing':'Wang Jing — Design Portfolio 2026'
 $('#home article').setAttribute('aria-label',yes?'王晶的互动玻璃头像':'Wang Jing Portfolio 2026')
 if(changed){
  window.scrollTo({top:0,behavior:'instant'})
  layout()
  if(yes)composeProfile()
  if(!yes)animate($('#home article'),[{opacity:.55},{opacity:1}],540)
 }
 syncStudio()
 return changed
}
let leaveTimer
function cancelLeave(){
 clearTimeout(leaveTimer)
 document.body.classList.remove('about-leave')
}
function go(hash){
 cancelLeave()
 const changed=switchPage(hash)
 const el=hash==='#about'?$('#home'):hash==='#profile'?$('#profile'):sections.find(x=>'#'+x.id===hash)
 if(el)el.scrollIntoView({behavior:motion.matches||changed?'instant':'smooth'})
 track()
}
$$('nav a,footer a,#contact .rule a,.identity a,#experience a').forEach(a=>a.onclick=e=>{
 if(e.metaKey||e.ctrlKey)return
 e.preventDefault()
 if(location.hash!==a.hash)history.pushState(null,'',a.hash)
 cancelLeave()
 if(studio()&&!motion.matches&&!['#profile','#about'].includes(a.hash)){
  document.body.classList.add('about-leave')
  leaveTimer=setTimeout(()=>go(a.hash),220)
 }else go(a.hash)
})
for(const el of $$('nav div a,#filters button')){
 const label=el.textContent
 el.innerHTML='<span class="tabText" aria-hidden="true">'+label+'</span><span class="tabFX" aria-hidden="true">'+label+'</span>'
 const fx=el.lastElementChild
 el.setAttribute('aria-label',label)
 let id
 function decode(){
  if(motion.matches)return
  const set='23456789ABCDEFGHJKLMNPRSTUVWXYZ'
  clearInterval(id)
  let k=0
  const step=()=>{
   fx.textContent=[...label].map((v,i)=>i<k-1||i>k+2?v:set[Math.floor(Math.random()*set.length)]).join('')
   if(k++>=label.length+1){fx.textContent=label;clearInterval(id)}
  }
  step();id=setInterval(step,39)
 }
 el.addEventListener('pointerenter',decode)
 el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))decode()})
}
const avatar=$('#portrait')
avatar.addEventListener('pointermove',e=>{
 document.body.classList.toggle('hint',!e.buttons&&e.pointerType==='mouse'&&avatar.classList.contains('ready'))
 const message=studio()?'✧　换个心情？':'✧　打个招呼？'
 if($('#hint').textContent!==message)$('#hint').textContent=message
 $('#hint').style.transform='translate('+Math.min(innerWidth-126,avatar.getBoundingClientRect().right+6)+'px,'+Math.min(innerHeight-54,e.clientY+30)+'px)'
})
avatar.addEventListener('pointerleave',()=>document.body.classList.remove('hint'))
addEventListener('scroll',()=>document.body.classList.remove('hint'),{passive:true})


