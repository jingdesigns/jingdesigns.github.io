// Content stays in layout while its pixels decode. One cover can contain several layers.
const mediaCleanup=new WeakMap()
function prepareMedia(root){
 mediaCleanup.get(root)?.forEach(dispose=>dispose())
 const cleanup=[]
 mediaCleanup.set(root,cleanup)
 for(const img of root.querySelectorAll('.om-stage img')){
  if(img.closest('picture'))continue
  const wrap=document.createElement('picture')
  img.replaceWith(wrap)
  wrap.append(img)
 }
 for(const box of root.querySelectorAll('.picture,picture,.film')){
  const film=box.querySelector('video[poster]')
  const images=Array.from(box.querySelectorAll('img'))
  if(film){
   const poster=new Image()
   images.push(poster)
   poster.src=film.poster
  }
  if(!images.length)continue
  const waiting=new Set(images),broken=new Set()
  let control,timer,near=false
  const observer=new IntersectionObserver(([entry])=>{
   near=entry.isIntersecting
   watch()
  })
  function watch(){
   clearTimeout(timer)
   if(near&&waiting.size&&!broken.size)timer=setTimeout(()=>{
    if(!box.isConnected)return
    for(const img of waiting)broken.add(img)
    paint()
   },25000)
  }
  observer.observe(box)
  cleanup.push(()=>{clearTimeout(timer);observer.disconnect()})
  box.classList.add('media-slot')
  function paint(){
   if(!waiting.size&&!broken.size)observer.disconnect()
   watch()
   const failed=broken.size>0
   box.classList.toggle('media-loading',!failed&&waiting.size>0)
   box.classList.toggle('media-error',failed)
   box.setAttribute('aria-busy',String(!failed&&waiting.size>0))
   if(failed&&!control){
    const card=box.closest('.card')
    control=document.createElement(card?'span':'button')
    control.className='media-retry'
    control.textContent='重新加载'
    if(card){
     control.tabIndex=0
     control.setAttribute('role','button')
     control.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();control.click()}
     }
    }else control.type='button'
    control.setAttribute('aria-label','图片未能加载，点击重试')
    control.onclick=e=>{
     e.preventDefault();e.stopPropagation()
     const retry=[...broken]
     broken.clear()
     for(const img of retry){
      waiting.add(img)
      const stamp=Date.now()
      const fresh=src=>{
       const u=new URL(src,document.baseURI)
       if(u.protocol.startsWith('http'))u.searchParams.set('retry',stamp)
       return u.href
      }
      const source=img.closest('picture')?.querySelector('source[srcset]')
      if(source)source.srcset=fresh(source.srcset)
      img.src=fresh(img.src)
      if(film)film.poster=img.src
     }
     paint()
    }
    box.append(control)
   }else if(!failed&&control){control.remove();control=null}
  }
  function complete(img,ok){
   if(!box.isConnected)return
   waiting.delete(img)
   if(ok)broken.delete(img)
   else broken.add(img)
   paint()
  }
  for(const img of images){
   const loaded=async()=>{
    const src=img.currentSrc
    try{await img.decode()}catch{if(!img.naturalWidth)return}
    if(src===img.currentSrc&&img.naturalWidth)complete(img,true)
   }
   img.addEventListener('load',loaded)
   img.addEventListener('error',()=>complete(img,false))
   if(img.complete){
    if(img.naturalWidth)loaded()
    else complete(img,false)
   }
  }
  film?.addEventListener('loadeddata',()=>{
   for(const img of images)complete(img,true)
  })
  paint()
 }
}


