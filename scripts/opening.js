const finishOpening=(()=>{
 const layer=document.getElementById('opening')
 const light=['#about','#profile'].includes(location.hash)
 if(light)layer.classList.add('light')
 if(location.hash && !light && location.hash!=='#home')layer.remove()
 const root=document.documentElement
 const active=layer.isConnected
 if(active)root.classList.add('waiting')
 const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 return async function finish(){
  if(!active)return
  await document.fonts.ready
  await nextPaint()
  await nextPaint()
  root.classList.remove('waiting')
  document.querySelector('.portrait-frame img').loading='eager'
  layer.classList.add('done')
  setTimeout(()=>layer.remove(),340)
 }
})()

// Download independent slices early. A failed slice gets one retry.
const portraitFiles=(()=>{
 const files={}
 if(location.protocol==='file:')return files
 async function slice(path){
  for(let i=0;i<2;i++){
   try{
    const response=await fetch('avatar/'+path,{signal:AbortSignal.timeout(30000)})
    if(!response.ok)throw Error('HTTP '+response.status)
    return await response.arrayBuffer()
   }catch(error){if(i)throw error}
  }
 }
 for(const [name,count,stride] of [['portrait',8,4],['silk',3,40],['accents',2,4]]){
  files[name+'.gz']=Promise.all(Array.from({length:count},(_,i)=>slice(name+'-'+i+'.bin')))
   .then(async chunks=>{
    const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
    const data=new Uint8Array(await new Response(stream).arrayBuffer())
    const bytes=new Uint8Array(data.length)
    let j=0
    for(let k=0;k<stride;k++)for(let i=k;i<data.length;i+=stride)bytes[i]=data[j++]
    return bytes.buffer
   }).catch(()=>null)
 }
 return files
})()
