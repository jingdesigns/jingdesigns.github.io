$('#profile').innerHTML=about.profile.map(({label,title,paragraphs})=>
 '<div><span>'+label+'</span><h3>'+title+'</h3>'+paragraphs.map(p=>'<p>'+p.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</p>').join('')+'</div>').join('')
$('#career').innerHTML=about.jobs.map(({time,name,title,text},i)=>'<details '+(!i?'open':'')+'><summary><span>'+time+'</span>'+name+'<span>'+title+'</span></summary><p>'+text+'</p></details>').join('')
$$('details').forEach(el=>el.ontoggle=()=>{if(el.open)animate(el.querySelector('p'),rise,260)})

// Keep one accessible heading while each group follows the same scroll timeline.
for(const el of document.querySelectorAll('#profile h3')){
 const title=el.textContent
 el.setAttribute('aria-label',title)
 el.replaceChildren()
 const parts=title.match(/[A-Za-z0-9]+|./gu)||[]
 parts.forEach((piece,i)=>{
  const span=document.createElement('b')
  span.setAttribute('aria-hidden','true')
  span.style.setProperty('--offset',(i*7/parts.length)+'%')
  span.textContent=piece
  el.append(span)
 })
}

// Use rendered line breaks so CJK punctuation, Latin words and emphasis stay together.
const bioCopy = new Map($$('#profile p').map(p=>[p,p.innerHTML]))
let readingWidth=0
function composeProfile(force=false){
 const width=$('#profile>div').clientWidth
 if(!width||(!force&&width===readingWidth))return
 readingWidth=width
 for(const [p,markup] of bioCopy)p.innerHTML=markup
 if(motion.matches||!CSS.supports('animation-timeline:view()'))return
 const fragments=[]
 for(const p of bioCopy.keys()){
  const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT)
  const lines=[],measure=document.createRange()
  let node,lastY=-Infinity
  while((node=walker.nextNode())){
   const bold=node.parentElement.tagName==='STRONG'
   for(let i=0;i<node.length;i++){
    measure.setStart(node,i);measure.setEnd(node,i+1)
    const r=measure.getBoundingClientRect()
    if(!lines.length||(r.width&&r.top-lastY>8)){
     lines.push(document.createElement('span'));lastY=r.top
    }
    const line=lines.at(-1)
    if(bold){
     if(line.lastChild?.nodeName!=='STRONG')line.append(document.createElement('strong'))
     line.lastChild.textContent+=node.data[i]
    }else line.append(node.data[i])
   }
  }
  const fragment=document.createDocumentFragment()
  for(const line of lines){
   const mask=document.createElement('span')
   mask.className='bio-mask'
   line.normalize();mask.append(line);fragment.append(mask)
  }
  fragments.push([p,fragment])
 }
 for(const [p,fragment] of fragments)p.replaceChildren(fragment)
}
new ResizeObserver(()=>composeProfile()).observe($('#profile>div'))
document.fonts.ready.then(()=>composeProfile(true))
motion.addEventListener('change',()=>composeProfile(true))


