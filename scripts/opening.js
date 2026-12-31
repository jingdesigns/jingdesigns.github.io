const finishOpening=(()=>{
 const layer=document.getElementById('opening')
 const light=['#about','#profile'].includes(location.hash)
 if(light)layer.classList.add('light')
 if(location.hash && !light && location.hash!=='#home')layer.remove()
 const until=performance.now()+(matchMedia('(prefers-reduced-motion:reduce)').matches?0:520)
 let done=false
 function finish(){
  if(done||!layer.isConnected)return
  done=true
  setTimeout(()=>{
   layer.classList.add('done')
   setTimeout(()=>layer.remove(),340)
  },Math.max(0,until-performance.now()))
 }
 setTimeout(finish,4500)
 addEventListener('pointerdown',finish,{once:true,passive:true})
 addEventListener('scroll',finish,{once:true,passive:true})
 return finish
})()
