function layout(){let a=document.querySelector('article'),s=Math.min(document.querySelector('main').clientWidth/a.offsetWidth,document.querySelector("main").offsetHeight/a.offsetHeight*(a.offsetWidth===1000?.78:.965));a.style.setProperty('--s',s);a.style.setProperty('--folio-stroke',Math.max(2.35,1.35/(s*(a.offsetWidth===1000?.69:1)))+'px');a.style.visibility='visible'}
layout();addEventListener('resize',layout)

const host=document.querySelector('#portrait')
let mode=0
host.addEventListener('pose',e=>mode=e.detail)
Promise.resolve().then(()=>mountPortrait(host,'avatar/',window.assets)).then(api=>{
window.portraitAPI=api;host.classList.remove("loading")
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||scrollY>innerHeight*.9)return;if(/^[1-4]$/.test(e.key))api.pose(+e.key-1)
else if(e.target===host&&['Enter',' '].includes(e.key)){e.preventDefault();api.pose((mode+1)%4)}})
}) .catch(async e=>{
 console.warn('Portrait fallback',e)
 const image=new Image()
 image.src='avatar/portrait.webp'
 try{
  await image.decode()
  host.classList.remove('loading')
  host.classList.add('unavailable')
  host.removeAttribute('role');host.removeAttribute('tabindex')
 }catch{document.querySelector('#status').textContent='头像加载失败，请刷新重试'}
}).finally(finishOpening)
