function artwork(id,covers=["cover.webp"]){
 const art=covers.map(file=>'<img loading="lazy" decoding="async" alt="" src="media/'+id+'/'+file+'">').join('')
 return '<span class="picture" data-art="'+id+'"><span class="art">'+art+'</span></span>'
}
$('#filters').innerHTML=cats.map(c=>'<button data-filter="'+c+'">'+c+'</button>').join('')
function render(cat){
 selected=cat
 visible=projects.filter(p=>cat==='All'||p.type===cat)
 $$('#filters button').forEach(btn=>btn.setAttribute('aria-pressed',String(cat===btn.dataset.filter)))
 $('#total').textContent=num(visible.length)+' / '+num(projects.length)
 grid.innerHTML=visible.map(({id,title,type,tags,subtitle:sub,covers=["cover.webp"]})=>{


 return '<a class="card" href="#case/'+id+'">'+artwork(id,covers)+'<span class="meta">'+title+'</span><span class="summary">'+sub+'</span><span class="tags">'+[type,...tags].map(tag=>'<span>'+tag+'</span>').join('')+'</span></a>'
 }).join('')
 prepareMedia(grid)

}
if(document.documentElement.classList.contains('waiting')&&!location.hash.startsWith('#case/')){
 const reveal=new MutationObserver(()=>{
  if(document.documentElement.classList.contains('waiting'))return
  reveal.disconnect()
  if(!grid.children.length)render(selected)
 })
 reveal.observe(document.documentElement,{attributes:true,attributeFilter:['class']})
}else render(selected)

const filterBar=$('#filters'),filterStart=$('#filterStart')
function filterPosition(){
 return filterStart.getBoundingClientRect().bottom-document.querySelector('nav').offsetHeight
}
function syncFilter(){
 filterBar.classList.toggle('pinned',filterPosition()<=1)
}
addEventListener('scroll',syncFilter,{passive:true})
addEventListener('resize',syncFilter)
syncFilter()
filterBar.onclick=e=>{
 const cat=e.target.closest('button')?.dataset.filter
 if(!cat||cat===selected)return
 const delta=filterPosition(),target=scrollY+delta
 render(cat)
 // Anchor the first result even if a shorter list clamps scrollY.
 if(delta<0)scrollTo({top:target,behavior:'instant'})
 animate(grid,[{opacity:.38,transform:'translateY(7px)'},{opacity:1,transform:'none'}],300)
 syncFilter()
}

