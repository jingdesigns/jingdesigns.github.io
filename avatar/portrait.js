async function mountPortrait(el,dir='./',embedded=null){
 const T=THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-.5,.5,.55,-.55,.1,10)
 camera.position.set(0,.49,3)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const url=n=>embedded?embedded[n]:dir+n
 const load=async n=>{let t=await new T.TextureLoader().loadAsync(url(n));t.flipY=false;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t}
 const unpack=async name=>{
 if(!embedded&&typeof portraitFiles!=='undefined'&&portraitFiles[name]){
  const unpacked=await portraitFiles[name]
  if(unpacked)return unpacked
 }
 let r=await fetch(url(name));if(!r.ok)throw Error(r.status)
 let bytes=await r.arrayBuffer();return new Uint8Array(bytes)[0]===31?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes}
 let [atlas,yarn,dots,skinmap,relief,raw,pindata,woolData,accentData]=await Promise.all([load('atlas.webp'),load('yarn.webp'),load('freckles.png'),load('skin.webp'),load('relief.webp'),unpack('portrait.gz'),unpack('silk.gz'),unpack('wool.gz'),unpack('accents.gz')])
 yarn.wrapS=yarn.wrapT=T.RepeatWrapping
 const root=new T.Group();scene.add(root)
 const bones=['Head','Gaze.R','Gaze.L','Brow.R','Brow.L','Smile.R','Smile.L','Lip','Lid.R','Lid.L'].map(name=>Object.assign(new T.Bone(),{name}))
 root.add(bones[0])
 for(let j=1;j<10;j++)bones[j===1?8:j===2?9:0].add(bones[j])
 bones[0].position.y=.49
 bones[8].position.y=bones[9].position.y=(2174-1410)/2200-.49
 const sk=new T.Skeleton(bones)
 root.updateMatrixWorld(true);sk.calculateInverses()
 let offset=0
 function get(C,n){let b=offset;offset+=C.BYTES_PER_ELEMENT*n;return new C(raw.slice(b,offset))}
 const parts={}
 const vertexShader=`
 #include <common>
 #include <skinning_pars_vertex>
 attribute vec3 lighting;
 varying vec2 st;varying vec3 localP;
 varying vec3 irradiance;
 varying vec3 N,V;
 void main(){
 localP=position;st=uv;irradiance=lighting*lighting;
 #include <skinbase_vertex>
 #include <beginnormal_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 N=normalize(normalMatrix*objectNormal);
 V=(modelViewMatrix*vec4(transformed,1.)).xyz;
 gl_Position=projectionMatrix*vec4(V,1.);
 }`
 const fragmentShader=`
 uniform sampler2D atlas,dots,relief;uniform float turn,lips,eye,knit,blink;
 uniform vec3 tint;uniform float skin;
 uniform float metal,hair,frame,sweep;
 varying vec2 st;varying vec3 localP;
 varying vec3 irradiance;
 varying vec3 N,V;
 void main(){
 vec3 n=normalize(N); if(n.z<0.) n=-n;
 vec3 c=pow(texture2D(atlas,st).rgb,vec3(2.2))*tint;
 if(knit>.5){
  float strand=texture2D(atlas,st).r;
  vec2 grad=vec2(texture2D(atlas,st+vec2(.003,0.)).r,texture2D(atlas,st+vec2(0.,.003)).r)-strand;
  n=normalize(n-vec3(grad*.58,0.));
  float soft=pow(1.-abs(n.z),2.);
  c=c*vec3(.94,.955,.977)+vec3(.065,.06,.079)*soft;
 }
 float invalidHair=hair*smoothstep(.12,.29,c.b)*(1.-smoothstep(.344,.435,localP.y));
 c=mix(c,vec3(.041,.012,.009),invalidHair);
 float earZone=skin*smoothstep(.245,.292,abs(localP.x-.005))*(1.-smoothstep(.086,.133,localP.z))*smoothstep(.218,.256,localP.y)*(1.-smoothstep(.389,.439,localP.y));
 float earV=(localP.y-.330)/.087;
 float earU=(abs(localP.x-.005)-.305-.038*earV)/.073;
 float earRadius=length(vec2(earU,earV));
 float hairMark=earZone*smoothstep(.244,.279,abs(localP.x-.005));
 float bowl=exp(-pow(abs(earU+.09)/.52,2.)-pow(abs(earV-.02)/.53,2.));
 float creaseEar=exp(-pow(abs(earRadius-.59)/.106,2.))*smoothstep(-.73,.12,earU);
 float earRidge=exp(-pow(abs(earRadius-.81)/.144,2.));
 float innerArc=exp(-pow(abs(earU-.315+.35*earV*earV)/.145,2.)-pow(abs(earV-.03)/.55,2.));
 vec3 earSkin=vec3(.735,.273,.197)-vec3(.37,.203,.135)*bowl-vec3(.206,.112,.079)*creaseEar+vec3(.124,.077,.06)*earRidge+vec3(.132,.041,.03)*innerArc;
 c=mix(c,earSkin,hairMark);
 vec3 earN=normalize(vec3(sign(localP.x)*.42,earV*.43,1.));
 n=normalize(mix(n,earN,hairMark*.73));
  float clean=skin*(1.-smoothstep(.064,.075,abs(localP.x)))*smoothstep(.272,.288,localP.y)*(1.-smoothstep(.355,.367,localP.y))*smoothstep(.19,.24,localP.z);
 c=mix(c,vec3(.69,.25,.168),clean);
 float cheek=exp(-pow(abs(localP.x-.174)/.023,4.)-pow(abs(localP.y-.231)/.019,4.))*skin*smoothstep(.14,.22,localP.z);
 c=mix(c,vec3(.79,.365,.272),cheek);
 float pigment=texture2D(dots,vec2(localP.x*2.+.5,(.4-localP.y)*4.)).r;
 c*=mix(1.,pigment,skin*.92*smoothstep(.2,.24,localP.z));
 float ax=abs(localP.x-.004);
 float xLip=abs(st.x-.5)*.4;
 float yLip=.20-st.y*.18;
 float tLip=xLip/.069;
 float midLip=.142+.002*exp(-pow(abs(xLip-.021)/.014,2.))-.00065*exp(-pow(xLip/.010,2.))-.0013*tLip*tLip;
 float deltaLip=yLip-midLip;
 float above=(.015+.0041*exp(-pow(abs(xLip-.019)/.012,2.)))*pow(max(.0,1.-pow(tLip,1.75)),.82);
 float below=.029*pow(max(0.,1.-tLip*tLip),1.23);
 float shapeLip=smoothstep(-.008,.007,min(above-deltaLip,deltaLip+below))*(1.-smoothstep(.059,.073,xLip));
 float wet=lips*shapeLip*smoothstep(.222,.262,localP.z);
  float y=localP.y;
 float nose=(1.-smoothstep(.041,.094,ax))*smoothstep(.18,.205,y);
 float mouth=wet;
 float unify=max(skin,lips)*(1.-smoothstep(.19,.309,y))*(1.-nose)*(1.-mouth);
 float blush=exp(-pow(abs(ax-.133)/.075,2.)-pow(abs(y-.235)/.075,2.));
 vec3 dermal=vec3(.805,.344,.244)+vec3(.018,-.049,-.022)*blush;
 float speck=texture2D(dots,vec2(localP.x*2.+.5,(.40-max(.161,y))*4.)).r;
 dermal*=mix(1.,speck,smoothstep(.16,.24,y)*smoothstep(.14,.22,localP.z)*.86);
 c=mix(c,dermal,unify);
 float lipCrease=exp(-pow(abs(deltaLip)/.00165,2.))*wet;
 c*=1.-.23*lipCrease;
  float grain=texture2D(relief,st).r-.5;
 float side=abs(localP.y-.183);
 n=normalize(n+vec3(.28*wet*grain,.048*wet*grain,0.));
 float face=max(skin,lips)*smoothstep(.10,.22,localP.z);
 float u0=(abs(localP.x-.006)-.123)/.066;
 float socket=face*(1.-smoothstep(.92,1.25,abs(u0)))*smoothstep(.295,.325,y)*(1.-smoothstep(.39,.414,y));
 float tissue=face*(1.-socket)*(1.-smoothstep(.394,.426,y));
 float creaseTop=.379+.007*u0-.009*u0*u0-.016*pow(max(-u0,0.),3.);
 float fold=y-creaseTop;
 float contour=exp(-pow(abs(fold-.011)/.0035,2.));
 c*=1.-socket*(.26*contour+.15*exp(-abs(fold)*121.)-.083*exp(-pow(abs(fold-.006)/.003,2.)));
 float pore=0.;
 if(tissue>.001){
   vec2 q=localP.xy+localP.z*vec2(.22,-.29);
   vec3 grainA=texture2D(relief,vec2(.005,.003)+fract(q*vec2(4.39,3.20)) *vec2(.215,.99)).rrr;
   pore=grainA.r-.5;
   float fleck=texture2D(dots,vec2(localP.x*2.+.5,(.40-y)*4.)).r;
   c*=1.+tissue*(.71*pore-.32*(1.-fleck)*smoothstep(.18,.24,y));
   float grainB=texture2D(relief,vec2(.743,.003)+fract(q.yx*vec2(4.08,2.66)) *vec2(.25,.99)).r-.5;
   n=normalize(n+vec3(pore,grainB,0.)*tissue*.52);
 }
 float lidZone=socket*smoothstep(-.002,.007,fold)*(1.-smoothstep(.008,.024,fold));
 c=mix(c,vec3(.47,.166,.116),lidZone*.59);
 float veil=0.;
 if(skin>0.5&&blink>0.0001&&localP.z>.204&&localP.y>.294&&localP.y<.426){
  float u=(abs(localP.x-.006)-.123)/.066;
  float h=localP.y;
  float q=abs(u);
  float seam=.332+.017*u*u+.007*u;
  float top=creaseTop;
  float low=.314+.016*u*u+.004*u;
  float edge=mix(top,seam-.001,blink);
  float bottom=mix(low,seam+.001,blink);
  float area=(1.-smoothstep(1.04,1.34,q))*smoothstep(.300,.317,h)*(1.-smoothstep(.392,.421,h));
  float amt=smoothstep(.0,.19,blink)*area;
  float cover=max(smoothstep(edge-.0016,edge+.0016,h),1.-smoothstep(bottom-.002,bottom+.001,h));
  vec3 dermis=vec3(.74,.292,.207)*(.88+.12*smoothstep(.318,.373,h));
  float arc=exp(-pow((abs(h-edge-.013)/.0034),2.));
  float lidShade=1.-.12*arc-.23*exp(-abs(h-edge)*115.)-.19*smoothstep(.367,.403,h);
  vec3 lid=dermis*lidShade;
  veil=amt*cover; c=mix(c,lid,veil);
  float lash=1.-smoothstep(.0009,.0035,abs(h-edge));
  c=mix(c,vec3(.042,.014,.011),lash*amt*(1.-smoothstep(.85,1.13,q)));
 }


 vec3 rounded=normalize(vec3((localP.x-.004)*4.36,(y-.26)*2.65,sqrt(max(.055,1.-ax*ax*21.))));
 n=normalize(mix(n,vec3(rounded.x*cos(turn)+rounded.z*sin(turn),rounded.y,rounded.z*cos(turn)-rounded.x*sin(turn)),(unify*.16+wet*.09)*smoothstep(.12,.22,localP.z)));
 float under=lips*exp(-pow(abs(y-.108)/.026,2.)-pow(ax/.08,2.))*smoothstep(.22,.27,localP.z);
 n=normalize(mix(n,vec3(sin(turn),-.21,cos(turn)),under*.11));
 float key=max(dot(n,normalize(vec3(.59,.7,1.))),0.);
 float violet=max(dot(n,normalize(vec3(-1.,.12,-.12))),0.);
 float edge=max(dot(n,normalize(vec3(1.,.45,-.22))),0.);
 c*=vec3(.352,.339,.374)+mix(mix(irradiance,vec3(.29,.255,.26)+vec3(.07,.01,.46)*smoothstep(.0,.31,-localP.x),hairMark*.96),vec3(.32,.22,.24),veil*.82)*vec3(.76,.77,.886)+key*vec3(.235,.204,.183);
 c+=vec3(.286,.076,.87)*pow(violet,2.6)*(.16+hair*.26+max(skin,lips)*.39);
 c+=vec3(.38,.24,.16)*pow(edge,2.)*(.13+hair*.05);
 vec3 R=reflect(vec3(0.,0.,-1.),n);
 float glint=pow(max(0.,dot(R,normalize(vec3(.52,.63,1.)))),28.);
 float strip=pow(max(0.,1.-abs(R.x+.35*R.y+.56)),22.);
 c+=vec3(1.,.92,.86)*(glint+strip*.45)*(.006+metal*.19+frame*.275+hair*.012+wet*.055+eye*.027*(1.-veil));
 float glow=pow(max(0.,dot(n,normalize(vec3(.44,.39,1.)))),9.);
 float chin=exp(-pow(abs(y-.087)/.045,2.)-pow(ax/.077,2.));
 float cheekArc=exp(-pow(abs(y-.251)/.067,2.)-pow(abs(ax-.144)/.07,2.));
 float nostril=exp(-pow(abs(y-.193)/.015,2.)-pow(ax/.046,2.));
 c*=1.-tissue*(.16*nostril+.046*(1.-smoothstep(.058,.11,y)));
 c+=tissue*(vec3(.076,.054,.036)*(glow*.59+glint*.47+chin*.51+cheekArc*.35)+vec3(.10,.027,.29)*pow(violet,2.1));

 float labial=exp(-pow(abs(y-.106)/.015,2.)-pow(ax/.047,2.));
 float corner=exp(-pow(abs(y-.14)/.009,2.)-pow(abs(ax-.061)/.012,2.));
 float philtrum=exp(-pow(abs(y-.171)/.015,2.)-pow(ax/.014,2.));
 c*=1.-tissue*(.157*labial+.115*corner+.072*philtrum+.123*smoothstep(.46,.94,1.-n.z));
 c+=tissue*vec3(.042,.031,.022)*(chin*.62+cheekArc*.62)*max(n.z,0.);

 float softbox=pow(max(dot(n,normalize(vec3(.52,.02,1.))),0.),4.);
 float bounce=pow(max(dot(n,normalize(vec3(-.9,-.5,.10))),0.),3.);
 float faceLight=tissue*(1.-smoothstep(.26,.385,y))*(1.-wet*.82);
 c+=faceLight*(vec3(.143,.101,.067)*softbox+vec3(.21,.07,.46)*bounce);
 c*=1.-faceLight*.13*(1.-softbox)*(1.-bounce);
 float seam=wet*exp(-pow(abs(deltaLip)/.00128,2.));
 c*=1.-.30*seam;
 c+=wet*vec3(.06,.012,.006)*exp(-pow(abs(deltaLip+.009)/.011,2.));
 c+=vec3(.037,.019,.009)*pow(edge,2.)*(hair+knit);
 float lowerSatin=exp(-pow(abs(localP.y-.125)*85.,2.)-pow(ax*20.,2.));
 c+=lips*wet*vec3(.063,.015,.011)*lowerSatin;
 float shineLip=exp(-pow(abs(localP.y-.132)*275.,2.)-pow(ax*25.,2.));
 c+=vec3(1.,.72,.61)*wet*(.070+grain*.28)*shineLip;
 c+=vec3(.59,.48,.95)*metal*.26*exp(-pow(abs(V.x+.46*V.y-sweep)*28.,2.));
 gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.454545)),1.);
 }`
 const skinTurn={value:0},closing={value:0}
 const names=['Hair','Beanie','Lips','Face','Frame','Eye.R','Eye.L','Cuff']
 names.forEach((name,j)=>{
 const i=[0,1,4,5,6,13,14,15][j],wool=i===1||i===15
 const [n,count]=get(Uint32Array,2),geo=new T.BufferGeometry()
 function attr(key,arr,size,norm=false){geo.setAttribute(key,new T.BufferAttribute(arr,size,norm))}
 attr('position',Float32Array.from(get(Int16Array,n*3),a=>a/30000),3)
 attr('uv',Float32Array.from(get(Uint16Array,n*2),x=>x/(wool?2048:65535)),2)
 attr('skinIndex',get(Uint8Array,n*4),4)
 attr('skinWeight',get(Uint8Array,n*4),4,true)
 attr("lighting",Float32Array.from(get(Uint8Array,n*3),x=>x/120),3)
 geo.setIndex(new T.BufferAttribute(get(Uint32Array,count),1));geo.computeVertexNormals()
 if(j===2||j===3){
 const pos=geo.attributes.position,no=geo.attributes.normal,q=new T.Vector3(),smooth=T.MathUtils.smoothstep,ns=get(Int8Array,n*3)
 for(let i=0;i<n;i++){
 const x=Math.abs(pos.getX(i)-.004),h=pos.getY(i)
 const w=(1-smooth(h,.189,.245))*(1-smooth(h,.18,.205)*(1-smooth(x,.048,.088)))
 if(w>0){q.fromBufferAttribute(no,i).lerp(new T.Vector3().fromArray(ns,3*i).multiplyScalar(1/127),w).normalize();no.setXYZ(i,q.x,q.y,q.z)}
 }}
 const uniform=value=>({value})
 const mat=new T.ShaderMaterial({uniforms:{turn:skinTurn,blink:closing,atlas:uniform(wool?yarn:i===4?skinmap:atlas),relief:uniform(relief),dots:uniform(dots),lips:uniform(+(i===4)),eye:uniform(+(i===13||i===14)),knit:uniform(+wool),tint:uniform(new T.Vector3(...({0:[.78,.64,.73],4:[1,1,1],1:[.89,.83,.91],5:[1,.94,.96],6:[.45,.54,.78]}[i]||[1,1,1]))),skin:uniform(+[5,13,14].includes(i)),hair:uniform(+(i===0)),metal:uniform(+name.startsWith('Pin')),frame:uniform(+(i===6)),sweep:uniform(-2)},vertexShader,fragmentShader,side:T.DoubleSide})
 if([0,1,4,7].includes(j)){
 const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.position.y=-.49;mesh.frustumCulled=false;bones[0].add(mesh);parts[name]=mesh;return
 }
 const o=new T.SkinnedMesh(geo,mat);o.name=name;o.frustumCulled=false;o.normalizeSkinWeights();root.add(o);o.bind(sk,new T.Matrix4());parts[name]=o
 })
 for(const name of ['Upper lashes.R','Upper lashes.L','Ear root.R','Ear root.L']){
  const n=get(Uint32Array,1)[0],k=get(Uint32Array,1)[0],g=new T.BufferGeometry(),b=new T.InterleavedBuffer(get(Float32Array,9*n),9)
  for(const [j,key] of ['position','colorA','closed'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(b,3,3*j))
  g.setIndex(new T.BufferAttribute(get(Uint32Array,k),1));g.computeVertexNormals()
  const lash=name.startsWith('Upper'),left=name.endsWith('.L')
  const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{blink:closing,isLash:{value:+lash},lidScale:{value:1}},vertexShader:`
   attribute vec3 colorA,closed;uniform float blink,lidScale,isLash;varying vec3 tone,no;
   void main(){vec3 p=mix(position,closed,blink);p.y+=(p.y-.34727)*(lidScale-1.)*isLash;
   tone=colorA;no=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
  `,fragmentShader:`
   uniform float isLash;varying vec3 tone,no;
   void main(){vec3 n=normalize(no);float k=max(dot(n,normalize(vec3(.59,.76,1.))),0.);
   float rim=pow(max(-n.x,0.),2.4);
   vec3 col=tone*(.48+.38*k)+vec3(.116,.024,.39)*rim;
   gl_FragColor=vec4(pow(mix(col,tone*.52,isLash),vec3(.4545)),1.);}
  `})
  const obj=new T.Mesh(g,material);obj.name=name;obj.position.y=-.49;bones[0].add(obj);parts[name]=obj
 }


 offset=0;raw=woolData
 const fabrics=[parts.Beanie,parts.Cuff].map(part=>{
  const g=part.geometry,lit=g.attributes.lighting,plain=new T.BufferAttribute(Float32Array.from(get(Uint8Array,lit.count*3),x=>x/120),3)
  return show=>g.setAttribute('lighting',show?lit:plain)
 })
 function setPins(show){
 for(let [name,obj] of Object.entries(parts))if(name.startsWith('Pin.'))obj.visible=show
 fabrics.forEach(f=>f(show))
 }
 offset=0;raw=pindata
 const clock={value:0},heading={value:0},jewels=[]
 function jewel(part,pos,pin){
  const a=new T.Box3().setFromArray(pos),mid=a.getCenter(new T.Vector3()),span=a.getSize(new T.Vector3());
  const [dx,dy]=[[-1,1],[-1,-1],[1,-.4],[1,-1],[-1,-.55],[0,1],[1,.37]][part-4];
  let best=-999,anchor=new T.Vector3();
  for(let i=0;i<pos.length;i+=3){
   const score=(pos[i]-mid.x)*dx/span.x+(pos[i+1]-mid.y)*dy/span.y+.38*(pos[i+2]-mid.z)/span.z;
   if(score>best){best=score;anchor.fromArray(pos,i)}
  }
  const geo=new T.PlaneGeometry(.181,.181);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,uniforms:{time:clock,heading,phase:{value:[0,3.7,1.93,4.9,2.68,.97,5.85][part-4]},tint:{value:part%2?new T.Vector3(1,.71,.41):new T.Vector3(.43,.77,1)}},
  vertexShader:`varying vec2 v;void main(){v=uv-.5;vec4 pt=modelViewMatrix*vec4(0.,0.,0.,1.);pt.xy+=position.xy;pt.z+=.0036;gl_Position=projectionMatrix*pt;}`,
  fragmentShader:`varying vec2 v;uniform float phase,time,heading;uniform vec3 tint;
  void main(){
    float f=time*1.53+phase+heading*2.4;
    float pulse=pow(.5+.5*cos(f),11.);
    float spark=.116+.884*pulse;
    float a=.17+.17*sin(f*.76)+heading*.23;
    vec2 p=abs(mat2(cos(a),sin(a),-sin(a),cos(a))*v)/(.52+.48*spark);
    float r=length(p);
    float rays=exp(-min(p.x,p.y)*164.-r*9.);
    float star=exp(-r*r*1940.)+1.44*rays;
    vec3 outRGB=tint*(.108+.58*spark)*exp(-length(v)*10.)+mix(tint,vec3(1.),.72)*star*spark;
    gl_FragColor=vec4(outRGB*(1.-smoothstep(.3,.5,length(v))),1.);
  }`});
  const obj=new T.Mesh(geo,mat);obj.position.copy(anchor);obj.renderOrder=10;obj.name='Glint';pin.add(obj);jewels.push(obj);
 }

 
 let pid=4
 for(const title of ['Ps','Ai','Figma','Knot','Cloud','Spectrum','Prism']){
 const [n,count]=get(Uint32Array,2),data=get(Float32Array,n*10)
 const geo=new T.BufferGeometry(),buffer=new T.InterleavedBuffer(data,10)
 for(const [key,size,start] of [['position',3,0],['normal',3,3],['pigment',3,6],['silver',1,9]])geo.setAttribute(key,new T.InterleavedBufferAttribute(buffer,size,start))
 geo.setIndex(new T.BufferAttribute(get(Uint32Array,count),1))
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time:clock,heading},vertexShader:`
 attribute vec3 pigment;attribute float silver;
 varying vec3 C,N,P;varying float m;
 void main(){
 C=pigment;N=normalMatrix*normal;m=silver;P=(position-vec3(0.,.49,0.))*5.3;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:`
 varying vec3 C,N,P;varying float m;uniform float time,heading;
 float sat(float x){return clamp(x,0.,1.);}
 void main(){
 vec3 n=normalize(N);if(n.z<0.)n=-n;
 vec3 l=normalize(vec3(.62,.55,.72));float key=sat(dot(n,l)),rim=pow(1.-abs(n.z),2.);
 float spec=pow(sat(dot(n,normalize(vec3(.42,.53,1.)))),22.);
 vec3 strip=vec3(.43,.19,1.)*sat(-n.x+.22*n.y)+vec3(.17,.68,1.)*sat(n.x+.26*n.y);
 float stripe=exp(-pow(abs(fract(P.x*.29+P.y*.136+heading*.23-time*.123)-.5)*22.,2.));
 vec3 metal=mix(vec3(.36,.25,.27),vec3(1.,.946,.87),sat(.12+.74*key+.52*sin(n.y*9.+n.x*4.)+.42*rim));
 metal=metal*vec3(.79,.81,1.)+vec3(.88,.89,1.)*stripe+.24*strip;
 vec3 enamel=C*(.89+.14*key)+.094*spec+.12*rim;
 enamel+=stripe*(.115+.27*rim)*vec3(.87,.98,1.)+.08*strip;
 gl_FragColor=vec4(mix(enamel,metal,m),1.);
 }`})
 const pin=new T.Mesh(geo,mat);pin.name='Pin.'+title;pin.position.y=-.49;bones[0].add(pin);parts[pin.name]=pin
 let metal=[]
 for(let i=0;i<n;i++)if(data[i*10+9]>.5)metal.push(data[i*10],data[i*10+1],data[i*10+2])
 jewel(pid++,metal,pin)
 }
 raw=accentData;offset=0
 for(const name of ['Lens.R','Lens.L','Filaments']){
 if(name==='Filaments'){
 const count=get(Uint32Array,1)[0],N=count*36,P=get(Int16Array,N*3),C=get(Uint8Array,count),W=get(Uint8Array,N)
 const geo=new T.BufferGeometry(),pos=new Float32Array(6*N),dir=new Float32Array(6*N),param=new Float32Array(6*N),idx=new Uint32Array(count*35*6)
 let j=0
 for(let i=0;i<N;i++){
 const t=i%36,a=t?i-1:i,b=t<35?i+1:i
 for(let k=0;k<6;k++){pos[i*6+k]=P[3*i+k%3]/30000;dir[i*6+k]=P[3*b+k%3]-P[3*a+k%3]}
 for(let l=0;l<2;l++){let x=6*i+3*l;param[x]=2*l-1;param[x+1]=C[Math.floor(i/36)]*.01;param[x+2]=W[i]/100}
 if(t){let q=i*2;idx.set([q-2,q-1,q,q,q-1,q+1],j);j+=6}
 }
 for(const [key,v] of Object.entries({position:pos,flow:dir,params:param}))geo.setAttribute(key,new T.BufferAttribute(v,3))
 geo.setIndex(new T.BufferAttribute(idx,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:`
 attribute vec3 flow,params;varying vec3 tint;varying float edge,amt;
 void main(){
 vec3 T=normalize(normalMatrix*flow);vec4 p=modelViewMatrix*vec4(position,1.);
 p.xy+=normalize(vec2(T.y,-T.x))*params.x*(.00052+.00038*params.z);
 gl_Position=projectionMatrix*p;edge=params.x;amt=params.z;
 float shine=exp(-23.*pow(abs(dot(T,normalize(vec3(.46,.7,1.)))),2.));
 float rim=smoothstep(.04,.36,-position.x);
 tint=(vec3(.29,.155,.111)+rim*vec3(.11,.038,.28))*params.y+shine*vec3(.19,.124,.102)*params.y;
 }`,fragmentShader:`varying vec3 tint;varying float edge,amt;
 void main(){gl_FragColor=vec4(tint,.43*amt*(1.-smoothstep(.12,1.,abs(edge))));}`})
 const mesh=new T.Mesh(geo,mat);mesh.position.y=-.49;mesh.name=name;mesh.renderOrder=3;bones[0].add(mesh);parts[name]=mesh;continue}
 const [n,k]=get(Uint32Array,2),g=new T.BufferGeometry(),vertices=new T.InterleavedBuffer(get(Float32Array,n*6),6)
 g.setAttribute('position',new T.InterleavedBufferAttribute(vertices,3,0));g.setAttribute('pigment',new T.InterleavedBufferAttribute(vertices,3,3))
 g.setIndex(new T.BufferAttribute(get(Uint32Array,k),1));g.computeVertexNormals()
 const fiber=name==='Filaments'
 const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{heading},vertexShader:`
 varying vec3 col,ray,pt;attribute vec3 pigment;
 void main(){col=pigment;ray=normalMatrix*normal;pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:fiber?`varying vec3 col,pt;void main(){
 gl_FragColor=vec4(col+vec3(.085,.035,.21)*smoothstep(.1,.39,-pt.x),.68);}`:`
 varying vec3 ray,pt;uniform float heading;
 void main(){vec3 n=normalize(ray);float f=1.-abs(n.z);
 float line=exp(-pow(abs(pt.x+.31*(pt.y-.31)+.197-heading*.16)*90.,2.));
 float v=smoothstep(.055,.25,abs(pt.x));
 gl_FragColor=vec4(mix(vec3(.59,.45,.94),vec3(.93,.86,1.),line),.019+.048*v+.105*line+.052*f);
 }`})
 const mesh=new T.Mesh(g,material);mesh.position.y=-.49;mesh.name=name;mesh.renderOrder=fiber?3:2;bones[0].add(mesh);parts[name]=mesh
 }

 const sparkles=[]
 for(let [j,x,y,z,radius] of [[0, -0.08454545587301254, 0.35499998927116394, 0.29201918840408325, 0.0037], [0, -0.07863636314868927, 0.34863635897636414, 0.29096418619155884, 0.00155], [1, 0.1568181812763214, 0.3604545593261719, 0.2857925593852997, 0.0037], [1, 0.1627272665500641, 0.3540908992290497, 0.2836718261241913, 0.00155]]){
 const dot=new T.Mesh(new T.SphereGeometry(radius,12,8),new T.MeshBasicMaterial({color:0xfffafa}))
 dot.position.set(x,y-(2174-1410)/2200,z);bones[j+1].add(dot);sparkles.push(dot)
 }


 const canvas=renderer.domElement;el.append(canvas)
 let quality=1
 const sizeToView=()=>{let w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
 quality=Math.max(.47,Math.min(1.85,el.getBoundingClientRect().width/w*Math.max(1.65,devicePixelRatio),820/w));renderer.setPixelRatio(quality);renderer.setSize(Math.round(w*1.44),h,false);camera.right=Math.max(.5,.55*w/h);camera.left=-camera.right;camera.top=camera.right*h/w;camera.bottom=-camera.top;camera.right*=1.44;camera.left=-camera.right;camera.updateProjectionMatrix()}
 const resize=new ResizeObserver(sizeToView)
 resize.observe(el)
 const ac=new AbortController(),on=(o,k,f)=>o.addEventListener(k,f,{signal:ac.signal})
 on(window,"resize",sizeToView)
 let mx=0,my=0,px=0,py=0,drag=null,mode=0,raf,last=0
 const clamp=a=>Math.min(1,Math.max(-1,a)),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let interacted=performance.now(),idle=0,lookX=0,lookY=0,driftX=0,driftY=0,nextLook=0,beat=0
 function wake(){interacted=performance.now();nextLook=0;idle=0}
 for(const event of ['pointermove','pointerdown','pointerup','keydown','pointercancel'])on(window,event,wake)
 on(document,'visibilitychange',wake)
 function pose(k){if(!Number.isInteger(k)||k<0||k>3)return;wake();mode=k;el.dispatchEvent(new CustomEvent('pose',{detail:k}))}
 on(window,'pointermove',e=>{
 if(drag){px=clamp(drag.yaw+(e.clientX-drag.x)/190);py=clamp(drag.pitch+(e.clientY-drag.y)/165);return}
 if(e.target.closest?.('button')){mx=my=0;return}
 const r=el.getBoundingClientRect();mx=clamp((e.clientX-r.x-r.width/2)/(innerWidth*.42));my=clamp((e.clientY-r.y-r.height*.62)/(innerHeight*.45))})
 on(el,'pointerdown',e=>{px=head.rotation.y/.52;py=head.rotation.x/.23;drag={x:e.clientX,y:e.clientY,yaw:px,pitch:py};el.setPointerCapture(e.pointerId)})
 on(el,'pointerup',e=>{if(drag&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<7)pose((mode+1)%4);drag=null;px=py=0;mx=my=0})
 on(el,'pointercancel',()=>{drag=null;px=py=mx=my=0})
 on(document.documentElement,'pointerleave',()=>mx=my=0)
 const [head,r,l,br,bl,sr,sl,lip,er,elid]=bones
 let nextBlink=performance.now()+2500+Math.random()*1800,forced=null,peakSeen=false
 const ramp=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 function updateEyes(now,frameTime){
  const elapsed=now-nextBlink
  let k=0
  if(elapsed>=0){
   if((frameTime>145 || elapsed>=320) && !peakSeen){k=1;peakSeen=true}
   else if(frameTime>145){nextBlink=now+3100+Math.random()*3400;peakSeen=false}
   else if(elapsed<104)k=ramp(elapsed/104)
   else if(!peakSeen||elapsed<145){k=1;peakSeen=true}
   else if(elapsed<320)k=1-ramp((elapsed-145)/175)
   else {nextBlink=now+3100+Math.random()*3400;peakSeen=false}
  }
  const amount=forced??(reduced?0:k)
  closing.value=amount
  for(let j=0;j<sparkles.length;j++){
   const dot=sparkles[j],scale=1-ramp((amount-(j%2?.36:.23))/.15)
   dot.scale.setScalar(scale);dot.visible=scale>.005
  }
 }
 on(document,'visibilitychange',()=>{nextBlink=performance.now()+1800+Math.random()*2300;peakSeen=false})


 const velocity={x:0,y:0,z:0}
 function follow(axis,target,dt){
  const w=drag?23:14,decay=Math.exp(-dt*w),delta=head.rotation[axis]-target,v=velocity[axis],t=(v+w*delta)*dt
  velocity[axis]=(v-w*t)*decay
  return target+(delta+t)*decay
 }
 const [stud,hinge,silverMeshes]=[[-0.289,0.278,0.048],[-0.302,0.241,0.077],[["Huggie.R",0,1,[-0.000813,-0.004611,-0.001593,0.001358,-0.004448,-0.002679,0.003165,-0.003093,-0.003583,0.004124,-0.00091,-0.004062,0.003978,0.001518,-0.003989,0.002767,0.003539,-0.003383,0.000813,0.004611,-0.002407,-0.001358,0.004448,-0.001321,-0.003165,0.003093,-0.000417,-0.004124,0.00091,6.2e-05,-0.003978,-0.001518,-1.1e-05,-0.002767,-0.003539,-0.000617,-0.002796,-0.002371,0.001812,-0.00134,-0.004131,0.000976,0.000777,-0.004828,-1e-06,0.002986,-0.004275,-0.000856,0.004697,-0.00262,-0.00136,0.005449,-0.000306,-0.001379,0.005043,0.002046,-0.000908,0.003587,0.003806,-7.2e-05,0.00147,0.004503,0.000905,-0.000739,0.00395,0.00176,-0.00245,0.002295,0.002265,-0.003203,-1.9e-05,0.002284,-0.002326,-0.000949,0.004546,-0.001754,-0.003196,0.003807,-0.000143,-0.004759,0.002871,0.002076,-0.005221,0.001987,0.004308,-0.004458,0.001393,0.005956,-0.002673,0.001247,0.006576,-0.000346,0.00159,0.006004,0.001901,0.002328,0.004393,0.003465,0.003264,0.002174,0.003926,0.004148,-5.9e-05,0.003163,0.004742,-0.001706,0.001378,0.004888,-0.00145,-0.000894,0.007249,-0.001334,-0.003183,0.006432,-6e-05,-0.005006,0.005446,0.00203,-0.005876,0.004556,0.004377,-0.005558,0.003999,0.006352,-0.004139,0.003925,0.007425,-0.001998,0.004354,0.007309,0.000291,0.005171,0.006035,0.002114,0.006157,0.003945,0.002983,0.007048,0.001598,0.002666,0.007605,-0.000377,0.001246,0.007679,-0.000673,-0.001543,0.01002,-0.000816,-0.003778,0.009069,0.000251,-0.005683,0.007994,0.00224,-0.006747,0.007084,0.00462,-0.006685,0.006582,0.006752,-0.005514,0.006623,0.008066,-0.003548,0.007196,0.008208,-0.001313,0.008147,0.007142,0.000592,0.009221,0.005152,0.001656,0.010131,0.002772,0.001594,0.010633,0.00064,0.000423,0.010592,-6.7e-05,-0.002646,0.01282,-0.000372,-0.004793,0.011717,0.000558,-0.006708,0.01054,0.002475,-0.007878,0.009603,0.004864,-0.007988,0.009157,0.007086,-0.007011,0.009323,0.008545,-0.005207,0.010055,0.00885,-0.00306,0.011157,0.00792,-0.001145,0.012335,0.006003,2.5e-05,0.013272,0.003614,0.000136,0.013717,0.001392,-0.000842,0.013552,0.000356,-0.004089,0.015601,-5.8e-05,-0.006133,0.014348,0.000778,-0.008025,0.013068,0.00264,-0.009258,0.012101,0.005028,-0.009501,0.011709,0.007304,-0.00869,0.011996,0.008857,-0.007041,0.012884,0.009271,-0.004997,0.014137,0.008435,-0.003105,0.015418,0.006573,-0.001872,0.016384,0.004185,-0.001629,0.016776,0.001909,-0.00244,0.01649,0.000588,-0.005815,0.018314,0.000103,-0.007743,0.016911,0.000875,-0.009588,0.015526,0.002696,-0.010855,0.014529,0.005079,-0.011206,0.014187,0.007386,-0.010546,0.014592,0.008997,-0.009052,0.015636,0.009482,-0.007125,0.017039,0.008711,-0.00528,0.018425,0.006889,-0.004012,0.019422,0.004506,-0.003661,0.019763,0.0022,-0.004321,0.019358,0.000631,-0.007765,0.02091,0.0001,-0.009566,0.019363,0.000827,-0.011349,0.017876,0.002617,-0.012637,0.016848,0.00499,-0.013084,0.016555,0.007311,-0.012571,0.017074,0.008957,-0.011235,0.018267,0.009488,-0.009434,0.019814,0.008762,-0.007651,0.021301,0.006972,-0.006363,0.022329,0.004598,-0.005916,0.022622,0.002278,-0.006429,0.022103,0.000484,-0.0099,0.023345,-7.1e-05,-0.011562,0.021657,0.00063,-0.013269,0.020071,0.002397,-0.014564,0.019012,0.004757,-0.015098,0.018764,0.007078,-0.01473,0.019393,0.008738,-0.013558,0.02073,0.009293,-0.011896,0.022418,0.008592,-0.010189,0.024004,0.006825,-0.008894,0.025063,0.004465,-0.00836,0.025311,0.002144,-0.008728,0.024682,0.000155,-0.012164,0.025573,-0.000406,-0.013673,0.023749,0.00028,-0.015292,0.022067,0.002029,-0.016586,0.020978,0.004372,-0.01721,0.020775,0.006681,-0.016995,0.02151,0.008338,-0.016,0.022988,0.008898,-0.014492,0.024813,0.008212,-0.012873,0.026494,0.006463,-0.011579,0.027583,0.004121,-0.010955,0.027787,0.001811,-0.01117,0.027052,-0.000352,-0.014525,0.027559,-0.000899,-0.015865,0.025604,-0.000211,-0.017382,0.02383,0.001526,-0.018667,0.022712,0.003847,-0.019377,0.02255,0.006131,-0.019322,0.023388,0.007765,-0.018515,0.025,0.008311,-0.017175,0.026955,0.007624,-0.015658,0.02873,0.005886,-0.014373,0.029847,0.003565,-0.013663,0.030009,0.001281,-0.013718,0.029171,-0.001024,-0.016928,0.029266,-0.001537,-0.018081,0.027185,-0.000833,-0.019479,0.025323,0.000897,-0.020749,0.024178,0.003191,-0.021551,0.024057,0.005434,-0.021669,0.024993,0.007024,-0.021072,0.026734,0.007537,-0.019919,0.028815,0.006833,-0.018521,0.030677,0.005103,-0.017251,0.031822,0.002809,-0.016449,0.031943,0.000566,-0.016331,0.031007,-0.001851,-0.019336,0.030665,-0.002305,-0.020278,0.028468,-0.001568,-0.021542,0.026524,0.000163,-0.022789,0.025354,0.002423,-0.023686,0.025272,0.004607,-0.023991,0.026299,0.00613,-0.023624,0.02816,0.006584,-0.022682,0.030357,0.005847,-0.021418,0.0323,0.004117,-0.020171,0.03347,0.001857,-0.019274,0.033553,-0.000327,-0.018969,0.032526,-0.002813,-0.021698,0.031731,-0.003181,-0.022403,0.029431,-0.00239,-0.023514,0.027416,-0.000654,-0.024734,0.026226,0.001563,-0.025734,0.026178,0.003667,-0.026248,0.027287,0.005094,-0.026137,0.029254,0.005461,-0.025432,0.031554,0.004671,-0.024321,0.033569,0.002935,-0.023102,0.034759,0.000718,-0.022101,0.034807,-0.001386,-0.021587,0.033698,-0.003896,-0.023975,0.032445,-0.004143,-0.024417,0.030065,-0.003275,-0.025357,0.027996,-0.001524,-0.026541,0.026791,0.00064,-0.027653,0.026773,0.002637,-0.028395,0.027947,0.003933,-0.028567,0.029999,0.00418,-0.028124,0.032379,0.003312,-0.027185,0.034448,0.001562,-0.026001,0.035653,-0.000602,-0.024889,0.035671,-0.0026,-0.024147,0.034497,-0.005075,-0.02612,0.032794,-0.005161,-0.026274,0.030367,-0.004187,-0.027025,0.028268,-0.002415,-0.028171,0.027059,-0.000318,-0.029405,0.027063,0.001541,-0.030397,0.028279,0.002664,-0.03088,0.030383,0.00275,-0.030726,0.032809,0.001776,-0.029975,0.034909,3e-06,-0.028829,0.036118,-0.002094,-0.027595,0.036114,-0.003952,-0.026603,0.034897,-0.006327,-0.028089,0.03277,-0.006207,-0.027939,0.030345,-0.005097,-0.028493,0.028252,-0.003294,-0.029603,0.027052,-0.001282,-0.030971,0.027067,0.0004,-0.03223,0.028293,0.001302,-0.033044,0.030401,0.001182,-0.033194,0.032826,7.2e-05,-0.03264,0.034919,-0.001731,-0.03153,0.036119,-0.003742,-0.030162,0.036104,-0.005425,-0.028903,0.034878,-0.007624,-0.029843,0.032371,-0.007252,-0.029391,0.03001,-0.005975,-0.029755,0.027971,-0.004137,-0.030837,0.026801,-0.00223,-0.032347,0.026813,-0.000764,-0.033881,0.028004,-0.000133,-0.035027,0.030055,-0.000506,-0.035479,0.032416,-0.001782,-0.035115,0.034455,-0.00362,-0.034033,0.035626,-0.005528,-0.032523,0.035614,-0.006993,-0.030989,0.034422,-0.008937,-0.031343,0.031603,-0.008273,-0.03062,0.029376,-0.006807,-0.030823,0.027445,-0.004932,-0.031897,0.026327,-0.003151,-0.033554,0.026321,-0.001941,-0.035351,0.027429,-0.001625,-0.036805,0.029353,-0.00229,-0.037527,0.03158,-0.003755,-0.037324,0.033511,-0.00563,-0.03625,0.034629,-0.007412,-0.034593,0.034635,-0.008622,-0.032797,0.033527,-0.010218,-0.032534,0.030467,-0.009232,-0.031613,0.028443,-0.007566,-0.031721,0.026673,-0.005667,-0.03283,0.025632,-0.004044,-0.034642,0.025598,-0.003131,-0.036671,0.026581,-0.003174,-0.038375,0.028318,-0.004161,-0.039296,0.030342,-0.005827,-0.039188,0.032111,-0.007726,-0.038079,0.033153,-0.009349,-0.036267,0.033186,-0.010261,-0.034238,0.032203,-0.011412,-0.033372,0.028973,-0.010087,-0.032366,0.027197,-0.008229,-0.032482,0.02563,-0.006337,-0.03369,0.024691,-0.004917,-0.035664,0.024632,-0.004349,-0.037877,0.025469,-0.004787,-0.039735,0.026977,-0.006111,-0.040741,0.028753,-0.007969,-0.040625,0.03032,-0.009861,-0.039418,0.031258,-0.011281,-0.037443,0.031317,-0.011849,-0.03523,0.030481,-0.012376,-0.033762,0.027102,-0.010696,-0.032865,0.025588,-0.008687,-0.033171,0.02425,-0.006887,-0.034597,0.023449,-0.005777,-0.036762,0.023398,-0.005656,-0.039085,0.024111,-0.006556,-0.040944,0.025397,-0.008236,-0.04184,0.026912,-0.010245,-0.041534,0.028249,-0.012046,-0.040108,0.029051,-0.013155,-0.037943,0.029102,-0.013276,-0.03562,0.028389,-0.012722,-0.033591,0.024762,-0.010687,-0.0332,0.023488,-0.008675,-0.034051,0.022417,-0.007226,-0.035917,0.021836,-0.006727,-0.038297,0.021902,-0.007313,-0.040554,0.022595,-0.008826,-0.042084,0.023731,-0.010861,-0.042475,0.025006,-0.012873,-0.041624,0.026077,-0.014322,-0.039758,0.026657,-0.014821,-0.037378,0.026592,-0.014235,-0.035121,0.025898,-0.011186,-0.033389,0.021593,-0.009233,-0.034462,0.020617,-0.008021,-0.036482,0.020011,-0.007876,-0.03891,0.019938,-0.008835,-0.041093,0.020418,-0.010643,-0.042448,0.021321,-0.012814,-0.042611,0.022407,-0.014767,-0.041538,0.023383,-0.015979,-0.039518,0.023989,-0.016124,-0.03709,0.024062,-0.015165,-0.034907,0.023582,-0.013357,-0.033552,0.022679,-0.009206,-0.035625,0.018189,-0.008797,-0.037977,0.017717,-0.009548,-0.040291,0.017736,-0.011256,-0.041948,0.01824,-0.013465,-0.042503,0.019095,-0.015583,-0.041808,0.020071,-0.017041,-0.04005,0.020907,-0.01745,-0.037698,0.021379,-0.016699,-0.035384,0.02136,-0.014991,-0.033727,0.020856,-0.012782,-0.033172,0.020001,-0.010664,-0.033866,0.019025,-0.009674,-0.037051,0.015454,-0.010294,-0.039378,0.015112,-0.011941,-0.041163,0.015258,-0.014174,-0.041926,0.015852,-0.016393,-0.041465,0.016736,-0.018004,-0.039901,0.017672,-0.018576,-0.037654,0.01841,-0.017956,-0.035327,0.018753,-0.016308,-0.033542,0.018607,-0.014076,-0.032779,0.018013,-0.011857,-0.033241,0.017129,-0.010246,-0.034804,0.016193,-0.01055,-0.037105,0.01275,-0.011623,-0.039246,0.012321,-0.013598,-0.040666,0.012395,-0.015945,-0.040983,0.012952,-0.018035,-0.040114,0.013843,-0.019309,-0.038291,0.014829,-0.019425,-0.036002,0.015646,-0.018352,-0.033861,0.016075,-0.016377,-0.032442,0.016001,-0.01403,-0.032124,0.015445,-0.01194,-0.032993,0.014554,-0.010666,-0.034817,0.013568,-0.011327,-0.036456,0.00998,-0.01264,-0.038422,0.009407,-0.014772,-0.039593,0.009366,-0.017152,-0.039655,0.009867,-0.019142,-0.038592,0.010778,-0.020208,-0.036687,0.011853,-0.020066,-0.034453,0.012804,-0.018753,-0.032487,0.013378,-0.01662,-0.031316,0.013419,-0.014241,-0.031254,0.012917,-0.012251,-0.032317,0.012007,-0.011184,-0.034222,0.010932,-0.011933,-0.035355,0.00718,-0.013393,-0.037159,0.006449,-0.015614,-0.038137,0.006284,-0.018004,-0.038025,0.006729,-0.01992,-0.036855,0.007666,-0.02085,-0.03494,0.008843,-0.020544,-0.032792,0.009945,-0.019085,-0.030988,0.010676,-0.016864,-0.030011,0.010841,-0.014474,-0.030122,0.010396,-0.012558,-0.031292,0.009459,-0.011628,-0.033207,0.008282,-0.012356,-0.033911,0.004399,-0.013909,-0.035559,0.00351,-0.016184,-0.036371,0.003223,-0.018573,-0.036128,0.003615,-0.020435,-0.034895,0.004581,-0.021271,-0.033003,0.005863,-0.020857,-0.030959,0.007116,-0.019304,-0.029311,0.008005,-0.017029,-0.028499,0.008292,-0.01464,-0.028743,0.007899,-0.012778,-0.029975,0.006933,-0.011942,-0.031867,0.005652,-0.012589,-0.032186,0.001686,-0.0142,-0.03368,0.000643,-0.016507,-0.03434,0.000237,-0.01889,-0.033989,0.000579,-0.020711,-0.03272,0.001576,-0.021482,-0.030875,0.002961,-0.020997,-0.028947,0.004364,-0.019385,-0.027453,0.005407,-0.017079,-0.026793,0.005812,-0.014696,-0.027144,0.00547,-0.012875,-0.028412,0.004473,-0.012103,-0.030258,0.003088,-0.012631,-0.030235,-0.00091,-0.014278,-0.031571,-0.002103,-0.016598,-0.032084,-0.002622,-0.018972,-0.031637,-0.002328,-0.020762,-0.030349,-0.0013,-0.021488,-0.028566,0.000186,-0.020957,-0.026765,0.001733,-0.019311,-0.025429,0.002926,-0.01699,-0.024916,0.003445,-0.014617,-0.025363,0.003151,-0.012827,-0.026651,0.002123,-0.0121,-0.028434,0.000637,-0.012485,-0.028103,-0.003344,-0.014145,-0.029274,-0.004682,-0.016467,-0.02964,-0.005311,-0.018827,-0.029104,-0.005063,-0.020593,-0.027808,-0.004005,-0.021292,-0.026101,-0.002419,-0.020737,-0.024439,-0.000731,-0.019077,-0.023268,0.000607,-0.016755,-0.022902,0.001236,-0.014395,-0.023438,0.000988,-0.012629,-0.024734,-7.1e-05,-0.01193,-0.026441,-0.001656,-0.012155,-0.025836,-0.005573,-0.013811,-0.02683,-0.007051,-0.01612,-0.027045,-0.007787,-0.018463,-0.026421,-0.007583,-0.020212,-0.025127,-0.006494,-0.020898,-0.023508,-0.004813,-0.020338,-0.022,-0.002988,-0.018681,-0.021005,-0.00151,-0.016372,-0.02079,-0.000775,-0.014029,-0.021414,-0.000978,-0.01228,-0.022708,-0.002067,-0.011594,-0.024327,-0.003749,-0.011648,-0.023475,-0.007559,-0.013281,-0.024281,-0.009172,-0.015565,-0.024337,-0.010009,-0.017886,-0.023627,-0.009847,-0.019623,-0.022341,-0.00873,-0.020311,-0.020825,-0.006955,-0.019765,-0.019485,-0.005,-0.018131,-0.018679,-0.003388,-0.015847,-0.018623,-0.00255,-0.013526,-0.019333,-0.002712,-0.011789,-0.020619,-0.00383,-0.011101,-0.022135,-0.005604,-0.010976,-0.021072,-0.009266,-0.012566,-0.021669,-0.011007,-0.014809,-0.021551,-0.011943,-0.017103,-0.02075,-0.011822,-0.018833,-0.019479,-0.010677,-0.019537,-0.018081,-0.008815,-0.019024,-0.016928,-0.006734,-0.017434,-0.016331,-0.004993,-0.015191,-0.016449,-0.004057,-0.012897,-0.01725,-0.004178,-0.011167,-0.018521,-0.005323,-0.010463,-0.019919,-0.007185,-0.010149,-0.018664,-0.010665,-0.011673,-0.019031,-0.012526,-0.013857,-0.018726,-0.013553,-0.016117,-0.017829,-0.01347,-0.017847,-0.016582,-0.0123,-0.018584,-0.015318,-0.010357,-0.01813,-0.014376,-0.00816,-0.016607,-0.014009,-0.006299,-0.014423,-0.014314,-0.005272,-0.012163,-0.015211,-0.005354,-0.010432,-0.016458,-0.006524,-0.009695,-0.017722,-0.008468,-0.009187,-0.016302,-0.011731,-0.010614,-0.016413,-0.013698,-0.012718,-0.015899,-0.014807,-0.014935,-0.014898,-0.014759,-0.016671,-0.013679,-0.013569,-0.017461,-0.012568,-0.011554,-0.017094,-0.011863,-0.009254,-0.015667,-0.011752,-0.007287,-0.013563,-0.012266,-0.006178,-0.011346,-0.013266,-0.006226,-0.00961,-0.014486,-0.007416,-0.008819,-0.015597,-0.009431,-0.008104,-0.014025,-0.012445,-0.0094,-0.013853,-0.014497,-0.011398,-0.013111,-0.015671,-0.013562,-0.011999,-0.015653,-0.015312,-0.010815,-0.014448,-0.01618,-0.009876,-0.012379,-0.015933,-0.009433,-0.009999,-0.014637,-0.009605,-0.007947,-0.01264,-0.010347,-0.006773,-0.010476,-0.011459,-0.006791,-0.008725,-0.012643,-0.007996,-0.007857,-0.013583,-0.010065,-0.006925,-0.01188,-0.012794,-0.008048,-0.011397,-0.014897,-0.009907,-0.010406,-0.016114,-0.012004,-0.009172,-0.016118,-0.013776,-0.008026,-0.014909,-0.01475,-0.007275,-0.012809,-0.014664,-0.00712,-0.010383,-0.01354,-0.007603,-0.00828,-0.011682,-0.008594,-0.007063,-0.009585,-0.009828,-0.007059,-0.007812,-0.010974,-0.008268,-0.006839,-0.011725,-0.010367,-0.005673,-0.00991,-0.01277,-0.006575,-0.009097,-0.014878,-0.008258,-0.007838,-0.016104,-0.01027,-0.006471,-0.016119,-0.012073,-0.005361,-0.014919,-0.013182,-0.004807,-0.012826,-0.013302,-0.004957,-0.010401,-0.0124,-0.00577,-0.008293,-0.010717,-0.007029,-0.007067,-0.008705,-0.008396,-0.007052,-0.006903,-0.009506,-0.008252,-0.005793,-0.01006,-0.010345,-0.004376,-0.008158,-0.012371,-0.005007,-0.007012,-0.014422,-0.006472,-0.005478,-0.015613,-0.008379,-0.003967,-0.015626,-0.010217,-0.002884,-0.014455,-0.011493,-0.00252,-0.012417,-0.011866,-0.002972,-0.010055,-0.011236,-0.004118,-0.008004,-0.009771,-0.005652,-0.006813,-0.007864,-0.007163,-0.006801,-0.006026,-0.008246,-0.007971,-0.004749,-0.00861,-0.01001,-0.003062,-0.006656,-0.011603,-0.003378,-0.005202,-0.013528,-0.004589,-0.003406,-0.014635,-0.006371,-0.00175,-0.014629,-0.008246,-0.000676,-0.01351,-0.009712,-0.000474,-0.011579,-0.010376,-0.001197,-0.009353,-0.01006,-0.002651,-0.007428,-0.008849,-0.004446,-0.006321,-0.007067,-0.006103,-0.006327,-0.005192,-0.007176,-0.007446,-0.003726,-0.007379,-0.009377,-0.001783,-0.005468,-0.010467,-0.001739,-0.003764,-0.012203,-0.00265,-0.001733,-0.013186,-0.004273,7.9e-05,-0.013152,-0.006171,0.001189,-0.012111,-0.007837,0.001298,-0.010342,-0.008825,0.000377,-0.008318,-0.008869,-0.001327,-0.006582,-0.007957,-0.003358,-0.005599,-0.006335,-0.00517,-0.005632,-0.004436,-0.00628,-0.006673,-0.00277,-0.006389,-0.008443,-0.000592,-0.004632,-0.008971,-0.000153,-0.002775,-0.010481,-0.000718,-0.000562,-0.011318,-0.002137,0.001414,-0.01126,-0.004027,0.002624,-0.010322,-0.005884,0.002743,-0.008755,-0.00721,0.001739,-0.006978,-0.007649,-0.000118,-0.005469,-0.007083,-0.002331,-0.004631,-0.005665,-0.004307,-0.004689,-0.003774,-0.005516,-0.005628,-0.001917,-0.005635,-0.007195,0.000381,-0.004234,-0.007104,0.001279,-0.002374,-0.008389,0.001155,-5.1e-05,-0.0091,4.3e-05,0.002113,-0.009048,-0.001759,0.003536,-0.008246,-0.003769,0.003839,-0.006909,-0.005448,0.00294,-0.005396,-0.006346,0.001079,-0.004111,-0.006223,-0.001244,-0.003399,-0.005111,-0.003408,-0.003452,-0.003308,-0.004831,-0.004254,-0.001298,-0.005134,-0.00559,0.000728,-0.004406,-0.004764,0.002239,-0.002874,-0.0059,0.002821,-0.000615,-0.006593,0.002319,0.001764,-0.006657,0.000867,0.003628,-0.006075,-0.001146,0.004475,-0.005004,-0.00318,0.004081,-0.003729,-0.004691,0.002549,-0.002594,-0.005273,0.00029,-0.001901,-0.004771,-0.002089,-0.001837,-0.003319,-0.003953,-0.002418,-0.001306,-0.004801,-0.00349],[0,1,13,0,13,12,1,2,14,1,14,13,2,3,15,2,15,14,3,4,16,3,16,15,4,5,17,4,17,16,5,6,18,5,18,17,6,7,19,6,19,18,7,8,20,7,20,19,8,9,21,8,21,20,9,10,22,9,22,21,10,11,23,10,23,22,11,0,12,11,12,23,12,13,25,12,25,24,13,14,26,13,26,25,14,15,27,14,27,26,15,16,28,15,28,27,16,17,29,16,29,28,17,18,30,17,30,29,18,19,31,18,31,30,19,20,32,19,32,31,20,21,33,20,33,32,21,22,34,21,34,33,22,23,35,22,35,34,23,12,24,23,24,35,24,25,37,24,37,36,25,26,38,25,38,37,26,27,39,26,39,38,27,28,40,27,40,39,28,29,41,28,41,40,29,30,42,29,42,41,30,31,43,30,43,42,31,32,44,31,44,43,32,33,45,32,45,44,33,34,46,33,46,45,34,35,47,34,47,46,35,24,36,35,36,47,36,37,49,36,49,48,37,38,50,37,50,49,38,39,51,38,51,50,39,40,52,39,52,51,40,41,53,40,53,52,41,42,54,41,54,53,42,43,55,42,55,54,43,44,56,43,56,55,44,45,57,44,57,56,45,46,58,45,58,57,46,47,59,46,59,58,47,36,48,47,48,59,48,49,61,48,61,60,49,50,62,49,62,61,50,51,63,50,63,62,51,52,64,51,64,63,52,53,65,52,65,64,53,54,66,53,66,65,54,55,67,54,67,66,55,56,68,55,68,67,56,57,69,56,69,68,57,58,70,57,70,69,58,59,71,58,71,70,59,48,60,59,60,71,60,61,73,60,73,72,61,62,74,61,74,73,62,63,75,62,75,74,63,64,76,63,76,75,64,65,77,64,77,76,65,66,78,65,78,77,66,67,79,66,79,78,67,68,80,67,80,79,68,69,81,68,81,80,69,70,82,69,82,81,70,71,83,70,83,82,71,60,72,71,72,83,72,73,85,72,85,84,73,74,86,73,86,85,74,75,87,74,87,86,75,76,88,75,88,87,76,77,89,76,89,88,77,78,90,77,90,89,78,79,91,78,91,90,79,80,92,79,92,91,80,81,93,80,93,92,81,82,94,81,94,93,82,83,95,82,95,94,83,72,84,83,84,95,84,85,97,84,97,96,85,86,98,85,98,97,86,87,99,86,99,98,87,88,100,87,100,99,88,89,101,88,101,100,89,90,102,89,102,101,90,91,103,90,103,102,91,92,104,91,104,103,92,93,105,92,105,104,93,94,106,93,106,105,94,95,107,94,107,106,95,84,96,95,96,107,96,97,109,96,109,108,97,98,110,97,110,109,98,99,111,98,111,110,99,100,112,99,112,111,100,101,113,100,113,112,101,102,114,101,114,113,102,103,115,102,115,114,103,104,116,103,116,115,104,105,117,104,117,116,105,106,118,105,118,117,106,107,119,106,119,118,107,96,108,107,108,119,108,109,121,108,121,120,109,110,122,109,122,121,110,111,123,110,123,122,111,112,124,111,124,123,112,113,125,112,125,124,113,114,126,113,126,125,114,115,127,114,127,126,115,116,128,115,128,127,116,117,129,116,129,128,117,118,130,117,130,129,118,119,131,118,131,130,119,108,120,119,120,131,120,121,133,120,133,132,121,122,134,121,134,133,122,123,135,122,135,134,123,124,136,123,136,135,124,125,137,124,137,136,125,126,138,125,138,137,126,127,139,126,139,138,127,128,140,127,140,139,128,129,141,128,141,140,129,130,142,129,142,141,130,131,143,130,143,142,131,120,132,131,132,143,132,133,145,132,145,144,133,134,146,133,146,145,134,135,147,134,147,146,135,136,148,135,148,147,136,137,149,136,149,148,137,138,150,137,150,149,138,139,151,138,151,150,139,140,152,139,152,151,140,141,153,140,153,152,141,142,154,141,154,153,142,143,155,142,155,154,143,132,144,143,144,155,144,145,157,144,157,156,145,146,158,145,158,157,146,147,159,146,159,158,147,148,160,147,160,159,148,149,161,148,161,160,149,150,162,149,162,161,150,151,163,150,163,162,151,152,164,151,164,163,152,153,165,152,165,164,153,154,166,153,166,165,154,155,167,154,167,166,155,144,156,155,156,167,156,157,169,156,169,168,157,158,170,157,170,169,158,159,171,158,171,170,159,160,172,159,172,171,160,161,173,160,173,172,161,162,174,161,174,173,162,163,175,162,175,174,163,164,176,163,176,175,164,165,177,164,177,176,165,166,178,165,178,177,166,167,179,166,179,178,167,156,168,167,168,179,168,169,181,168,181,180,169,170,182,169,182,181,170,171,183,170,183,182,171,172,184,171,184,183,172,173,185,172,185,184,173,174,186,173,186,185,174,175,187,174,187,186,175,176,188,175,188,187,176,177,189,176,189,188,177,178,190,177,190,189,178,179,191,178,191,190,179,168,180,179,180,191,180,181,193,180,193,192,181,182,194,181,194,193,182,183,195,182,195,194,183,184,196,183,196,195,184,185,197,184,197,196,185,186,198,185,198,197,186,187,199,186,199,198,187,188,200,187,200,199,188,189,201,188,201,200,189,190,202,189,202,201,190,191,203,190,203,202,191,180,192,191,192,203,192,193,205,192,205,204,193,194,206,193,206,205,194,195,207,194,207,206,195,196,208,195,208,207,196,197,209,196,209,208,197,198,210,197,210,209,198,199,211,198,211,210,199,200,212,199,212,211,200,201,213,200,213,212,201,202,214,201,214,213,202,203,215,202,215,214,203,192,204,203,204,215,204,205,217,204,217,216,205,206,218,205,218,217,206,207,219,206,219,218,207,208,220,207,220,219,208,209,221,208,221,220,209,210,222,209,222,221,210,211,223,210,223,222,211,212,224,211,224,223,212,213,225,212,225,224,213,214,226,213,226,225,214,215,227,214,227,226,215,204,216,215,216,227,216,217,229,216,229,228,217,218,230,217,230,229,218,219,231,218,231,230,219,220,232,219,232,231,220,221,233,220,233,232,221,222,234,221,234,233,222,223,235,222,235,234,223,224,236,223,236,235,224,225,237,224,237,236,225,226,238,225,238,237,226,227,239,226,239,238,227,216,228,227,228,239,228,229,241,228,241,240,229,230,242,229,242,241,230,231,243,230,243,242,231,232,244,231,244,243,232,233,245,232,245,244,233,234,246,233,246,245,234,235,247,234,247,246,235,236,248,235,248,247,236,237,249,236,249,248,237,238,250,237,250,249,238,239,251,238,251,250,239,228,240,239,240,251,240,241,253,240,253,252,241,242,254,241,254,253,242,243,255,242,255,254,243,244,256,243,256,255,244,245,257,244,257,256,245,246,258,245,258,257,246,247,259,246,259,258,247,248,260,247,260,259,248,249,261,248,261,260,249,250,262,249,262,261,250,251,263,250,263,262,251,240,252,251,252,263,252,253,265,252,265,264,253,254,266,253,266,265,254,255,267,254,267,266,255,256,268,255,268,267,256,257,269,256,269,268,257,258,270,257,270,269,258,259,271,258,271,270,259,260,272,259,272,271,260,261,273,260,273,272,261,262,274,261,274,273,262,263,275,262,275,274,263,252,264,263,264,275,264,265,277,264,277,276,265,266,278,265,278,277,266,267,279,266,279,278,267,268,280,267,280,279,268,269,281,268,281,280,269,270,282,269,282,281,270,271,283,270,283,282,271,272,284,271,284,283,272,273,285,272,285,284,273,274,286,273,286,285,274,275,287,274,287,286,275,264,276,275,276,287,276,277,289,276,289,288,277,278,290,277,290,289,278,279,291,278,291,290,279,280,292,279,292,291,280,281,293,280,293,292,281,282,294,281,294,293,282,283,295,282,295,294,283,284,296,283,296,295,284,285,297,284,297,296,285,286,298,285,298,297,286,287,299,286,299,298,287,276,288,287,288,299,288,289,300,289,301,300,289,290,301,290,302,301,290,291,302,291,303,302,291,292,303,292,304,303,292,293,305,292,305,304,293,294,306,293,306,305,294,295,307,294,307,306,295,296,307,296,308,307,296,297,308,297,309,308,297,298,309,298,310,309,298,299,310,299,311,310,299,288,311,288,300,311,300,301,313,300,313,312,301,302,314,301,314,313,302,303,315,302,315,314,303,304,316,303,316,315,304,305,317,304,317,316,305,306,318,305,318,317,306,307,319,306,319,318,307,308,320,307,320,319,308,309,321,308,321,320,309,310,322,309,322,321,310,311,323,310,323,322,311,300,312,311,312,323,312,313,325,312,325,324,313,314,326,313,326,325,314,315,327,314,327,326,315,316,328,315,328,327,316,317,329,316,329,328,317,318,330,317,330,329,318,319,331,318,331,330,319,320,332,319,332,331,320,321,333,320,333,332,321,322,334,321,334,333,322,323,335,322,335,334,323,312,324,323,324,335,324,325,337,324,337,336,325,326,338,325,338,337,326,327,339,326,339,338,327,328,340,327,340,339,328,329,341,328,341,340,329,330,342,329,342,341,330,331,343,330,343,342,331,332,344,331,344,343,332,333,345,332,345,344,333,334,346,333,346,345,334,335,347,334,347,346,335,324,336,335,336,347,336,337,349,336,349,348,337,338,350,337,350,349,338,339,351,338,351,350,339,340,352,339,352,351,340,341,353,340,353,352,341,342,354,341,354,353,342,343,355,342,355,354,343,344,356,343,356,355,344,345,357,344,357,356,345,346,358,345,358,357,346,347,359,346,359,358,347,336,348,347,348,359,348,349,361,348,361,360,349,350,362,349,362,361,350,351,363,350,363,362,351,352,364,351,364,363,352,353,365,352,365,364,353,354,366,353,366,365,354,355,367,354,367,366,355,356,368,355,368,367,356,357,369,356,369,368,357,358,370,357,370,369,358,359,371,358,371,370,359,348,360,359,360,371,360,361,373,360,373,372,361,362,374,361,374,373,362,363,375,362,375,374,363,364,376,363,376,375,364,365,377,364,377,376,365,366,378,365,378,377,366,367,379,366,379,378,367,368,380,367,380,379,368,369,381,368,381,380,369,370,382,369,382,381,370,371,383,370,383,382,371,360,372,371,372,383,372,373,385,372,385,384,373,374,386,373,386,385,374,375,387,374,387,386,375,376,388,375,388,387,376,377,389,376,389,388,377,378,390,377,390,389,378,379,391,378,391,390,379,380,392,379,392,391,380,381,393,380,393,392,381,382,394,381,394,393,382,383,395,382,395,394,383,372,384,383,384,395,384,385,397,384,397,396,385,386,398,385,398,397,386,387,399,386,399,398,387,388,400,387,400,399,388,389,401,388,401,400,389,390,402,389,402,401,390,391,403,390,403,402,391,392,404,391,404,403,392,393,405,392,405,404,393,394,406,393,406,405,394,395,407,394,407,406,395,384,396,395,396,407,396,397,409,396,409,408,397,398,410,397,410,409,398,399,411,398,411,410,399,400,412,399,412,411,400,401,413,400,413,412,401,402,414,401,414,413,402,403,415,402,415,414,403,404,416,403,416,415,404,405,417,404,417,416,405,406,418,405,418,417,406,407,419,406,419,418,407,396,408,407,408,419,408,409,421,408,421,420,409,410,422,409,422,421,410,411,423,410,423,422,411,412,424,411,424,423,412,413,425,412,425,424,413,414,426,413,426,425,414,415,427,414,427,426,415,416,428,415,428,427,416,417,429,416,429,428,417,418,430,417,430,429,418,419,431,418,431,430,419,408,420,419,420,431,420,421,433,420,433,432,421,422,434,421,434,433,422,423,435,422,435,434,423,424,436,423,436,435,424,425,437,424,437,436,425,426,438,425,438,437,426,427,439,426,439,438,427,428,440,427,440,439,428,429,441,428,441,440,429,430,442,429,442,441,430,431,443,430,443,442,431,420,432,431,432,443,432,433,445,432,445,444,433,434,446,433,446,445,434,435,447,434,447,446,435,436,448,435,448,447,436,437,449,436,449,448,437,438,450,437,450,449,438,439,451,438,451,450,439,440,452,439,452,451,440,441,453,440,453,452,441,442,454,441,454,453,442,443,455,442,455,454,443,432,444,443,444,455,444,445,457,444,457,456,445,446,458,445,458,457,446,447,459,446,459,458,447,448,460,447,460,459,448,449,461,448,461,460,449,450,462,449,462,461,450,451,463,450,463,462,451,452,464,451,464,463,452,453,465,452,465,464,453,454,466,453,466,465,454,455,467,454,467,466,455,444,456,455,456,467,456,457,469,456,469,468,457,458,470,457,470,469,458,459,471,458,471,470,459,460,472,459,472,471,460,461,473,460,473,472,461,462,474,461,474,473,462,463,475,462,475,474,463,464,476,463,476,475,464,465,477,464,477,476,465,466,478,465,478,477,466,467,479,466,479,478,467,456,468,467,468,479,468,469,481,468,481,480,469,470,482,469,482,481,470,471,483,470,483,482,471,472,484,471,484,483,472,473,485,472,485,484,473,474,486,473,486,485,474,475,487,474,487,486,475,476,488,475,488,487,476,477,489,476,489,488,477,478,490,477,490,489,478,479,491,478,491,490,479,468,480,479,480,491,480,481,493,480,493,492,481,482,494,481,494,493,482,483,495,482,495,494,483,484,496,483,496,495,484,485,497,484,497,496,485,486,498,485,498,497,486,487,499,486,499,498,487,488,500,487,500,499,488,489,501,488,501,500,489,490,502,489,502,501,490,491,503,490,503,502,491,480,492,491,492,503,492,493,505,492,505,504,493,494,506,493,506,505,494,495,507,494,507,506,495,496,508,495,508,507,496,497,509,496,509,508,497,498,510,497,510,509,498,499,511,498,511,510,499,500,512,499,512,511,500,501,513,500,513,512,501,502,514,501,514,513,502,503,515,502,515,514,503,492,504,503,504,515,504,505,517,504,517,516,505,506,518,505,518,517,506,507,519,506,519,518,507,508,520,507,520,519,508,509,521,508,521,520,509,510,522,509,522,521,510,511,523,510,523,522,511,512,524,511,524,523,512,513,525,512,525,524,513,514,526,513,526,525,514,515,527,514,527,526,515,504,516,515,516,527,516,517,529,516,529,528,517,518,530,517,530,529,518,519,531,518,531,530,519,520,532,519,532,531,520,521,533,520,533,532,521,522,534,521,534,533,522,523,535,522,535,534,523,524,536,523,536,535,524,525,537,524,537,536,525,526,538,525,538,537,526,527,539,526,539,538,527,516,528,527,528,539,528,529,541,528,541,540,529,530,542,529,542,541,530,531,543,530,543,542,531,532,544,531,544,543,532,533,545,532,545,544,533,534,546,533,546,545,534,535,547,534,547,546,535,536,548,535,548,547,536,537,549,536,549,548,537,538,550,537,550,549,538,539,551,538,551,550,539,528,540,539,540,551,540,541,553,540,553,552,541,542,554,541,554,553,542,543,555,542,555,554,543,544,556,543,556,555,544,545,557,544,557,556,545,546,558,545,558,557,546,547,559,546,559,558,547,548,560,547,560,559,548,549,561,548,561,560,549,550,562,549,562,561,550,551,563,550,563,562,551,540,552,551,552,563,552,553,565,552,565,564,553,554,566,553,566,565,554,555,567,554,567,566,555,556,568,555,568,567,556,557,569,556,569,568,557,558,570,557,570,569,558,559,571,558,571,570,559,560,572,559,572,571,560,561,573,560,573,572,561,562,574,561,574,573,562,563,575,562,575,574,563,552,564,563,564,575,564,565,1,564,1,0,565,566,2,565,2,1,566,567,3,566,3,2,567,568,4,567,4,3,568,569,5,568,5,4,569,570,6,569,6,5,570,571,7,570,7,6,571,572,8,571,8,7,572,573,9,572,9,8,573,574,10,573,10,9,574,575,11,574,11,10,575,564,0,575,0,11]],["Link.R",1,1,[0.008184,-0.004,0.000279,0.007531,-0.004,-0.000716,0.006468,-0.004,-0.001252,0.005279,-0.004,-0.001184,0.004284,-0.004,-0.000531,0.003748,-0.004,0.000532,0.003816,-0.004,0.001721,0.004469,-0.004,0.002716,0.005532,-0.004,0.003252,0.006721,-0.004,0.003184,0.007716,-0.004,0.002531,0.008252,-0.004,0.001468,0.008123,-0.002763,0.000259,0.007475,-0.00286,-0.000735,0.006418,-0.002983,-0.001268,0.005235,-0.003098,-0.001199,0.004244,-0.003176,-0.000545,0.003709,-0.003194,0.000518,0.003774,-0.003148,0.001706,0.004422,-0.003051,0.0027,0.005479,-0.002929,0.003234,0.006662,-0.002813,0.003165,0.007654,-0.002736,0.002511,0.008189,-0.002718,0.001447,0.007946,-0.001546,0.000211,0.007318,-0.001739,-0.000782,0.006281,-0.001983,-0.001316,0.005115,-0.002212,-0.001247,0.004131,-0.002366,-0.000595,0.003593,-0.002402,0.000467,0.003645,-0.002312,0.001653,0.004274,-0.00212,0.002646,0.00531,-0.001876,0.003179,0.006476,-0.001647,0.003111,0.00746,-0.001493,0.002458,0.007998,-0.001457,0.001397,0.007651,-0.000358,0.000135,0.007059,-0.000644,-0.000857,0.00606,-0.00101,-0.001392,0.004923,-0.001356,-0.001327,0.003952,-0.00159,-0.000679,0.003407,-0.00165,0.000378,0.003435,-0.001519,0.001561,0.004028,-0.001233,0.002553,0.005027,-0.000867,0.003088,0.006164,-0.000521,0.003023,0.007135,-0.000287,0.002375,0.007679,-0.000227,0.001318,0.007242,0.000784,3.3e-05,0.006702,0.000407,-0.000958,0.005758,-7.8e-05,-0.001497,0.004663,-0.000543,-0.001438,0.003711,-0.000862,-0.000798,0.003157,-0.00095,0.000252,0.00315,-0.000784,0.001431,0.003691,-0.000407,0.002422,0.004635,7.8e-05,0.002961,0.005729,0.000543,0.002902,0.006681,0.000862,0.002262,0.007235,0.00095,0.001212,0.006719,0.001867,-9e-05,0.006249,0.001406,-0.001082,0.00538,0.000802,-0.001627,0.004345,0.000216,-0.001579,0.003421,-0.000195,-0.000951,0.002856,-0.00032,9e-05,0.002801,-0.000127,0.001263,0.003271,0.000334,0.002255,0.00414,0.000938,0.0028,0.005175,0.001524,0.002752,0.006099,0.001935,0.002124,0.006664,0.002061,0.001084,0.006085,0.002874,-0.00023,0.005705,0.002341,-0.001224,0.004933,0.001624,-0.00178,0.003976,0.000916,-0.001747,0.003091,0.000407,-0.001135,0.002514,0.000232,-0.000108,0.002401,0.00044,0.001059,0.002781,0.000973,0.002053,0.003553,0.00169,0.002608,0.004509,0.002397,0.002575,0.005395,0.002907,0.001964,0.005971,0.003081,0.000937,0.005336,0.003794,-0.000382,0.005066,0.003206,-0.00138,0.004417,0.002387,-0.001951,0.003564,0.001557,-0.001941,0.002734,0.000939,-0.001352,0.00215,0.000698,-0.000343,0.001969,0.000899,0.000817,0.002239,0.001488,0.001816,0.002888,0.002307,0.002386,0.003742,0.003137,0.002376,0.004572,0.003755,0.001787,0.005155,0.003995,0.000778,0.004473,0.004611,-0.000537,0.004332,0.003992,-0.001544,0.003834,0.003089,-0.002138,0.003112,0.002142,-0.002158,0.002361,0.001406,-0.001601,0.00178,0.001078,-0.000615,0.001527,0.001245,0.000537,0.001668,0.001864,0.001544,0.002166,0.002768,0.002138,0.002888,0.003715,0.002158,0.003639,0.004451,0.001601,0.00422,0.004779,0.000615,0.003501,0.005297,-0.000689,0.003501,0.004682,-0.001709,0.003178,0.003721,-0.002333,0.002619,0.002672,-0.002395,0.001973,0.001815,-0.001878,0.001414,0.001381,-0.000921,0.001092,0.001485,0.00022,0.001092,0.0021,0.001239,0.001414,0.003061,0.001864,0.001973,0.00411,0.001926,0.002619,0.004967,0.001409,0.003178,0.005401,0.000452,0.00242,0.005829,-0.000832,0.002563,0.00526,-0.001868,0.002435,0.004281,-0.002533,0.002071,0.003154,-0.002649,0.001567,0.00218,-0.002184,0.001061,0.001621,-0.001263,0.000686,0.001626,-0.000133,0.000543,0.002194,0.000903,0.000671,0.003174,0.001568,0.001035,0.004301,0.001684,0.001538,0.005275,0.001219,0.002045,0.005834,0.000298,0.001249,0.006173,-0.00096,0.001517,0.005697,-0.002018,0.001589,0.004748,-0.002733,0.001445,0.00358,-0.002914,0.001123,0.002506,-0.002512,0.000711,0.001814,-0.001635,0.000317,0.00169,-0.000518,4.9e-05,0.002166,0.00054,-2.3e-05,0.003115,0.001255,0.000122,0.004283,0.001436,0.000443,0.005357,0.001034,0.000856,0.006049,0.000157,2.6e-05,0.006299,-0.001077,0.000386,0.00595,-0.002157,0.000642,0.005079,-0.002927,0.000726,0.003918,-0.003181,0.000616,0.00278,-0.00285,0.000341,0.001969,-0.002023,-2.6e-05,0.001701,-0.000923,-0.000386,0.00205,0.000157,-0.000642,0.002921,0.000927,-0.000726,0.004082,0.001181,-0.000616,0.00522,0.00085,-0.000341,0.006031,2.3e-05,-0.001203,0.006192,-0.00119,-0.0008,0.005988,-0.002292,-0.000392,0.005233,-0.003117,-8.9e-05,0.004129,-0.003445,2.8e-05,0.002973,-0.003188,-7.2e-05,0.002073,-0.002414,-0.000363,0.001671,-0.001332,-0.000767,0.001875,-0.000231,-0.001175,0.00263,0.000595,-0.001478,0.003734,0.000923,-0.001595,0.004891,0.000666,-0.001494,0.00579,-0.000108,-0.002385,0.005861,-0.001307,-0.001989,0.005794,-0.002427,-0.001475,0.005174,-0.003304,-0.000982,0.004166,-0.003702,-0.000642,0.00304,-0.003515,-0.000547,0.002099,-0.002792,-0.00072,0.001594,-0.001728,-0.001117,0.00166,-0.000608,-0.001631,0.002281,0.000269,-0.002124,0.003289,0.000667,-0.002463,0.004415,0.00048,-0.002559,0.005356,-0.000243,-0.003481,0.005334,-0.001433,-0.003127,0.00538,-0.002569,-0.002551,0.004892,-0.003489,-0.001906,0.004002,-0.003948,-0.001366,0.002949,-0.003822,-0.001075,0.002014,-0.003145,-0.001112,0.001448,-0.002098,-0.001465,0.001402,-0.000962,-0.002042,0.00189,-4.1e-05,-0.002686,0.00278,0.000417,-0.003226,0.003833,0.000291,-0.003517,0.004768,-0.000386,-0.004466,0.004647,-0.001568,-0.004178,0.004769,-0.002716,-0.003574,0.004398,-0.003673,-0.002816,0.003634,-0.004181,-0.002108,0.00268,-0.004105,-0.001638,0.001793,-0.003465,-0.001534,0.00121,-0.002432,-0.001822,0.001087,-0.001284,-0.002426,0.001458,-0.000327,-0.003184,0.002223,0.000181,-0.003892,0.003177,0.000105,-0.004362,0.004064,-0.000535,-0.005339,0.003825,-0.001705,-0.005123,0.003992,-0.002864,-0.004514,0.003719,-0.00385,-0.003674,0.003078,-0.004398,-0.002828,0.002241,-0.004362,-0.002203,0.001432,-0.003751,-0.001966,0.000869,-0.00273,-0.002182,0.000701,-0.001571,-0.002791,0.000975,-0.000585,-0.003631,0.001616,-3.7e-05,-0.004477,0.002453,-7.3e-05,-0.005102,0.003261,-0.000684,-0.00609,0.002901,-0.001842,-0.005945,0.003084,-0.003009,-0.005344,0.002885,-0.004017,-0.004447,0.002357,-0.004596,-0.003496,0.001641,-0.00459,-0.002745,0.000929,-0.004001,-0.002395,0.000413,-0.002987,-0.00254,0.000229,-0.001819,-0.003142,0.000429,-0.000811,-0.004038,0.000957,-0.000233,-0.004989,0.001673,-0.000239,-0.005741,0.002385,-0.000828,-0.00673,0.001884,-0.001967,-0.006647,0.002062,-0.003142,-0.00606,0.001921,-0.004167,-0.005124,0.001498,-0.004769,-0.00409,0.000907,-0.004787,-0.003236,0.000306,-0.004215,-0.002791,-0.000144,-0.003206,-0.002873,-0.000322,-0.002032,-0.003461,-0.000181,-0.001006,-0.004397,0.000242,-0.000404,-0.00543,0.000833,-0.000387,-0.006284,0.001434,-0.000959,-0.007253,0.000794,-0.002077,-0.007223,0.000952,-0.003257,-0.00665,0.000855,-0.004296,-0.005688,0.000528,-0.004916,-0.004593,6e-05,-0.004951,-0.003661,-0.000424,-0.004391,-0.003139,-0.000794,-0.003387,-0.003169,-0.000952,-0.002207,-0.003742,-0.000855,-0.001168,-0.004705,-0.000528,-0.000548,-0.005799,-6e-05,-0.000513,-0.006732,0.000424,-0.001073,-0.00766,-0.000352,-0.002167,-0.007671,-0.000226,-0.003351,-0.007112,-0.000291,-0.0044,-0.006133,-0.00053,-0.005033,-0.004995,-0.000878,-0.005081,-0.004005,-0.001242,-0.00453,-0.003426,-0.001525,-0.003529,-0.003415,-0.001651,-0.002345,-0.003974,-0.001586,-0.001296,-0.004954,-0.001347,-0.000663,-0.006091,-0.000999,-0.000615,-0.007082,-0.000635,-0.001165,-0.007952,-0.001544,-0.002232,-0.007993,-0.001456,-0.003418,-0.007445,-0.001495,-0.004475,-0.006455,-0.001651,-0.005118,-0.005289,-0.001881,-0.005175,-0.004258,-0.002124,-0.004631,-0.003639,-0.002315,-0.003632,-0.003598,-0.002403,-0.002445,-0.004146,-0.002364,-0.001389,-0.005136,-0.002208,-0.000746,-0.006303,-0.001978,-0.000689,-0.007333,-0.001735,-0.001233,-0.008127,-0.002763,-0.00227,-0.008186,-0.002717,-0.003458,-0.007646,-0.002736,-0.004519,-0.006651,-0.002813,-0.005168,-0.005468,-0.002929,-0.005232,-0.004414,-0.003052,-0.004693,-0.003771,-0.003149,-0.003696,-0.003711,-0.003194,-0.002508,-0.004251,-0.003176,-0.001447,-0.005246,-0.003099,-0.000798,-0.006429,-0.002983,-0.000734,-0.007484,-0.00286,-0.001273,-0.008184,-0.004,-0.002279,-0.008252,-0.004,-0.003468,-0.007716,-0.004,-0.004531,-0.006721,-0.004,-0.005184,-0.005532,-0.004,-0.005252,-0.004469,-0.004,-0.004716,-0.003816,-0.004,-0.003721,-0.003748,-0.004,-0.002532,-0.004284,-0.004,-0.001469,-0.005279,-0.004,-0.000816,-0.006468,-0.004,-0.000748,-0.007531,-0.004,-0.001284,-0.008123,-0.005237,-0.002259,-0.008189,-0.005283,-0.003447,-0.007654,-0.005265,-0.004511,-0.006662,-0.005188,-0.005165,-0.005479,-0.005073,-0.005234,-0.004422,-0.004949,-0.0047,-0.003774,-0.004852,-0.003706,-0.003709,-0.004806,-0.002518,-0.004244,-0.004823,-0.001455,-0.005236,-0.0049,-0.000801,-0.006418,-0.005016,-0.000732,-0.007476,-0.005139,-0.001265,-0.007946,-0.006454,-0.002211,-0.007998,-0.006543,-0.003397,-0.00746,-0.006507,-0.004458,-0.006476,-0.006353,-0.005111,-0.00531,-0.006124,-0.005179,-0.004274,-0.00588,-0.004646,-0.003645,-0.005688,-0.003653,-0.003593,-0.005598,-0.002467,-0.004131,-0.005634,-0.001405,-0.005115,-0.005788,-0.000753,-0.006281,-0.006017,-0.000684,-0.007318,-0.006261,-0.001218,-0.007651,-0.007642,-0.002135,-0.007679,-0.007773,-0.003318,-0.007135,-0.007713,-0.004375,-0.006164,-0.007479,-0.005023,-0.005027,-0.007133,-0.005088,-0.004028,-0.006767,-0.004553,-0.003435,-0.006481,-0.003561,-0.003407,-0.00635,-0.002378,-0.003952,-0.00641,-0.001321,-0.004923,-0.006644,-0.000673,-0.00606,-0.00699,-0.000608,-0.007059,-0.007356,-0.001143,-0.007242,-0.008784,-0.002033,-0.007234,-0.008951,-0.003212,-0.00668,-0.008864,-0.004262,-0.005729,-0.008545,-0.004902,-0.004634,-0.00808,-0.004961,-0.00369,-0.007593,-0.004422,-0.00315,-0.007216,-0.003431,-0.003158,-0.007049,-0.002252,-0.003712,-0.007136,-0.001202,-0.004664,-0.007455,-0.000562,-0.005758,-0.007921,-0.000503,-0.006702,-0.008407,-0.001042,-0.006719,-0.009867,-0.00191,-0.006664,-0.010061,-0.003084,-0.006099,-0.009935,-0.004124,-0.005175,-0.009524,-0.004752,-0.00414,-0.008938,-0.0048,-0.003271,-0.008334,-0.004255,-0.002801,-0.007873,-0.003263,-0.002856,-0.00768,-0.00209,-0.003421,-0.007805,-0.001049,-0.004345,-0.008216,-0.000421,-0.00538,-0.008802,-0.000373,-0.006249,-0.009406,-0.000918,-0.006083,-0.010876,-0.00177,-0.00597,-0.011083,-0.002937,-0.005393,-0.010907,-0.003964,-0.004509,-0.010397,-0.004576,-0.003553,-0.009688,-0.004608,-0.002782,-0.008971,-0.004053,-0.002402,-0.008437,-0.003058,-0.002516,-0.008231,-0.001891,-0.003092,-0.008406,-0.000864,-0.003977,-0.008917,-0.000253,-0.004933,-0.009626,-0.00022,-0.005704,-0.010343,-0.000776,-0.005335,-0.011796,-0.001619,-0.005154,-0.011997,-0.002778,-0.00457,-0.011755,-0.003787,-0.00374,-0.011137,-0.004376,-0.002887,-0.010306,-0.004386,-0.002239,-0.009487,-0.003815,-0.00197,-0.008898,-0.002816,-0.002151,-0.008697,-0.001657,-0.002735,-0.008938,-0.000648,-0.003565,-0.009557,-5.9e-05,-0.004418,-0.010387,-4.9e-05,-0.005066,-0.011207,-0.00062,-0.004473,-0.012611,-0.001463,-0.004219,-0.012779,-0.002614,-0.003639,-0.012451,-0.003601,-0.002887,-0.011716,-0.004158,-0.002165,-0.010769,-0.004137,-0.001668,-0.009865,-0.003544,-0.001527,-0.009246,-0.002537,-0.001781,-0.009077,-0.001386,-0.002361,-0.009405,-0.000399,-0.003113,-0.010141,0.000158,-0.003835,-0.011088,0.000137,-0.004332,-0.011992,-0.000456,-0.003499,-0.013298,-0.001311,-0.003175,-0.013402,-0.002452,-0.002617,-0.012967,-0.00341,-0.001972,-0.01211,-0.003926,-0.001414,-0.01106,-0.003864,-0.001093,-0.010099,-0.003239,-0.001094,-0.009484,-0.002219,-0.001417,-0.00938,-0.001078,-0.001976,-0.009815,-0.000121,-0.00262,-0.010672,0.000395,-0.003178,-0.011722,0.000333,-0.0035,-0.012684,-0.000292,-0.00242,-0.013829,-0.001168,-0.002046,-0.013834,-0.002299,-0.001539,-0.013275,-0.003219,-0.001036,-0.012301,-0.003684,-0.000672,-0.011173,-0.003569,-0.000544,-0.010194,-0.002903,-0.000686,-0.009626,-0.001867,-0.00106,-0.009621,-0.000737,-0.001567,-0.01018,0.000184,-0.002069,-0.011154,0.000649,-0.002434,-0.012282,0.000533,-0.002562,-0.013261,-0.000132,-0.00125,-0.014173,-0.00104,-0.000856,-0.014049,-0.002156,-0.000442,-0.013358,-0.003033,-0.000119,-0.012285,-0.003435,2.5e-05,-0.011117,-0.003254,-4.7e-05,-0.010167,-0.00254,-0.000316,-0.00969,-0.001482,-0.000711,-0.009814,-0.000366,-0.001125,-0.010505,0.000511,-0.001447,-0.011578,0.000913,-0.001592,-0.012746,0.000732,-0.00152,-0.013696,1.7e-05,-2.6e-05,-0.014299,-0.000923,0.000341,-0.014031,-0.002023,0.000616,-0.01322,-0.00285,0.000726,-0.012082,-0.003181,0.000642,-0.010921,-0.002927,0.000386,-0.01005,-0.002157,2.6e-05,-0.009701,-0.001077,-0.000341,-0.009969,2.3e-05,-0.000616,-0.01078,0.00085,-0.000726,-0.011918,0.001181,-0.000642,-0.013079,0.000927,-0.000386,-0.01395,0.000157,0.001202,-0.014192,-0.000809,0.001492,-0.013791,-0.001892,0.001592,-0.012892,-0.002666,0.001475,-0.011735,-0.002924,0.001173,-0.010631,-0.002596,0.000766,-0.009876,-0.00177,0.000364,-0.009671,-0.000668,7.4e-05,-0.010072,0.000414,-2.6e-05,-0.010971,0.001188,9.1e-05,-0.012128,0.001446,0.000393,-0.013232,0.001118,0.0008,-0.013987,0.000292,0.002386,-0.013861,-0.000693,0.00256,-0.013356,-0.001757,0.002464,-0.012414,-0.002479,0.002125,-0.011289,-0.002667,0.001632,-0.010281,-0.002269,0.001118,-0.00966,-0.001392,0.00072,-0.009594,-0.000272,0.000546,-0.010099,0.000792,0.000641,-0.011041,0.001515,0.000981,-0.012166,0.001702,0.001474,-0.013174,0.001304,0.001988,-0.013795,0.000427,0.003478,-0.013336,-0.000566,0.003516,-0.01277,-0.001613,0.003226,-0.011835,-0.002291,0.002687,-0.010781,-0.002417,0.002044,-0.00989,-0.001959,0.001468,-0.009402,-0.001039,0.001114,-0.009446,9.7e-05,0.001077,-0.010012,0.001144,0.001366,-0.010947,0.001822,0.001905,-0.012001,0.001948,0.002548,-0.012892,0.00149,0.003124,-0.01338,0.000569,0.004466,-0.012647,-0.000432,0.004361,-0.012064,-0.001465,0.003891,-0.011177,-0.002106,0.003183,-0.010223,-0.002182,0.002426,-0.009459,-0.001673,0.001822,-0.009087,-0.000717,0.001534,-0.009209,0.000432,0.001639,-0.009792,0.001465,0.002109,-0.010679,0.002106,0.002817,-0.011633,0.002182,0.003575,-0.012398,0.001673,0.004178,-0.012769,0.000717,0.005338,-0.011826,-0.000294,0.005102,-0.011263,-0.001316,0.004478,-0.010453,-0.001927,0.003632,-0.009616,-0.001963,0.002792,-0.008974,-0.001415,0.002183,-0.0087,-0.00043,0.001968,-0.008867,0.000729,0.002203,-0.009431,0.001751,0.002828,-0.01024,0.002362,0.003673,-0.011078,0.002398,0.004513,-0.01172,0.00185,0.005122,-0.011994,0.000865,0.006093,-0.010896,-0.000159,0.005742,-0.01038,-0.001173,0.004989,-0.00967,-0.001761,0.004036,-0.008957,-0.001767,0.003138,-0.008431,-0.001188,0.002537,-0.008233,-0.00018,0.002392,-0.008417,0.000988,0.002744,-0.008933,0.002001,0.003497,-0.009643,0.00259,0.00445,-0.010357,0.002595,0.005347,-0.010883,0.002016,0.005949,-0.01108,0.001008,0.00673,-0.009884,-3.3e-05,0.006284,-0.009434,-0.001041,0.00543,-0.008833,-0.001613,0.004397,-0.008242,-0.001596,0.003461,-0.00782,-0.000994,0.002873,-0.007678,3.2e-05,0.002791,-0.007856,0.001206,0.003236,-0.008306,0.002214,0.00409,-0.008907,0.002787,0.005124,-0.009498,0.002769,0.00606,-0.009921,0.002167,0.006647,-0.010062,0.001142,0.007252,-0.008795,7.7e-05,0.006731,-0.008425,-0.000927,0.005799,-0.007941,-0.001487,0.004705,-0.007472,-0.001452,0.003742,-0.007145,-0.000832,0.00317,-0.007047,0.000207,0.00314,-0.007205,0.001387,0.003661,-0.007575,0.002391,0.004593,-0.008059,0.002951,0.005687,-0.008528,0.002916,0.00665,-0.008855,0.002296,0.007223,-0.008953,0.001257,0.00766,-0.007648,0.000167,0.007082,-0.007365,-0.000835,0.006091,-0.007001,-0.001385,0.004954,-0.006653,-0.001337,0.003974,-0.006414,-0.000704,0.003415,-0.006349,0.000345,0.003426,-0.006475,0.001529,0.004005,-0.006758,0.00253,0.004995,-0.007122,0.003081,0.006133,-0.00747,0.003033,0.007112,-0.007709,0.0024,0.007671,-0.007774,0.001351,0.007952,-0.006456,0.000232,0.007333,-0.006265,-0.000767,0.006303,-0.006022,-0.001311,0.005136,-0.005792,-0.001254,0.004146,-0.005636,-0.000611,0.003598,-0.005597,0.000445,0.003639,-0.005685,0.001632,0.004258,-0.005876,0.002631,0.005289,-0.006119,0.003175,0.006455,-0.006349,0.003118,0.007445,-0.006505,0.002475,0.007993,-0.006544,0.001418,0.008127,-0.005238,0.00027,0.007484,-0.005141,-0.000727,0.006429,-0.005018,-0.001266,0.005246,-0.004902,-0.001203,0.004251,-0.004825,-0.000553,0.003711,-0.004806,0.000508,0.003771,-0.004851,0.001696,0.004414,-0.004948,0.002693,0.005468,-0.00507,0.003232,0.006651,-0.005186,0.003168,0.007646,-0.005264,0.002519,0.008186,-0.005283,0.001458],[0,1,13,0,13,12,1,2,14,1,14,13,2,3,15,2,15,14,3,4,16,3,16,15,4,5,17,4,17,16,5,6,18,5,18,17,6,7,19,6,19,18,7,8,20,7,20,19,8,9,21,8,21,20,9,10,22,9,22,21,10,11,23,10,23,22,11,0,12,11,12,23,12,13,25,12,25,24,13,14,26,13,26,25,14,15,27,14,27,26,15,16,28,15,28,27,16,17,29,16,29,28,17,18,30,17,30,29,18,19,31,18,31,30,19,20,32,19,32,31,20,21,33,20,33,32,21,22,34,21,34,33,22,23,35,22,35,34,23,12,24,23,24,35,24,25,37,24,37,36,25,26,38,25,38,37,26,27,39,26,39,38,27,28,40,27,40,39,28,29,41,28,41,40,29,30,42,29,42,41,30,31,43,30,43,42,31,32,44,31,44,43,32,33,45,32,45,44,33,34,46,33,46,45,34,35,47,34,47,46,35,24,36,35,36,47,36,37,49,36,49,48,37,38,50,37,50,49,38,39,51,38,51,50,39,40,52,39,52,51,40,41,53,40,53,52,41,42,54,41,54,53,42,43,55,42,55,54,43,44,56,43,56,55,44,45,57,44,57,56,45,46,58,45,58,57,46,47,59,46,59,58,47,36,48,47,48,59,48,49,61,48,61,60,49,50,62,49,62,61,50,51,63,50,63,62,51,52,64,51,64,63,52,53,65,52,65,64,53,54,66,53,66,65,54,55,67,54,67,66,55,56,68,55,68,67,56,57,69,56,69,68,57,58,70,57,70,69,58,59,71,58,71,70,59,48,60,59,60,71,60,61,73,60,73,72,61,62,74,61,74,73,62,63,75,62,75,74,63,64,76,63,76,75,64,65,77,64,77,76,65,66,78,65,78,77,66,67,79,66,79,78,67,68,80,67,80,79,68,69,81,68,81,80,69,70,82,69,82,81,70,71,83,70,83,82,71,60,72,71,72,83,72,73,85,72,85,84,73,74,86,73,86,85,74,75,87,74,87,86,75,76,88,75,88,87,76,77,89,76,89,88,77,78,90,77,90,89,78,79,91,78,91,90,79,80,92,79,92,91,80,81,93,80,93,92,81,82,94,81,94,93,82,83,95,82,95,94,83,72,84,83,84,95,84,85,97,84,97,96,85,86,98,85,98,97,86,87,99,86,99,98,87,88,100,87,100,99,88,89,101,88,101,100,89,90,102,89,102,101,90,91,103,90,103,102,91,92,104,91,104,103,92,93,105,92,105,104,93,94,106,93,106,105,94,95,107,94,107,106,95,84,96,95,96,107,96,97,109,96,109,108,97,98,110,97,110,109,98,99,111,98,111,110,99,100,112,99,112,111,100,101,113,100,113,112,101,102,114,101,114,113,102,103,115,102,115,114,103,104,116,103,116,115,104,105,117,104,117,116,105,106,118,105,118,117,106,107,119,106,119,118,107,96,108,107,108,119,108,109,121,108,121,120,109,110,122,109,122,121,110,111,123,110,123,122,111,112,124,111,124,123,112,113,125,112,125,124,113,114,126,113,126,125,114,115,127,114,127,126,115,116,128,115,128,127,116,117,129,116,129,128,117,118,130,117,130,129,118,119,131,118,131,130,119,108,120,119,120,131,120,121,133,120,133,132,121,122,134,121,134,133,122,123,135,122,135,134,123,124,136,123,136,135,124,125,137,124,137,136,125,126,138,125,138,137,126,127,139,126,139,138,127,128,140,127,140,139,128,129,141,128,141,140,129,130,142,129,142,141,130,131,143,130,143,142,131,120,132,131,132,143,132,133,145,132,145,144,133,134,146,133,146,145,134,135,147,134,147,146,135,136,148,135,148,147,136,137,149,136,149,148,137,138,150,137,150,149,138,139,151,138,151,150,139,140,152,139,152,151,140,141,153,140,153,152,141,142,154,141,154,153,142,143,155,142,155,154,143,132,144,143,144,155,144,145,157,144,157,156,145,146,158,145,158,157,146,147,159,146,159,158,147,148,160,147,160,159,148,149,161,148,161,160,149,150,162,149,162,161,150,151,163,150,163,162,151,152,164,151,164,163,152,153,165,152,165,164,153,154,166,153,166,165,154,155,167,154,167,166,155,144,156,155,156,167,156,157,169,156,169,168,157,158,170,157,170,169,158,159,171,158,171,170,159,160,172,159,172,171,160,161,173,160,173,172,161,162,174,161,174,173,162,163,175,162,175,174,163,164,176,163,176,175,164,165,177,164,177,176,165,166,178,165,178,177,166,167,179,166,179,178,167,156,168,167,168,179,168,169,181,168,181,180,169,170,182,169,182,181,170,171,183,170,183,182,171,172,184,171,184,183,172,173,185,172,185,184,173,174,186,173,186,185,174,175,187,174,187,186,175,176,188,175,188,187,176,177,189,176,189,188,177,178,190,177,190,189,178,179,191,178,191,190,179,168,180,179,180,191,180,181,193,180,193,192,181,182,194,181,194,193,182,183,195,182,195,194,183,184,196,183,196,195,184,185,197,184,197,196,185,186,198,185,198,197,186,187,199,186,199,198,187,188,200,187,200,199,188,189,201,188,201,200,189,190,202,189,202,201,190,191,203,190,203,202,191,180,192,191,192,203,192,193,205,192,205,204,193,194,206,193,206,205,194,195,207,194,207,206,195,196,208,195,208,207,196,197,209,196,209,208,197,198,210,197,210,209,198,199,211,198,211,210,199,200,212,199,212,211,200,201,213,200,213,212,201,202,214,201,214,213,202,203,215,202,215,214,203,192,204,203,204,215,204,205,217,204,217,216,205,206,218,205,218,217,206,207,219,206,219,218,207,208,220,207,220,219,208,209,221,208,221,220,209,210,222,209,222,221,210,211,223,210,223,222,211,212,224,211,224,223,212,213,225,212,225,224,213,214,226,213,226,225,214,215,227,214,227,226,215,204,216,215,216,227,216,217,229,216,229,228,217,218,230,217,230,229,218,219,231,218,231,230,219,220,232,219,232,231,220,221,233,220,233,232,221,222,234,221,234,233,222,223,235,222,235,234,223,224,236,223,236,235,224,225,237,224,237,236,225,226,238,225,238,237,226,227,239,226,239,238,227,216,228,227,228,239,228,229,241,228,241,240,229,230,242,229,242,241,230,231,243,230,243,242,231,232,244,231,244,243,232,233,245,232,245,244,233,234,246,233,246,245,234,235,247,234,247,246,235,236,248,235,248,247,236,237,249,236,249,248,237,238,250,237,250,249,238,239,251,238,251,250,239,228,240,239,240,251,240,241,253,240,253,252,241,242,254,241,254,253,242,243,255,242,255,254,243,244,256,243,256,255,244,245,257,244,257,256,245,246,258,245,258,257,246,247,259,246,259,258,247,248,260,247,260,259,248,249,261,248,261,260,249,250,262,249,262,261,250,251,263,250,263,262,251,240,252,251,252,263,252,253,265,252,265,264,253,254,266,253,266,265,254,255,267,254,267,266,255,256,268,255,268,267,256,257,269,256,269,268,257,258,270,257,270,269,258,259,271,258,271,270,259,260,272,259,272,271,260,261,273,260,273,272,261,262,274,261,274,273,262,263,275,262,275,274,263,252,264,263,264,275,264,265,277,264,277,276,265,266,278,265,278,277,266,267,279,266,279,278,267,268,280,267,280,279,268,269,281,268,281,280,269,270,282,269,282,281,270,271,283,270,283,282,271,272,284,271,284,283,272,273,285,272,285,284,273,274,286,273,286,285,274,275,287,274,287,286,275,264,276,275,276,287,276,277,289,276,289,288,277,278,290,277,290,289,278,279,291,278,291,290,279,280,292,279,292,291,280,281,293,280,293,292,281,282,294,281,294,293,282,283,295,282,295,294,283,284,296,283,296,295,284,285,297,284,297,296,285,286,298,285,298,297,286,287,299,286,299,298,287,276,288,287,288,299,288,289,301,288,301,300,289,290,302,289,302,301,290,291,303,290,303,302,291,292,304,291,304,303,292,293,305,292,305,304,293,294,306,293,306,305,294,295,307,294,307,306,295,296,308,295,308,307,296,297,309,296,309,308,297,298,310,297,310,309,298,299,311,298,311,310,299,288,300,299,300,311,300,301,313,300,313,312,301,302,314,301,314,313,302,303,315,302,315,314,303,304,316,303,316,315,304,305,317,304,317,316,305,306,318,305,318,317,306,307,319,306,319,318,307,308,320,307,320,319,308,309,321,308,321,320,309,310,322,309,322,321,310,311,323,310,323,322,311,300,312,311,312,323,312,313,325,312,325,324,313,314,326,313,326,325,314,315,327,314,327,326,315,316,328,315,328,327,316,317,329,316,329,328,317,318,330,317,330,329,318,319,331,318,331,330,319,320,332,319,332,331,320,321,333,320,333,332,321,322,334,321,334,333,322,323,335,322,335,334,323,312,324,323,324,335,324,325,337,324,337,336,325,326,338,325,338,337,326,327,339,326,339,338,327,328,340,327,340,339,328,329,341,328,341,340,329,330,342,329,342,341,330,331,343,330,343,342,331,332,344,331,344,343,332,333,345,332,345,344,333,334,346,333,346,345,334,335,347,334,347,346,335,324,336,335,336,347,336,337,349,336,349,348,337,338,350,337,350,349,338,339,351,338,351,350,339,340,352,339,352,351,340,341,353,340,353,352,341,342,354,341,354,353,342,343,355,342,355,354,343,344,356,343,356,355,344,345,357,344,357,356,345,346,358,345,358,357,346,347,359,346,359,358,347,336,348,347,348,359,348,349,361,348,361,360,349,350,362,349,362,361,350,351,363,350,363,362,351,352,364,351,364,363,352,353,365,352,365,364,353,354,366,353,366,365,354,355,367,354,367,366,355,356,368,355,368,367,356,357,369,356,369,368,357,358,370,357,370,369,358,359,371,358,371,370,359,348,360,359,360,371,360,361,373,360,373,372,361,362,374,361,374,373,362,363,375,362,375,374,363,364,376,363,376,375,364,365,377,364,377,376,365,366,378,365,378,377,366,367,379,366,379,378,367,368,380,367,380,379,368,369,381,368,381,380,369,370,382,369,382,381,370,371,383,370,383,382,371,360,372,371,372,383,372,373,385,372,385,384,373,374,386,373,386,385,374,375,387,374,387,386,375,376,388,375,388,387,376,377,389,376,389,388,377,378,390,377,390,389,378,379,391,378,391,390,379,380,392,379,392,391,380,381,393,380,393,392,381,382,394,381,394,393,382,383,395,382,395,394,383,372,384,383,384,395,384,385,397,384,397,396,385,386,398,385,398,397,386,387,399,386,399,398,387,388,400,387,400,399,388,389,401,388,401,400,389,390,402,389,402,401,390,391,403,390,403,402,391,392,404,391,404,403,392,393,405,392,405,404,393,394,406,393,406,405,394,395,407,394,407,406,395,384,396,395,396,407,396,397,409,396,409,408,397,398,410,397,410,409,398,399,411,398,411,410,399,400,412,399,412,411,400,401,413,400,413,412,401,402,414,401,414,413,402,403,415,402,415,414,403,404,416,403,416,415,404,405,417,404,417,416,405,406,418,405,418,417,406,407,419,406,419,418,407,396,408,407,408,419,408,409,421,408,421,420,409,410,422,409,422,421,410,411,423,410,423,422,411,412,424,411,424,423,412,413,425,412,425,424,413,414,426,413,426,425,414,415,427,414,427,426,415,416,428,415,428,427,416,417,429,416,429,428,417,418,430,417,430,429,418,419,431,418,431,430,419,408,420,419,420,431,420,421,433,420,433,432,421,422,434,421,434,433,422,423,435,422,435,434,423,424,436,423,436,435,424,425,437,424,437,436,425,426,438,425,438,437,426,427,439,426,439,438,427,428,440,427,440,439,428,429,441,428,441,440,429,430,442,429,442,441,430,431,443,430,443,442,431,420,432,431,432,443,432,433,445,432,445,444,433,434,446,433,446,445,434,435,447,434,447,446,435,436,448,435,448,447,436,437,449,436,449,448,437,438,450,437,450,449,438,439,451,438,451,450,439,440,452,439,452,451,440,441,453,440,453,452,441,442,454,441,454,453,442,443,455,442,455,454,443,432,444,443,444,455,444,445,457,444,457,456,445,446,458,445,458,457,446,447,459,446,459,458,447,448,460,447,460,459,448,449,461,448,461,460,449,450,462,449,462,461,450,451,463,450,463,462,451,452,464,451,464,463,452,453,465,452,465,464,453,454,466,453,466,465,454,455,467,454,467,466,455,444,456,455,456,467,456,457,469,456,469,468,457,458,470,457,470,469,458,459,471,458,471,470,459,460,472,459,472,471,460,461,473,460,473,472,461,462,474,461,474,473,462,463,475,462,475,474,463,464,476,463,476,475,464,465,477,464,477,476,465,466,478,465,478,477,466,467,479,466,479,478,467,456,468,467,468,479,468,469,481,468,481,480,469,470,482,469,482,481,470,471,483,470,483,482,471,472,484,471,484,483,472,473,485,472,485,484,473,474,486,473,486,485,474,475,487,474,487,486,475,476,488,475,488,487,476,477,489,476,489,488,477,478,490,477,490,489,478,479,491,478,491,490,479,468,480,479,480,491,480,481,493,480,493,492,481,482,494,481,494,493,482,483,495,482,495,494,483,484,496,483,496,495,484,485,497,484,497,496,485,486,498,485,498,497,486,487,499,486,499,498,487,488,500,487,500,499,488,489,501,488,501,500,489,490,502,489,502,501,490,491,503,490,503,502,491,480,492,491,492,503,492,493,505,492,505,504,493,494,506,493,506,505,494,495,507,494,507,506,495,496,508,495,508,507,496,497,509,496,509,508,497,498,510,497,510,509,498,499,511,498,511,510,499,500,512,499,512,511,500,501,513,500,513,512,501,502,514,501,514,513,502,503,515,502,515,514,503,492,504,503,504,515,504,505,517,504,517,516,505,506,518,505,518,517,506,507,519,506,519,518,507,508,520,507,520,519,508,509,521,508,521,520,509,510,522,509,522,521,510,511,523,510,523,522,511,512,524,511,524,523,512,513,525,512,525,524,513,514,526,513,526,525,514,515,527,514,527,526,515,504,516,515,516,527,516,517,529,516,529,528,517,518,530,517,530,529,518,519,531,518,531,530,519,520,532,519,532,531,520,521,533,520,533,532,521,522,534,521,534,533,522,523,535,522,535,534,523,524,536,523,536,535,524,525,537,524,537,536,525,526,538,525,538,537,526,527,539,526,539,538,527,516,528,527,528,539,528,529,541,528,541,540,529,530,542,529,542,541,530,531,543,530,543,542,531,532,544,531,544,543,532,533,545,532,545,544,533,534,546,533,546,545,534,535,547,534,547,546,535,536,548,535,548,547,536,537,549,536,549,548,537,538,550,537,550,549,538,539,551,538,551,550,539,528,540,539,540,551,540,541,553,540,553,552,541,542,554,541,554,553,542,543,555,542,555,554,543,544,556,543,556,555,544,545,557,544,557,556,545,546,558,545,558,557,546,547,559,546,559,558,547,548,560,547,560,559,548,549,561,548,561,560,549,550,562,549,562,561,550,551,563,550,563,562,551,540,552,551,552,563,552,553,565,552,565,564,553,554,566,553,566,565,554,555,567,554,567,566,555,556,568,555,568,567,556,557,569,556,569,568,557,558,570,557,570,569,558,559,571,558,571,570,559,560,572,559,572,571,560,561,573,560,573,572,561,562,574,561,574,573,562,563,575,562,575,574,563,552,564,563,564,575,564,565,1,564,1,0,565,566,2,565,2,1,566,567,3,566,3,2,567,568,4,567,4,3,568,569,5,568,5,4,569,570,6,569,6,5,570,571,7,570,7,6,571,572,8,571,8,7,572,573,9,572,9,8,573,574,10,573,10,9,574,575,11,574,11,10,575,564,0,575,0,11]],["Bail.R",1,1,[0.003089,-0.015,0.006311,0.002465,-0.015,0.005358,0.001448,-0.015,0.004846,0.000311,-0.015,0.004911,-0.000642,-0.015,0.005535,-0.001154,-0.015,0.006552,-0.001089,-0.015,0.007689,-0.000465,-0.015,0.008642,0.000552,-0.015,0.009154,0.001689,-0.015,0.009089,0.002642,-0.015,0.008465,0.003154,-0.015,0.007448,0.003081,-0.014265,0.006261,0.002457,-0.014402,0.005318,0.00144,-0.014489,0.004812,0.000303,-0.014503,0.004879,-0.000649,-0.01444,0.0055,-0.001162,-0.014318,0.00651,-0.001098,-0.014168,0.007637,-0.000474,-0.014032,0.008579,0.000543,-0.013945,0.009085,0.00168,-0.013931,0.009019,0.002632,-0.013993,0.008397,0.003145,-0.014116,0.007388,0.003054,-0.01354,0.006109,0.002431,-0.013812,0.005196,0.001416,-0.013987,0.004711,0.00028,-0.014017,0.004784,-0.000672,-0.013894,0.005397,-0.001186,-0.013652,0.006384,-0.001122,-0.013354,0.007482,-0.000499,-0.013082,0.008395,0.000516,-0.012907,0.00888,0.001652,-0.012877,0.008807,0.002604,-0.013,0.008194,0.003117,-0.013243,0.007207,0.00301,-0.012842,0.005859,0.002389,-0.013244,0.004993,0.001375,-0.013502,0.004543,0.00024,-0.013545,0.004629,-0.000711,-0.013364,0.005228,-0.001225,-0.013005,0.006179,-0.001162,-0.012566,0.007228,-0.000541,-0.012164,0.008093,0.000473,-0.011906,0.008543,0.001607,-0.011862,0.008458,0.002559,-0.012044,0.007859,0.003072,-0.012403,0.006908,0.002949,-0.012196,0.005515,0.002327,-0.012717,0.004715,0.001313,-0.013045,0.004313,0.00018,-0.013094,0.004415,-0.000769,-0.012849,0.004994,-0.001281,-0.012377,0.005896,-0.001217,-0.011804,0.006878,-0.000595,-0.011283,0.007677,0.000419,-0.010955,0.00808,0.001552,-0.010906,0.007978,0.002501,-0.011151,0.007398,0.003013,-0.011623,0.006497,0.00287,-0.011607,0.005083,0.002246,-0.012235,0.004366,0.001232,-0.012624,0.004023,0.000101,-0.012672,0.004146,-0.000845,-0.012365,0.004701,-0.001351,-0.011785,0.00554,-0.001284,-0.011088,0.006438,-0.000659,-0.01046,0.007154,0.000354,-0.010071,0.007497,0.001486,-0.010023,0.007374,0.002431,-0.01033,0.006819,0.002938,-0.01091,0.00598,0.002776,-0.011081,0.00457,0.002149,-0.011804,0.003952,0.001135,-0.012246,0.00368,7e-06,-0.012289,0.003827,-0.000934,-0.011922,0.004354,-0.001435,-0.011243,0.005118,-0.001362,-0.010433,0.005916,-0.000735,-0.009711,0.006533,0.000279,-0.009269,0.006805,0.001407,-0.009225,0.006658,0.002348,-0.009593,0.006132,0.002849,-0.010272,0.005367,0.002663,-0.010663,0.003987,0.00202,-0.011458,0.003485,0.001,-0.011926,0.003295,-0.000125,-0.011943,0.003469,-0.001054,-0.011503,0.00396,-0.001537,-0.010725,0.004637,-0.001445,-0.009817,0.005318,-0.000803,-0.009022,0.005821,0.000218,-0.008554,0.00601,0.001343,-0.008537,0.005837,0.002271,-0.008977,0.005345,0.002755,-0.009755,0.004669,0.002528,-0.010351,0.003347,0.00186,-0.011194,0.002972,0.000828,-0.011665,0.002873,-0.000292,-0.011636,0.003076,-0.0012,-0.011117,0.003526,-0.001653,-0.010246,0.004103,-0.001528,-0.009256,0.004653,-0.00086,-0.008413,0.005028,0.000172,-0.007943,0.005127,0.001292,-0.007971,0.004924,0.0022,-0.008491,0.004474,0.002653,-0.009362,0.003897,0.002361,-0.010184,0.002665,0.001644,-0.011038,0.002431,0.00059,-0.011468,0.002429,-0.00052,-0.011359,0.002659,-0.001388,-0.01074,0.00306,-0.001782,-0.009778,0.003524,-0.001595,-0.008729,0.003927,-0.000879,-0.007875,0.004161,0.000176,-0.007445,0.004163,0.001286,-0.007554,0.003933,0.002154,-0.008173,0.003532,0.002547,-0.009136,0.003068,0.002113,-0.010236,0.001972,0.001298,-0.011028,0.001894,0.000205,-0.011331,0.001993,-0.000874,-0.011065,0.002242,-0.001649,-0.0103,0.002574,-0.001913,-0.009241,0.002901,-0.001595,-0.008173,0.003134,-0.000781,-0.007381,0.003211,0.000313,-0.007078,0.003113,0.001391,-0.007344,0.002864,0.002167,-0.008109,0.002532,0.002431,-0.009168,0.002205,0.001649,-0.010577,0.001328,0.000671,-0.011152,0.001416,-0.000453,-0.011165,0.001603,-0.00142,-0.010611,0.001838,-0.001971,-0.00964,0.002058,-0.00196,-0.008511,0.002205,-0.001388,-0.007526,0.002239,-0.00041,-0.00695,0.00215,0.000714,-0.006938,0.001963,0.001681,-0.007491,0.001728,0.002232,-0.008463,0.001508,0.002221,-0.009592,0.001361,0.000397,-0.011163,0.000934,-0.000723,-0.011074,0.00112,-0.00165,-0.01043,0.001274,-0.002134,-0.009402,0.001355,-0.002046,-0.008267,0.00134,-0.00141,-0.007328,0.001235,-0.000397,-0.006837,0.001066,0.000723,-0.006926,0.00088,0.00165,-0.00757,0.000726,0.002134,-0.008598,0.000645,0.002046,-0.009733,0.00066,0.00141,-0.010672,0.000765,-0.001263,-0.010888,0.000646,-0.002037,-0.010054,0.000664,-0.002301,-0.008951,0.000562,-0.001983,-0.007874,0.000368,-0.001169,-0.007114,0.000134,-7.6e-05,-0.006872,-7.9e-05,0.001002,-0.007214,-0.000212,0.001776,-0.008049,-0.00023,0.00204,-0.009152,-0.000129,0.001722,-0.010228,6.5e-05,0.000908,-0.010989,0.0003,-0.000185,-0.011231,0.000512,-0.001993,-0.010414,5.6e-05,-0.002415,-0.009376,-0.000152,-0.002259,-0.008293,-0.000467,-0.001568,-0.007454,-0.000805,-0.000525,-0.007084,-0.001076,0.000589,-0.007282,-0.001206,0.001475,-0.007995,-0.001162,0.001898,-0.009032,-0.000954,0.001742,-0.010116,-0.000638,0.00105,-0.010955,-0.0003,8e-06,-0.011325,-3e-05,-0.001106,-0.011127,0.0001,-0.002313,-0.010278,-0.000634,-0.002555,-0.009236,-0.001025,-0.002214,-0.008253,-0.001489,-0.001383,-0.007593,-0.001901,-0.000283,-0.007432,-0.002151,0.000789,-0.007814,-0.002172,0.001548,-0.008635,-0.001958,0.001789,-0.009677,-0.001567,0.001449,-0.01066,-0.001103,0.000617,-0.011321,-0.000691,-0.000482,-0.011481,-0.000441,-0.001555,-0.0111,-0.000421,-0.002504,-0.010404,-0.001321,-0.002661,-0.009416,-0.001864,-0.002239,-0.008532,-0.002444,-0.001351,-0.007988,-0.002905,-0.000235,-0.007931,-0.003123,0.00081,-0.008376,-0.003041,0.001504,-0.009203,-0.002679,0.001661,-0.010192,-0.002136,0.001239,-0.011076,-0.001556,0.000351,-0.01162,-0.001095,-0.000765,-0.011677,-0.000876,-0.00181,-0.011232,-0.000959,-0.002651,-0.010685,-0.001965,-0.00276,-0.009777,-0.002644,-0.002292,-0.008993,-0.003325,-0.001374,-0.008543,-0.003825,-0.00025,-0.008548,-0.004012,0.000777,-0.009006,-0.003834,0.001433,-0.009794,-0.00334,0.001542,-0.010703,-0.002661,0.001075,-0.011487,-0.00198,0.000156,-0.011937,-0.00148,-0.000967,-0.011932,-0.001293,-0.001995,-0.011474,-0.001471,-0.002768,-0.0111,-0.002552,-0.002854,-0.01029,-0.003348,-0.002366,-0.009606,-0.004116,-0.001432,-0.009229,-0.00465,-0.000305,-0.009263,-0.004806,0.000715,-0.009697,-0.004544,0.001354,-0.010415,-0.003933,0.00144,-0.011225,-0.003137,0.000951,-0.011909,-0.002369,1.8e-05,-0.012285,-0.001836,-0.001109,-0.012252,-0.001679,-0.002129,-0.011818,-0.001941,-0.002864,-0.011619,-0.003069,-0.002942,-0.010921,-0.003965,-0.002444,-0.010337,-0.004807,-0.001504,-0.010024,-0.005368,-0.000373,-0.010066,-0.005498,0.000645,-0.010451,-0.005163,0.001277,-0.011076,-0.004452,0.001355,-0.011774,-0.003555,0.000857,-0.012357,-0.002714,-8.3e-05,-0.01267,-0.002152,-0.001214,-0.012629,-0.002022,-0.002231,-0.012244,-0.002357,-0.002944,-0.012203,-0.003504,-0.003015,-0.011629,-0.004486,-0.00251,-0.011155,-0.005389,-0.001564,-0.010908,-0.005973,-0.000432,-0.010952,-0.006081,0.000585,-0.011278,-0.005684,0.001212,-0.011797,-0.004888,0.001283,-0.012371,-0.003907,0.000778,-0.012845,-0.003003,-0.000168,-0.013092,-0.002419,-0.0013,-0.013048,-0.002311,-0.002317,-0.012722,-0.002708,-0.003008,-0.012845,-0.003851,-0.003074,-0.012406,-0.0049,-0.002565,-0.012047,-0.005853,-0.001616,-0.011864,-0.006455,-0.000481,-0.011906,-0.006545,0.000535,-0.012162,-0.006098,0.00116,-0.012563,-0.005235,0.001226,-0.013002,-0.004186,0.000717,-0.013361,-0.003233,-0.000232,-0.013544,-0.002631,-0.001367,-0.013502,-0.002541,-0.002383,-0.013246,-0.002988,-0.003052,-0.013541,-0.004104,-0.003119,-0.013244,-0.005202,-0.002608,-0.013002,-0.00619,-0.001657,-0.012879,-0.006805,-0.000522,-0.012908,-0.006882,0.000495,-0.013082,-0.006399,0.001121,-0.013353,-0.005487,0.001187,-0.01365,-0.004389,0.000676,-0.013892,-0.003401,-0.000274,-0.014015,-0.002786,-0.00141,-0.013986,-0.002709,-0.002427,-0.013812,-0.003192,-0.00308,-0.014261,-0.004258,-0.003145,-0.014111,-0.005385,-0.002633,-0.013989,-0.006395,-0.001682,-0.013929,-0.007018,-0.000545,-0.013946,-0.007086,0.000472,-0.014035,-0.006581,0.001097,-0.014173,-0.005639,0.001162,-0.014323,-0.004512,0.00065,-0.014444,-0.003502,-0.000301,-0.014505,-0.00288,-0.001438,-0.014488,-0.002812,-0.002455,-0.014399,-0.003316,-0.003089,-0.015,-0.004311,-0.003154,-0.015,-0.005448,-0.002642,-0.015,-0.006465,-0.001689,-0.015,-0.007089,-0.000552,-0.015,-0.007154,0.000465,-0.015,-0.006642,0.001089,-0.015,-0.005689,0.001154,-0.015,-0.004552,0.000642,-0.015,-0.003535,-0.000311,-0.015,-0.002911,-0.001448,-0.015,-0.002846,-0.002465,-0.015,-0.003358,-0.003081,-0.01574,-0.004261,-0.003145,-0.015889,-0.005388,-0.002632,-0.01601,-0.006397,-0.001679,-0.016071,-0.007019,-0.000542,-0.016054,-0.007085,0.000474,-0.015964,-0.00658,0.001098,-0.015827,-0.005637,0.001162,-0.015677,-0.00451,0.000649,-0.015556,-0.0035,-0.000304,-0.015496,-0.002879,-0.00144,-0.015512,-0.002812,-0.002457,-0.015602,-0.003318,-0.003054,-0.016461,-0.004109,-0.003117,-0.016757,-0.005207,-0.002604,-0.016999,-0.006195,-0.001652,-0.017121,-0.006807,-0.000516,-0.017091,-0.006881,0.000499,-0.016917,-0.006396,0.001122,-0.016645,-0.005482,0.001186,-0.016349,-0.004384,0.000672,-0.016107,-0.003397,-0.00028,-0.015985,-0.002784,-0.001416,-0.016015,-0.00271,-0.002431,-0.016189,-0.003195,-0.00301,-0.017159,-0.003859,-0.003072,-0.017597,-0.004908,-0.002559,-0.017955,-0.005859,-0.001607,-0.018137,-0.006458,-0.000473,-0.018093,-0.006544,0.000541,-0.017835,-0.006093,0.001162,-0.017434,-0.005228,0.001225,-0.016995,-0.004179,0.000711,-0.016637,-0.003227,-0.00024,-0.016456,-0.002628,-0.001375,-0.016499,-0.002543,-0.002389,-0.016757,-0.002993,-0.002949,-0.017804,-0.003515,-0.003013,-0.018377,-0.004497,-0.002501,-0.018849,-0.005398,-0.001552,-0.019094,-0.005978,-0.000419,-0.019045,-0.00608,0.000595,-0.018717,-0.005677,0.001217,-0.018196,-0.004878,0.001281,-0.017623,-0.003896,0.000769,-0.017151,-0.002994,-0.00018,-0.016906,-0.002415,-0.001313,-0.016955,-0.002313,-0.002327,-0.017283,-0.002715,-0.00287,-0.018392,-0.003083,-0.002938,-0.01909,-0.00398,-0.002431,-0.01967,-0.004819,-0.001486,-0.019978,-0.005374,-0.000355,-0.01993,-0.005496,0.000659,-0.01954,-0.005154,0.001283,-0.018913,-0.004438,0.001351,-0.018215,-0.00354,0.000845,-0.017635,-0.002701,-0.000101,-0.017327,-0.002146,-0.001232,-0.017375,-0.002024,-0.002246,-0.017765,-0.002366,-0.002776,-0.018918,-0.00257,-0.002849,-0.019728,-0.003367,-0.002348,-0.020408,-0.00413,-0.001407,-0.020776,-0.004656,-0.000279,-0.020733,-0.004804,0.000735,-0.02029,-0.004532,0.001362,-0.019567,-0.003916,0.001435,-0.018757,-0.003119,0.000934,-0.018077,-0.002355,-7e-06,-0.017709,-0.001829,-0.001135,-0.017753,-0.001682,-0.002149,-0.018195,-0.001953,-0.002664,-0.019346,-0.001987,-0.002753,-0.020253,-0.002668,-0.002267,-0.021029,-0.003346,-0.001337,-0.021465,-0.003838,-0.000211,-0.021444,-0.004012,0.000807,-0.020972,-0.003822,0.001447,-0.020175,-0.003318,0.001535,-0.019267,-0.002637,0.001049,-0.018491,-0.001959,0.000119,-0.018055,-0.001467,-0.001006,-0.018077,-0.001293,-0.002025,-0.018549,-0.001483,-0.002529,-0.01965,-0.001347,-0.002653,-0.020639,-0.001898,-0.0022,-0.021509,-0.002476,-0.001292,-0.022028,-0.002927,-0.000171,-0.022056,-0.003129,0.000861,-0.021585,-0.003029,0.001529,-0.020743,-0.002653,0.001653,-0.019754,-0.002102,0.0012,-0.018883,-0.001524,0.000292,-0.018365,-0.001073,-0.000829,-0.018337,-0.000871,-0.001861,-0.018807,-0.000971,-0.002361,-0.019818,-0.000665,-0.002547,-0.020866,-0.001069,-0.002153,-0.021828,-0.001534,-0.001284,-0.022445,-0.001936,-0.000174,-0.022553,-0.002166,0.00088,-0.022123,-0.002163,0.001596,-0.021269,-0.001927,0.001782,-0.020221,-0.001523,0.001388,-0.019259,-0.001058,0.000519,-0.018641,-0.000656,-0.000591,-0.018533,-0.000427,-0.001645,-0.018964,-0.00043,-0.002115,-0.019767,2.9e-05,-0.002431,-0.020836,-0.000206,-0.002165,-0.021893,-0.000534,-0.001389,-0.022657,-0.000867,-0.000309,-0.022922,-0.001116,0.000783,-0.022617,-0.001214,0.001597,-0.021824,-0.001135,0.001913,-0.020755,-0.0009,0.001648,-0.019698,-0.000572,0.000871,-0.018934,-0.000239,-0.000208,-0.018669,1e-05,-0.001301,-0.018974,0.000108,-0.001644,-0.019417,0.00067,-0.002219,-0.020399,0.000635,-0.002235,-0.021529,0.000488,-0.001687,-0.022502,0.000268,-0.000722,-0.02306,3.4e-05,0.000402,-0.023052,-0.00015,0.001383,-0.02248,-0.000237,0.001958,-0.021498,-0.000201,0.001974,-0.020369,-5.4e-05,0.001426,-0.019395,0.000166,0.000461,-0.018838,0.000399,-0.000663,-0.018846,0.000584,-0.000397,-0.018837,0.001066,-0.00141,-0.019328,0.001235,-0.002046,-0.020267,0.00134,-0.002134,-0.021402,0.001355,-0.00165,-0.02243,0.001274,-0.000723,-0.023074,0.00112,0.000397,-0.023163,0.000934,0.00141,-0.022672,0.000765,0.002046,-0.021733,0.00066,0.002134,-0.020598,0.000645,0.00165,-0.01957,0.000726,0.000723,-0.018926,0.00088,0.001285,-0.019127,0.001348,0.000211,-0.018771,0.001481,-0.000884,-0.018999,0.001695,-0.001707,-0.019749,0.001932,-0.002038,-0.02082,0.00213,-0.001788,-0.021926,0.002235,-0.001024,-0.02277,0.002219,5e-05,-0.023126,0.002086,0.001145,-0.022899,0.001872,0.001968,-0.022149,0.001634,0.002299,-0.021077,0.001436,0.002049,-0.019971,0.001331,0.001996,-0.019591,0.001944,0.001111,-0.018876,0.001897,-3e-06,-0.018676,0.002026,-0.001046,-0.019043,0.002297,-0.00174,-0.01988,0.002636,-0.001898,-0.020962,0.002953,-0.001478,-0.022,0.003162,-0.000593,-0.022715,0.003209,0.00052,-0.022916,0.003079,0.001564,-0.022548,0.002809,0.002258,-0.021711,0.00247,0.002416,-0.020629,0.002153,0.002314,-0.019724,0.002634,0.001556,-0.018902,0.002419,0.000484,-0.01852,0.002439,-0.000616,-0.018679,0.002688,-0.001448,-0.019339,0.003101,-0.001789,-0.02032,0.003566,-0.001549,-0.021362,0.003958,-0.000791,-0.022184,0.004173,0.000281,-0.022567,0.004153,0.001381,-0.022407,0.003904,0.002213,-0.021748,0.003491,0.002555,-0.020766,0.003027,0.002505,-0.019597,0.00332,0.001811,-0.01877,0.002958,0.000766,-0.018325,0.002874,-0.00035,-0.018381,0.003093,-0.001238,-0.018924,0.003554,-0.001661,-0.019807,0.004135,-0.001505,-0.020795,0.00468,-0.000811,-0.021623,0.005042,0.000234,-0.022068,0.005126,0.00135,-0.022011,0.004907,0.002238,-0.021468,0.004446,0.002661,-0.020585,0.003865,0.002649,-0.019306,0.003966,0.00199,-0.018519,0.003472,0.00096,-0.018065,0.003295,-0.000163,-0.018065,0.003481,-0.00108,-0.01852,0.003981,-0.001544,-0.019306,0.004662,-0.001431,-0.020215,0.005339,-0.000772,-0.021001,0.005833,0.000257,-0.021455,0.006011,0.001381,-0.021455,0.005824,0.002297,-0.021001,0.005324,0.002761,-0.020214,0.004643,0.002768,-0.018899,0.004552,0.002129,-0.018181,0.003942,0.001109,-0.017747,0.00368,-1.8e-05,-0.017714,0.003837,-0.000951,-0.01809,0.004371,-0.00144,-0.018775,0.005138,-0.001353,-0.019586,0.005933,-0.000715,-0.020304,0.006543,0.000305,-0.020739,0.006805,0.001433,-0.020772,0.006648,0.002366,-0.020395,0.006115,0.002854,-0.01971,0.005348,0.002864,-0.018382,0.005069,0.002232,-0.017757,0.004357,0.001214,-0.017372,0.004021,8.3e-05,-0.01733,0.004152,-0.000857,-0.017643,0.004713,-0.001355,-0.018226,0.005555,-0.001277,-0.018924,0.006452,-0.000645,-0.019548,0.007163,0.000373,-0.019933,0.007499,0.001504,-0.019975,0.007369,0.002444,-0.019662,0.006807,0.002942,-0.019079,0.005965,0.002945,-0.017797,0.005504,0.002317,-0.017278,0.004708,0.001301,-0.016952,0.004311,0.000168,-0.016908,0.004419,-0.000778,-0.017155,0.005003,-0.001283,-0.017629,0.005907,-0.001212,-0.018203,0.006888,-0.000585,-0.018722,0.007684,0.000432,-0.019048,0.008081,0.001564,-0.019092,0.007973,0.00251,-0.018845,0.007389,0.003015,-0.018371,0.006486,0.003007,-0.017155,0.005851,0.002382,-0.016753,0.004988,0.001367,-0.016497,0.004542,0.000232,-0.016455,0.004632,-0.000717,-0.016638,0.005234,-0.001226,-0.016998,0.006187,-0.00116,-0.017437,0.007235,-0.000535,-0.017839,0.008098,0.000481,-0.018095,0.008545,0.001616,-0.018137,0.008455,0.002565,-0.017954,0.007853,0.003074,-0.017594,0.0069,0.003052,-0.016459,0.006104,0.002427,-0.016187,0.005192,0.00141,-0.016013,0.00471,0.000274,-0.015984,0.004786,-0.000676,-0.016107,0.005401,-0.001187,-0.01635,0.006389,-0.00112,-0.016647,0.007487,-0.000495,-0.016919,0.008399,0.000522,-0.017093,0.008882,0.001657,-0.017122,0.008805,0.002608,-0.016998,0.00819,0.003119,-0.016756,0.007202,0.00308,-0.015734,0.006258,0.002454,-0.015598,0.005316,0.001437,-0.015511,0.004812,0.000301,-0.015497,0.00488,-0.000651,-0.01556,0.005502,-0.001162,-0.015683,0.006512,-0.001097,-0.015832,0.007639,-0.000472,-0.015968,0.008581,0.000546,-0.016055,0.009086,0.001682,-0.016069,0.009018,0.002634,-0.016006,0.008395,0.003145,-0.015884,0.007385],[0,1,13,0,13,12,1,2,14,1,14,13,2,3,15,2,15,14,3,4,16,3,16,15,4,5,17,4,17,16,5,6,18,5,18,17,6,7,19,6,19,18,7,8,20,7,20,19,8,9,21,8,21,20,9,10,22,9,22,21,10,11,23,10,23,22,11,0,12,11,12,23,12,13,25,12,25,24,13,14,26,13,26,25,14,15,27,14,27,26,15,16,28,15,28,27,16,17,29,16,29,28,17,18,30,17,30,29,18,19,31,18,31,30,19,20,32,19,32,31,20,21,33,20,33,32,21,22,34,21,34,33,22,23,35,22,35,34,23,12,24,23,24,35,24,25,37,24,37,36,25,26,38,25,38,37,26,27,39,26,39,38,27,28,40,27,40,39,28,29,41,28,41,40,29,30,42,29,42,41,30,31,43,30,43,42,31,32,44,31,44,43,32,33,45,32,45,44,33,34,46,33,46,45,34,35,47,34,47,46,35,24,36,35,36,47,36,37,49,36,49,48,37,38,50,37,50,49,38,39,51,38,51,50,39,40,52,39,52,51,40,41,53,40,53,52,41,42,54,41,54,53,42,43,55,42,55,54,43,44,56,43,56,55,44,45,57,44,57,56,45,46,58,45,58,57,46,47,59,46,59,58,47,36,48,47,48,59,48,49,61,48,61,60,49,50,62,49,62,61,50,51,63,50,63,62,51,52,64,51,64,63,52,53,65,52,65,64,53,54,66,53,66,65,54,55,67,54,67,66,55,56,68,55,68,67,56,57,69,56,69,68,57,58,70,57,70,69,58,59,71,58,71,70,59,48,60,59,60,71,60,61,73,60,73,72,61,62,74,61,74,73,62,63,75,62,75,74,63,64,76,63,76,75,64,65,77,64,77,76,65,66,78,65,78,77,66,67,79,66,79,78,67,68,80,67,80,79,68,69,81,68,81,80,69,70,82,69,82,81,70,71,83,70,83,82,71,60,72,71,72,83,72,73,85,72,85,84,73,74,86,73,86,85,74,75,87,74,87,86,75,76,88,75,88,87,76,77,89,76,89,88,77,78,90,77,90,89,78,79,91,78,91,90,79,80,92,79,92,91,80,81,93,80,93,92,81,82,94,81,94,93,82,83,95,82,95,94,83,72,84,83,84,95,84,85,97,84,97,96,85,86,98,85,98,97,86,87,99,86,99,98,87,88,100,87,100,99,88,89,101,88,101,100,89,90,102,89,102,101,90,91,103,90,103,102,91,92,104,91,104,103,92,93,105,92,105,104,93,94,106,93,106,105,94,95,107,94,107,106,95,84,96,95,96,107,96,97,109,96,109,108,97,98,110,97,110,109,98,99,111,98,111,110,99,100,112,99,112,111,100,101,113,100,113,112,101,102,114,101,114,113,102,103,115,102,115,114,103,104,116,103,116,115,104,105,117,104,117,116,105,106,118,105,118,117,106,107,119,106,119,118,107,96,108,107,108,119,108,109,121,108,121,120,109,110,122,109,122,121,110,111,123,110,123,122,111,112,124,111,124,123,112,113,125,112,125,124,113,114,126,113,126,125,114,115,127,114,127,126,115,116,128,115,128,127,116,117,129,116,129,128,117,118,130,117,130,129,118,119,131,118,131,130,119,108,120,119,120,131,120,121,133,120,133,132,121,122,134,121,134,133,122,123,135,122,135,134,123,124,136,123,136,135,124,125,137,124,137,136,125,126,138,125,138,137,126,127,139,126,139,138,127,128,140,127,140,139,128,129,141,128,141,140,129,130,142,129,142,141,130,131,143,130,143,142,131,120,132,131,132,143,132,133,144,133,145,144,133,134,145,134,146,145,134,135,146,135,147,146,135,136,147,136,148,147,136,137,149,136,149,148,137,138,150,137,150,149,138,139,151,138,151,150,139,140,152,139,152,151,140,141,153,140,153,152,141,142,154,141,154,153,142,143,154,143,155,154,143,132,155,132,144,155,144,145,156,145,157,156,145,146,157,146,158,157,146,147,158,147,159,158,147,148,159,148,160,159,148,149,160,149,161,160,149,150,161,150,162,161,150,151,162,151,163,162,151,152,163,152,164,163,152,153,164,153,165,164,153,154,165,154,166,165,154,155,166,155,167,166,155,144,167,144,156,167,156,157,169,156,169,168,157,158,170,157,170,169,158,159,171,158,171,170,159,160,172,159,172,171,160,161,173,160,173,172,161,162,174,161,174,173,162,163,175,162,175,174,163,164,176,163,176,175,164,165,177,164,177,176,165,166,178,165,178,177,166,167,179,166,179,178,167,156,168,167,168,179,168,169,181,168,181,180,169,170,182,169,182,181,170,171,183,170,183,182,171,172,184,171,184,183,172,173,185,172,185,184,173,174,186,173,186,185,174,175,187,174,187,186,175,176,188,175,188,187,176,177,189,176,189,188,177,178,190,177,190,189,178,179,191,178,191,190,179,168,180,179,180,191,180,181,193,180,193,192,181,182,194,181,194,193,182,183,195,182,195,194,183,184,196,183,196,195,184,185,197,184,197,196,185,186,198,185,198,197,186,187,199,186,199,198,187,188,200,187,200,199,188,189,201,188,201,200,189,190,202,189,202,201,190,191,203,190,203,202,191,180,192,191,192,203,192,193,205,192,205,204,193,194,206,193,206,205,194,195,207,194,207,206,195,196,208,195,208,207,196,197,209,196,209,208,197,198,210,197,210,209,198,199,211,198,211,210,199,200,212,199,212,211,200,201,213,200,213,212,201,202,214,201,214,213,202,203,215,202,215,214,203,192,204,203,204,215,204,205,217,204,217,216,205,206,218,205,218,217,206,207,219,206,219,218,207,208,220,207,220,219,208,209,221,208,221,220,209,210,222,209,222,221,210,211,223,210,223,222,211,212,224,211,224,223,212,213,225,212,225,224,213,214,226,213,226,225,214,215,227,214,227,226,215,204,216,215,216,227,216,217,229,216,229,228,217,218,230,217,230,229,218,219,231,218,231,230,219,220,232,219,232,231,220,221,233,220,233,232,221,222,234,221,234,233,222,223,235,222,235,234,223,224,236,223,236,235,224,225,237,224,237,236,225,226,238,225,238,237,226,227,239,226,239,238,227,216,228,227,228,239,228,229,241,228,241,240,229,230,242,229,242,241,230,231,243,230,243,242,231,232,244,231,244,243,232,233,245,232,245,244,233,234,246,233,246,245,234,235,247,234,247,246,235,236,248,235,248,247,236,237,249,236,249,248,237,238,250,237,250,249,238,239,251,238,251,250,239,228,240,239,240,251,240,241,253,240,253,252,241,242,254,241,254,253,242,243,255,242,255,254,243,244,256,243,256,255,244,245,257,244,257,256,245,246,258,245,258,257,246,247,259,246,259,258,247,248,260,247,260,259,248,249,261,248,261,260,249,250,262,249,262,261,250,251,263,250,263,262,251,240,252,251,252,263,252,253,265,252,265,264,253,254,266,253,266,265,254,255,267,254,267,266,255,256,268,255,268,267,256,257,269,256,269,268,257,258,270,257,270,269,258,259,271,258,271,270,259,260,272,259,272,271,260,261,273,260,273,272,261,262,274,261,274,273,262,263,275,262,275,274,263,252,264,263,264,275,264,265,277,264,277,276,265,266,278,265,278,277,266,267,279,266,279,278,267,268,280,267,280,279,268,269,281,268,281,280,269,270,282,269,282,281,270,271,283,270,283,282,271,272,284,271,284,283,272,273,285,272,285,284,273,274,286,273,286,285,274,275,287,274,287,286,275,264,276,275,276,287,276,277,289,276,289,288,277,278,290,277,290,289,278,279,291,278,291,290,279,280,292,279,292,291,280,281,293,280,293,292,281,282,294,281,294,293,282,283,295,282,295,294,283,284,296,283,296,295,284,285,297,284,297,296,285,286,298,285,298,297,286,287,299,286,299,298,287,276,288,287,288,299,288,289,301,288,301,300,289,290,302,289,302,301,290,291,303,290,303,302,291,292,304,291,304,303,292,293,305,292,305,304,293,294,306,293,306,305,294,295,307,294,307,306,295,296,308,295,308,307,296,297,309,296,309,308,297,298,310,297,310,309,298,299,311,298,311,310,299,288,300,299,300,311,300,301,313,300,313,312,301,302,314,301,314,313,302,303,315,302,315,314,303,304,316,303,316,315,304,305,317,304,317,316,305,306,318,305,318,317,306,307,319,306,319,318,307,308,320,307,320,319,308,309,321,308,321,320,309,310,322,309,322,321,310,311,323,310,323,322,311,300,312,311,312,323,312,313,325,312,325,324,313,314,326,313,326,325,314,315,327,314,327,326,315,316,328,315,328,327,316,317,329,316,329,328,317,318,330,317,330,329,318,319,331,318,331,330,319,320,332,319,332,331,320,321,333,320,333,332,321,322,334,321,334,333,322,323,335,322,335,334,323,312,324,323,324,335,324,325,337,324,337,336,325,326,338,325,338,337,326,327,339,326,339,338,327,328,340,327,340,339,328,329,341,328,341,340,329,330,342,329,342,341,330,331,343,330,343,342,331,332,344,331,344,343,332,333,345,332,345,344,333,334,346,333,346,345,334,335,347,334,347,346,335,324,336,335,336,347,336,337,349,336,349,348,337,338,350,337,350,349,338,339,351,338,351,350,339,340,352,339,352,351,340,341,353,340,353,352,341,342,354,341,354,353,342,343,355,342,355,354,343,344,356,343,356,355,344,345,357,344,357,356,345,346,358,345,358,357,346,347,359,346,359,358,347,336,348,347,348,359,348,349,361,348,361,360,349,350,362,349,362,361,350,351,363,350,363,362,351,352,364,351,364,363,352,353,365,352,365,364,353,354,366,353,366,365,354,355,367,354,367,366,355,356,368,355,368,367,356,357,369,356,369,368,357,358,370,357,370,369,358,359,371,358,371,370,359,348,360,359,360,371,360,361,373,360,373,372,361,362,374,361,374,373,362,363,375,362,375,374,363,364,376,363,376,375,364,365,377,364,377,376,365,366,378,365,378,377,366,367,379,366,379,378,367,368,380,367,380,379,368,369,381,368,381,380,369,370,382,369,382,381,370,371,383,370,383,382,371,360,372,371,372,383,372,373,385,372,385,384,373,374,386,373,386,385,374,375,387,374,387,386,375,376,388,375,388,387,376,377,389,376,389,388,377,378,390,377,390,389,378,379,391,378,391,390,379,380,392,379,392,391,380,381,393,380,393,392,381,382,394,381,394,393,382,383,395,382,395,394,383,372,384,383,384,395,384,385,397,384,397,396,385,386,398,385,398,397,386,387,399,386,399,398,387,388,400,387,400,399,388,389,401,388,401,400,389,390,402,389,402,401,390,391,403,390,403,402,391,392,404,391,404,403,392,393,405,392,405,404,393,394,406,393,406,405,394,395,407,394,407,406,395,384,396,395,396,407,396,397,409,396,409,408,397,398,410,397,410,409,398,399,411,398,411,410,399,400,412,399,412,411,400,401,413,400,413,412,401,402,414,401,414,413,402,403,415,402,415,414,403,404,416,403,416,415,404,405,417,404,417,416,405,406,418,405,418,417,406,407,419,406,419,418,407,396,408,407,408,419,408,409,421,408,421,420,409,410,422,409,422,421,410,411,423,410,423,422,411,412,424,411,424,423,412,413,425,412,425,424,413,414,426,413,426,425,414,415,427,414,427,426,415,416,428,415,428,427,416,417,429,416,429,428,417,418,430,417,430,429,418,419,431,418,431,430,419,408,420,419,420,431,420,421,433,420,433,432,421,422,434,421,434,433,422,423,435,422,435,434,423,424,436,423,436,435,424,425,437,424,437,436,425,426,438,425,438,437,426,427,439,426,439,438,427,428,440,427,440,439,428,429,441,428,441,440,429,430,442,429,442,441,430,431,443,430,443,442,431,420,432,431,432,443,432,433,445,432,445,444,433,434,446,433,446,445,434,435,447,434,447,446,435,436,448,435,448,447,436,437,449,436,449,448,437,438,450,437,450,449,438,439,451,438,451,450,439,440,452,439,452,451,440,441,453,440,453,452,441,442,454,441,454,453,442,443,455,442,455,454,443,432,444,443,444,455,444,445,457,444,457,456,445,446,458,445,458,457,446,447,459,446,459,458,447,448,460,447,460,459,448,449,461,448,461,460,449,450,462,449,462,461,450,451,463,450,463,462,451,452,464,451,464,463,452,453,465,452,465,464,453,454,466,453,466,465,454,455,467,454,467,466,455,444,456,455,456,467,456,457,469,456,469,468,457,458,470,457,470,469,458,459,471,458,471,470,459,460,472,459,472,471,460,461,473,460,473,472,461,462,474,461,474,473,462,463,475,462,475,474,463,464,476,463,476,475,464,465,477,464,477,476,465,466,478,465,478,477,466,467,479,466,479,478,467,456,468,467,468,479,468,469,481,468,481,480,469,470,482,469,482,481,470,471,483,470,483,482,471,472,484,471,484,483,472,473,485,472,485,484,473,474,486,473,486,485,474,475,487,474,487,486,475,476,488,475,488,487,476,477,489,476,489,488,477,478,490,477,490,489,478,479,491,478,491,490,479,468,480,479,480,491,480,481,493,480,493,492,481,482,494,481,494,493,482,483,495,482,495,494,483,484,496,483,496,495,484,485,497,484,497,496,485,486,498,485,498,497,486,487,499,486,499,498,487,488,500,487,500,499,488,489,501,488,501,500,489,490,502,489,502,501,490,491,503,490,503,502,491,480,492,491,492,503,492,493,505,492,505,504,493,494,506,493,506,505,494,495,507,494,507,506,495,496,508,495,508,507,496,497,509,496,509,508,497,498,510,497,510,509,498,499,511,498,511,510,499,500,512,499,512,511,500,501,513,500,513,512,501,502,514,501,514,513,502,503,515,502,515,514,503,492,504,503,504,515,504,505,517,504,517,516,505,506,518,505,518,517,506,507,519,506,519,518,507,508,520,507,520,519,508,509,521,508,521,520,509,510,522,509,522,521,510,511,523,510,523,522,511,512,524,511,524,523,512,513,525,512,525,524,513,514,526,513,526,525,514,515,527,514,527,526,515,504,516,515,516,527,516,517,529,516,529,528,517,518,530,517,530,529,518,519,531,518,531,530,519,520,532,519,532,531,520,521,533,520,533,532,521,522,534,521,534,533,522,523,535,522,535,534,523,524,536,523,536,535,524,525,537,524,537,536,525,526,538,525,538,537,526,527,539,526,539,538,527,516,528,527,528,539,528,529,541,528,541,540,529,530,542,529,542,541,530,531,543,530,543,542,531,532,544,531,544,543,532,533,545,532,545,544,533,534,546,533,546,545,534,535,547,534,547,546,535,536,548,535,548,547,536,537,549,536,549,548,537,538,550,537,550,549,538,539,551,538,551,550,539,528,540,539,540,551,540,541,553,540,553,552,541,542,554,541,554,553,542,543,555,542,555,554,543,544,556,543,556,555,544,545,557,544,557,556,545,546,558,545,558,557,546,547,559,546,559,558,547,548,560,547,560,559,548,549,561,548,561,560,549,550,562,549,562,561,550,551,563,550,563,562,551,540,552,551,552,563,552,553,565,552,565,564,553,554,566,553,566,565,554,555,567,554,567,566,555,556,568,555,568,567,556,557,569,556,569,568,557,558,570,557,570,569,558,559,571,558,571,570,559,560,572,559,572,571,560,561,573,560,573,572,561,562,574,561,574,573,562,563,575,562,575,574,563,552,564,563,564,575,564,565,1,564,1,0,565,566,2,565,2,1,566,567,3,566,3,2,567,568,4,567,4,3,568,569,5,568,5,4,569,570,6,569,6,5,570,571,7,570,7,6,571,572,8,571,8,7,572,573,9,572,9,8,573,574,10,573,10,9,574,575,11,574,11,10,575,564,0,575,0,11]],["North Star.R",1,0,[0.027,-0.057,-0.001,0.009192,-0.047808,-0.001,0.0,-0.017,-0.001,-0.009192,-0.047808,-0.001,-0.027,-0.057,-0.001,-0.009192,-0.066192,-0.001,0.0,-0.097,-0.001,0.009192,-0.066192,-0.001,0.027,-0.057,0.004,0.009192,-0.047808,0.004,0.0,-0.017,0.004,-0.009192,-0.047808,0.004,-0.027,-0.057,0.004,-0.009192,-0.066192,0.004,0.0,-0.097,0.004,0.009192,-0.066192,0.004,0.0135,-0.057,0.01,0.004596,-0.052404,0.01,0.0,-0.037,0.01,-0.004596,-0.052404,0.01,-0.0135,-0.057,0.01,-0.004596,-0.061596,0.01,0.0,-0.077,0.01,0.004596,-0.061596,0.01,0.0135,-0.057,-0.007,0.004596,-0.052404,-0.007,0.0,-0.037,-0.007,-0.004596,-0.052404,-0.007,-0.0135,-0.057,-0.007,-0.004596,-0.061596,-0.007,0.0,-0.077,-0.007,0.004596,-0.061596,-0.007,0.0,-0.057,0.016,0.0,-0.057,-0.013],[0,1,9,0,9,8,8,9,17,8,17,16,24,25,1,24,1,0,16,17,32,25,24,33,1,2,10,1,10,9,9,10,18,9,18,17,25,26,2,25,2,1,17,18,32,26,25,33,2,3,11,2,11,10,10,11,19,10,19,18,26,27,3,26,3,2,18,19,32,27,26,33,3,4,12,3,12,11,11,12,20,11,20,19,27,28,4,27,4,3,19,20,32,28,27,33,4,5,13,4,13,12,12,13,21,12,21,20,28,29,5,28,5,4,20,21,32,29,28,33,5,6,14,5,14,13,13,14,22,13,22,21,29,30,6,29,6,5,21,22,32,30,29,33,6,7,15,6,15,14,14,15,23,14,23,22,30,31,7,30,7,6,22,23,32,31,30,33,7,0,8,7,8,15,15,8,16,15,16,23,31,24,0,31,0,7,23,16,32,24,31,33]]]]
 const earring=new T.Group(),drop=new T.Group()
 head.add(earring);earring.position.fromArray(stud);earring.position.y-=.49
 earring.add(drop);drop.position.fromArray(hinge).sub(new T.Vector3(...stud))
 const shimmer={value:0}
 const chrome=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{shimmer},vertexShader:`
 varying vec3 N,P;
 void main(){N=normalMatrix*normal;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 N,P;uniform float shimmer;
 void main(){
 vec3 n=normalize(N);if(n.z<0.)n=-n;
 vec3 v=reflect(vec3(0.,0.,-1.),n);
 float q=v.y+.42*v.x+.17*v.z;
 float soft=smoothstep(-.25,.29,q);
 float strip=exp(-abs(q+.54)*10.)+.62*exp(-abs(q-.82)*15.);
 float key=pow(max(dot(v,normalize(vec3(.42,.59,.71))),0.),12.);
 float sweep=exp(-abs(v.x+.26*v.y+P.y*4.+shimmer)*9.);
 vec3 c=mix(vec3(.17,.16,.24),vec3(.89,.93,1.),soft);
 c+=vec3(.94,.96,1.)*(strip+key+sweep*.78)+vec3(.34,.20,.62)*max(-v.x,0.)*.66;
 gl_FragColor=vec4(c,1.);}`})
 for(const [name,moving,smooth,v,f] of silverMeshes){
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(f)
  if(!smooth)g=g.toNonIndexed()
  g.computeVertexNormals()
  const obj=new T.Mesh(g,chrome);obj.name=name;parts[name]=obj;(moving?drop:earring).add(obj)
 }
 const flash=jewels[0].clone();flash.geometry=jewels[0].geometry.clone();flash.material=jewels[0].material.clone()
 flash.material.uniforms.tint.value.set(.66,.76,1)
 flash.material.uniforms.phase.value=0
 flash.position.set(-.008,-.054,.018);flash.renderOrder=12;drop.add(flash);jewels.push(flash)
 let swing=0,speed=0,wobble=0,vw=0
 function swingSilver(t,dt,hx){
  const impulse=velocity.y+.3*velocity.x
  const target=reduced?0:Math.max(-.46,Math.min(.46,-.23*impulse-.08*hx-head.rotation.z+.019*Math.sin(2.8*t)))
  for(let d=dt;d>0;d-=.008){
   const h=Math.min(.008,d)
   speed+=((target-swing)*154-speed*6.6)*h;swing+=h*speed
   vw+=((.65*swing-.09*velocity.x-wobble)*113-vw*7)*h;wobble+=vw*h
  }
  drop.rotation.set(-.075+.09*Math.sin(swing*3),.16+1.12*wobble,Math.max(-.48,Math.min(.43,swing)),'ZXY')
  shimmer.value=.53*Math.sin(1.77*t)+head.rotation.y+1.6*wobble
  const light=flash.material.uniforms
  light.time.value=reduced?1:t*1.17;light.heading.value=head.rotation.y+wobble*1.6
  flash.visible=!reduced
  flash.scale.setScalar(.62+.19*Math.min(1,Math.abs(speed)))
 }


 let inView=true;const observer=new IntersectionObserver(([e])=>inView=e.isIntersecting);observer.observe(el)
 const frost={value:0},lensPower={value:0},lensAt={value:new T.Vector2(.5,.5)},lensGoal=lensAt.value.clone(),resolution={value:new T.Vector2(1,1)}
 let elapsed20=0,isOver=false,changeTime=0,from=0,goal=-1,starting=true
 const isStudio=()=>document.body.classList.contains('studio')
 let lastX=0,lastY=0,lastMove=-Infinity,lastEvent=0,strength=0,unpainted=false
 function pointGlass(e){
  const now=performance.now(),x=e.clientX,y=e.clientY,stamp=e.timeStamp||now
  if(isOver&&e.type==='pointermove'&&!reduced){
   const dist=Math.hypot(x-lastX,y-lastY)
   if(dist<1.5)return
   const speed=dist/Math.max(7,Math.min(36,stamp-lastEvent))
   strength=Math.max(strength*Math.exp(-(now-lastMove)/65),Math.min(1,Math.max(0,(speed-motionSettings.speedThreshold)/motionSettings.fullSpeed))**.74)
   lastMove=now;unpainted=true
  }else{strength=0;lastMove=-Infinity}
  lastX=x;lastY=y;lastEvent=stamp
  const r=canvas.getBoundingClientRect()
  lensGoal.set((x-r.left)/r.width,1-(y-r.top)/r.height)
  if(!isOver)lensAt.value.copy(lensGoal)
  isOver=true
 }
 function updateMotion(dt){
  const age=unpainted?0:performance.now()-lastMove
  unpainted=false
  const fade=Math.min(1,Math.max(0,(age-motionSettings.holdMs)/motionSettings.fadeMs))
  energy21.value=isOver&&!reduced?strength*(1-fade*fade*(3-2*fade)):0
  lensPower.value=energy21.value*motionSettings.reflection
  lensAt.value.lerp(lensGoal,1-Math.exp(-dt*28))
 }
 on(el,'pointermove',pointGlass);on(el,'pointerenter',pointGlass);on(el,'pointerdown',pointGlass)
 on(el,'pointerleave',()=>isOver=false);on(el,'pointercancel',()=>isOver=false)
 on(el,'pointerup',e=>{if(e.pointerType==='touch')isOver=false})
 const backdrop=document.createElement('canvas')
 backdrop.width=2048;backdrop.height=1024
 const ctx=backdrop.getContext('2d'),glassMap={value:new T.CanvasTexture(backdrop)},mapBox={value:new T.Vector4()},phase20={value:0},titleMix={value:1}
 function room(){
  const w=backdrop.width,h=backdrop.height
  ctx.fillStyle='#fbfcff';ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#c2c7cc';ctx.lineWidth=2
  for(let x=0;x<w;x+=w/8)ctx.strokeRect(x,0,w/8,h)
  for(let y=0;y<h;y+=h/5)ctx.strokeRect(0,y,w,h/5)
  ctx.fillStyle='#06080e';ctx.font='600 305px Arial';ctx.save()
  const narrow=matchMedia('(max-aspect-ratio:1/1),(max-width:950px)').matches
  ctx.translate(.03*w,(narrow?.165:.13)*h)
  ctx.scale(.94*w/ctx.measureText('WANG JING').width,h*(narrow?.19:.36)/274)
  ctx.fillText('WANG JING',0,245);ctx.restore();glassMap.value.needsUpdate=true
 }
 room();on(window,'resize',room)
 function glassCoords(){
  const a=canvas.getBoundingClientRect()
  mapBox.value.set(a.left/innerWidth,1-a.bottom/innerHeight,a.width/innerWidth,a.height/innerHeight)
  titleMix.value=isStudio()?Math.max(0,1-scrollY/(innerHeight*.65)):0
 }
 const glassHead=`
 uniform float frost,lensPower,phase20,titleMix;
 uniform vec2 lensAt,resolution;
 uniform vec4 mapBox;
 uniform sampler2D glassMap;
 float noise20(vec2 p){return fract(sin(dot(p,vec2(57.13,37.72)))*14781.31);}
 float room20(vec2 uv){return texture2D(glassMap,clamp(uv,.002,.998)).r;}
 `
 const glassTail=`
 if(frost>.0001||lensPower>.001){
  vec2 uv20=gl_FragCoord.xy/resolution;
  vec3 nn=normalize(NORMAL19);if(nn.z<0.)nn=-nn;
  float lum=dot(gl_FragColor.rgb,vec3(.28,.57,.15));
  vec2 delta=(uv20-lensAt)*vec2(1.44,1.);
  float radius=length(delta);
  float ripple=sin(40.*radius-3.*phase20)*.013;
  float hit=(1.-smoothstep(.12,.49,radius+ripple))*lensPower;
  float band20=frost*1.55-.275-uv20.y;
  float grain20=noise20(floor(uv20*vec2(88.,158.))+mod(floor(phase20*13.),251.));
  float scan=1.-smoothstep(.0,.19,abs(band20));
  float glass=smoothstep(-.115,.115,band20+.21*(grain20-.5));
  vec3 refl=reflect(vec3(0.,0.,-1.),nn);
  vec3 refr=refract(vec3(0.,0.,-1.),nn,.64);
  float edge20=pow(1.-abs(nn.z),1.65);
  vec2 at=mapBox.xy+uv20*mapBox.zw;
  vec2 bend=refr.xy*vec2(.32,.5)+vec2(.017,.027)*sin(uv20.yx*15.);
  vec2 split=bend*(.045+.13*hit);
  vec3 roomLight=vec3(room20(at+bend-split),room20(at+bend),room20(at+bend+split));
  roomLight=mix(vec3(.96),roomLight,titleMix);
  float slope=refl.y+.31*refl.x+.16*sin(7.*refl.x+uv20.y*5.)+.36*lensPower*(lensAt.x-.5);
  float k=refl.x-.53*refl.y+.37*sin(4.*refl.y+phase20*.28)+.9*lensPower*(lensAt.y-.5);
  float strip=smoothstep(.025,.10,abs(slope-.19));
  float dark=1.-smoothstep(.22,.33,abs(k+.32));
  float shine=pow(max(0.,dot(nn,normalize(vec3(-.25,.62,1.)))),17.);
  vec3 ice=vec3(.967,.979,1.)*(.67+.25*lum+.124*nn.y+.064*nn.z-.29*edge20+.19*shine);
  ice*=.70+.30*roomLight;
  ice+=vec3(.12)*(1.-strip)-vec3(.13)*dark;
  vec3 studioLight=mix(vec3(.019,.027,.060),vec3(.96,.98,1.),smoothstep(-.10,.11,slope));
  studioLight*=1.-.92*dark;
  studioLight*=.16+.84*roomLight;studioLight+=.025*roomLight;
  studioLight+=vec3(.01,.26,1.53)*(exp(-abs(k+.05)*15.)+exp(-abs(slope+.16)*18.));
  studioLight+=vec3(1.26,.53,.025)*(exp(-abs(k+.57)*18.)+exp(-abs(slope+.31)*22.));
  studioLight+=vec3(.36,.7,1.)*(1.-strip)+vec3(.7)*shine;
  float intensity=clamp(hit*1.63+.12*edge20,0.,1.);
  vec3 faceted=mix(ice,studioLight,intensity);
  vec3 base=mix(gl_FragColor.rgb,studioLight,smoothstep(.02,.96,hit)*.90);
  gl_FragColor.rgb=mix(base,faceted,glass);
  float fracture=step(.78,grain20)*exp(-abs(radius-.22)*32.)*lensPower;
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.03,.5,1.),vec3(1.,.65,.22),grain20),max(fracture,.86*scan*step(.32,grain20)));
 }
 `


 const done=new Set()
 for(const [name,obj] of Object.entries(parts)){
  const m=obj.material
  if(done.has(m)||!m.isShaderMaterial||m===chrome)continue
  done.add(m)
  Object.assign(m.uniforms,{frost,lensAt,lensPower,resolution,phase20,glassMap,mapBox,titleMix})
  const normal=name.startsWith('Lens')?'ray':name.includes('lash')||name.startsWith('Ear root')?'no':'N'
  const extra=name==='Filaments'?'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.7,.74,.78),frost);gl_FragColor.a*=1.-.75*frost;':glassTail.replace('NORMAL19',normal)
  m.fragmentShader=glassHead+m.fragmentShader.replace(/}\s*$/,extra+'\n}')
  m.vertexShader='uniform float frost,lensPower,phase20;uniform vec2 lensAt;\n'+m.vertexShader.replace(/}\s*$/,`
    float band19=frost*1.5-.75-gl_Position.y*.5;
    float strip19=fract(sin(floor(gl_Position.y*65.)*47.31)*1531.);
    vec2 coord20=gl_Position.xy*.5+.5;
    float pulse20=exp(-abs(length(coord20-lensAt)-.22)*42.)*lensPower;
    gl_Position.x+=pulse20*step(.75,strip19)*(strip19-.86)*.12;
    gl_Position.x+=(strip19-.5)*.21*(1.-smoothstep(.0,.13,abs(band19)));
  }`)
 }
 function updateGlass(ms,dt){
  const aim=isStudio()?1:0
  if(goal===-1){frost.value=1-aim;starting=true}
  if(starting&&goal===aim&&changeTime===0&&!document.documentElement.classList.contains("waiting")){changeTime=ms;starting=false}
  phase20.value=reduced?0:(ms*.001)%(50*Math.PI)
  if(aim||frost.value>.001||isOver)glassCoords()
  if(aim!==goal){elapsed20=0;changeTime=starting?0:ms;from=frost.value;goal=aim}
  elapsed20+=Math.min(.10,dt);const u=reduced?1:starting?0:Math.min(1,elapsed20/1.05)
  frost.value=from+(goal-from)*u*u*(3-2*u)
  updateMotion(dt);  resolution.value.set(canvas.width,canvas.height)
  for(const j of jewels)if(j!==flash)j.visible=frost.value<.45
 }


 const fxScene=new T.Scene(), origin21=new T.Vector2()
 const image21={value:null},energy21={value:0}
 const signal=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthTest:false,depthWrite:false,blending:T.NoBlending,
  uniforms:{image21,energy21,lensAt,lensPower,phase20,resolution},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  uniform sampler2D image21;
  uniform float energy21,lensPower,phase20;
  uniform vec2 lensAt,resolution;
  float rnd(float x){return fract(sin(x*17.131)*743.215);}
  void main(){
   vec2 p=gl_FragCoord.xy/resolution;
   vec2 d=p-lensAt;
   float zone=1.-smoothstep(.09,.41,length(d*vec2(.92,1.36)));
   float power=zone*energy21;
   float tick=mod(floor(phase20*6.),127.);
   float band=floor(p.y*72.);
   float row=rnd(band+tick*79.);
   float fine=rnd(floor(p.y*184.)+tick*183.);
   float block=step(.87-.085*energy21,row);
   float line=step(.955-.035*energy21,fine);
   float cut=1.-smoothstep(.002,.006,abs(d.y-.018));
   float side=sign(lensAt.x-.5);
   float slip=(row-.893)*block*.83+(fine-.96)*line*1.73+side*.071*cut;
   vec2 q=p-vec2(power*slip,0.);
   float spread=power*(.0015+.007*block+.009*line+.012*cut);
   vec4 c=texture2D(image21,q);
   vec4 a=texture2D(image21,q+vec2(spread,0.));
   vec4 b=texture2D(image21,q-vec2(spread,0.));
   vec3 rgb=mix(c.rgb,vec3(a.r,c.g,b.b),.58);
   float alpha=mix(c.a,max(c.a,max(a.a,b.a)),.58);
   float shard=step(.9-.09*energy21,rnd(floor(p.y*133.)+tick*53.))*step(.38,rnd(floor(p.x*27.)+band*17.+tick));
   vec4 ghost=texture2D(image21,p-vec2(sign(p.x-.5)*(.064+.107*row),0.));
   float opacity=shard*(1.-alpha)*energy21*.72*(1.-smoothstep(.12,.39,length(d*vec2(.8,1.5))));
   rgb+=opacity*(ghost.rgb*.74+mix(vec3(.04,.33,.48),vec3(.53,.19,.04),step(.55,row))*ghost.a);
   alpha+=opacity*ghost.a;
   gl_FragColor=vec4(min(rgb,vec3(alpha)),alpha);
  }`
 }))
 signal.frustumCulled=false;fxScene.add(signal)
 function distort21(dt){
  if(reduced||energy21.value<.005)return
  const {width,height}=canvas
  if(!width||!height)return
  let tex=image21.value
  if(!tex||tex.image.width!==width||tex.image.height!==height){
   tex?.dispose()
   tex=image21.value=new T.FramebufferTexture(width,height)
   tex.minFilter=tex.magFilter=T.LinearFilter
  }
  renderer.copyFramebufferToTexture(origin21,tex)
  renderer.render(fxScene,camera)
 }
 function resetSignal(){
  isOver=false;strength=0;lastMove=-Infinity;unpainted=false;energy21.value=lensPower.value=0
 }
 on(window,'blur',resetSignal)
 on(document,'visibilitychange',resetSignal)



 function loop(ms){
 raf=requestAnimationFrame(loop)
 if(document.hidden||!inView||document.querySelector('dialog[open]')){last=ms/1000;return}
 let t=ms/1000,realDt=t-last,dt=Math.max(0,Math.min(.14,realDt));last=t
 const ease=(a,b,k=7)=>a+(b-a)*(1-Math.exp(-dt*k))
 let [sm,other,up,raise,lid,lid2,tilt,yaw,gaze]=[[0,0,0,0,1,1,0,0,0],[.93,.83,.23,.14,.91,.93,-.03,.018,.002],[.37,.08,1,-.12,1.045,.90,.055,-.055,-.004],[.16,.21,.92,.84,1.09,1.09,-.076,.055,.004]][mode]
 const rest=!reduced&&!drag&&performance.now()-interacted>2200
 idle=ease(idle,rest?1:0,rest?2.6:14)
 if(rest&&t>=nextLook){
  beat++
  lookX=beat%2?(.34+.29*Math.random())*(beat%4===1?-1:1):.09*(Math.random()-.5)
  lookY=beat%2?Math.random()*.49-.32:0
  nextLook=t+(beat%2?1.35:2.1)+Math.random()*1.65
 }
 driftX=ease(driftX,rest?lookX:0,3.1);driftY=ease(driftY,rest?lookY:0,3.1)
 const bob=reduced?0:Math.sin(t*1.47+.25*Math.sin(t*.42))
 const hx=mx*(1-idle)+idle*(.8*driftX+.065*Math.sin(t*1.1))
 const hy=my*(1-idle)+idle*(.78*driftY+.056*Math.sin(t*.8))
 const gx=mx*(1-idle)+idle*lookX,gy=my*(1-idle)+idle*lookY
 const lift=idle*(.5+.5*Math.sin(t*1.19))*(.5+.5*Math.cos(t*.79))
 
 head.rotation.y=follow('y',drag?px*.52:hx*.195+yaw,dt)
 head.rotation.x=follow('x',drag?py*.23:hy*.114+.008*bob+(mode===3?-.028:mode===1?.009:0),dt)
 head.rotation.z=follow('z',tilt-.024*hx+idle*.019*Math.sin(.94*t),dt)
 head.position.y=.49+(.0025+idle*.002)*bob
 for(let b of [l,r]){b.position.x=ease(b.position.x,gx*.0095+gaze,15);b.position.y=ease(b.position.y,-gy*.006+(mode===3?.002:0),15)}
 br.position.y=ease(br.position.y,.020*up+.004*lift);bl.position.y=ease(bl.position.y,.019*raise+.003*lift)
 sr.position.y=ease(sr.position.y,.017*sm+.002*lift);sl.position.y=ease(sl.position.y,.017*other+.002*lift)
 sr.position.x=ease(sr.position.x,-.007*sm);sl.position.x=ease(sl.position.x,.007*other)
 sr.position.z=ease(sr.position.z,-.0015*sm);sl.position.z=ease(sl.position.z,-.0015*other)
 lip.position.y=ease(lip.position.y,.0009*sm-(mode===3?.003:0))
 updateEyes(performance.now(),realDt*1000)
 er.scale.y=ease(er.scale.y,lid,12);elid.scale.y=ease(elid.scale.y,lid2,12)
 parts['Upper lashes.R'].material.uniforms.lidScale.value=er.scale.y
 parts['Upper lashes.L'].material.uniforms.lidScale.value=elid.scale.y
 clock.value=reduced?0:t;skinTurn.value=heading.value=head.rotation.y
 swingSilver(t,dt,hx)
 updateGlass(ms,dt)
 renderer.render(scene,camera);distort21(dt)
 }
 if(!reduced)renderer.compile(fxScene,camera)
 last=performance.now()/1000;loop(performance.now());el.classList.add('ready')
 return {pose,setPins,parts,bones,blink(){nextBlink=performance.now();peakSeen=false;forced=null},setBlink(v){forced=v==null?null:Math.min(1,Math.max(0,v))},dispose(){cancelAnimationFrame(raf);ac.abort();observer.disconnect();glassMap.value.dispose();resize.disconnect();Object.values(parts).forEach(m=>{m.geometry.dispose();m.material.dispose()});sk.dispose();atlas.dispose();yarn.dispose();dots.dispose();skinmap.dispose();relief.dispose();jewels.forEach(j=>{j.geometry.dispose();j.material.dispose()});sparkles.forEach(m=>{m.geometry.dispose();m.material.dispose()});image21.value?.dispose();signal.material.dispose();signal.geometry.dispose();renderer.dispose();canvas.remove();el.classList.remove('ready')}}
}
