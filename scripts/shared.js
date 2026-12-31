const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const animate=(el,keyframes,ms=400,delay=0)=>{if(!motion.matches)el.animate(keyframes,{duration:ms,delay,easing:'cubic-bezier(.2,.68,.22,1)',fill:'backwards'})}
const rise=[{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'none'}]
const cats=['All','Product','Web','Game','Visual']
const category={Product:'Product Design',Web:'Web Design',Game:'Game & Interaction',Visual:'Brand & Visual'}
const num=i=>String(i).padStart(2,'0')
const grid=$('#grid'),detail=$('#detail'),story=$('#story')
let selected='All',visible=projects,current=null,source='',previousFocus
