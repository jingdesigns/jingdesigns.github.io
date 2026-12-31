function layout(){let a=document.querySelector('article'),s=Math.min(document.querySelector('main').clientWidth/a.offsetWidth,document.querySelector("main").offsetHeight/a.offsetHeight*(a.offsetWidth===1000?.78:.965));a.style.setProperty('--s',s);a.style.visibility='visible'}
layout();addEventListener('resize',layout)

const host=document.querySelector('#portrait')
let mode=0
host.addEventListener('pose',e=>mode=e.detail)
mountPortrait(host,'avatar/',window.assets).then(api=>{
window.portraitAPI=api;host.classList.remove("loading")
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||scrollY>innerHeight*.9)return;if(/^[1-4]$/.test(e.key))api.pose(+e.key-1)
else if(e.target===host&&['Enter',' '].includes(e.key)){e.preventDefault();api.pose((mode+1)%4)}})
}).catch(e=>{host.classList.add('unavailable');document.querySelector('#status').textContent='请启用 WebGL';console.error(e)}).finally(finishOpening)
