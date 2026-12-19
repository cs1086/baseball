import * as THREE from 'three'

const { PI, sin, cos, hypot, sqrt } = Math
const POLE = 100 / sqrt(2)
const CREAM = 0xfff3d7
const BLUE = 0x156ec9
const ORANGE = 0xff6e32
const NAVY = 0x12324b
const GOLD = 0xffcb36

// Each bay has its own coordinate frame. +x runs along the wall, +z faces the field.
// Bake the fixed geometry together so the fans, seats and railings cost very few draws.
class Scenery {
  constructor() {
    this.xyz = []
    this.rgb = []
    this.tint = new THREE.Color()
    this.frame()
  }
  frame(x = 0, z = 0, angle = 0) {
    this.x = x
    this.z = z
    this.c = cos(angle)
    this.s = sin(angle)
  }
  face(color, a, b, c, d) {
    const { r, g, b: blue } = this.tint.set(color)
    for (const [x,y,z] of d ? [a,b,c,a,c,d] : [a,b,c]) {
      this.xyz.push(this.x + x*this.c - z*this.s, y, this.z + x*this.s + z*this.c)
      this.rgb.push(r,g,blue)
    }
  }
  box(x,y,z,w,h,l,color) {
    const x0=x-w/2, x1=x+w/2, y0=y-h/2, y1=y+h/2, z0=z-l/2, z1=z+l/2
    const a=[x0,y0,z1], b=[x1,y0,z1], c=[x1,y1,z1], d=[x0,y1,z1]
    const e=[x0,y0,z0], f=[x1,y0,z0], g=[x1,y1,z0], i=[x0,y1,z0]
    this.face(color,a,b,c,d)
    this.face(color,b,f,g,c)
    this.face(color,f,e,i,g)
    this.face(color,e,a,d,i)
    this.face(color,d,c,g,i)
    this.face(color,a,e,f,b)
  }
  // Tapered posts, or low-poly cones. Both radii are measured in metres.
  post(x,y,z,r,h,color,top=r,n=8) {
    let a=[x+r,y,z], b=[x+top,y+h,z]
    for(let i=1;i<=n;i++) {
      const t=2*PI*i/n
      const c=[x+r*cos(t),y,z+r*sin(t)]
      const d=[x+top*cos(t),y+h,z+top*sin(t)]
      if (top) {
        this.face(color,a,b,d,c)
        this.face(color,b,[x,y+h,z],d)
      } else this.face(color,a,b,c)
      a=c
      b=d
    }
  }
  finish(group,name,shadows=false,unlit=false) {
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3))
    const options={vertexColors:true,side:THREE.DoubleSide}
    if (!unlit) geometry.computeVertexNormals()
    const mesh=new THREE.Mesh(geometry, unlit ? new THREE.MeshBasicMaterial(options) : new THREE.MeshLambertMaterial(options))
    mesh.name=name
    mesh.receiveShadow=mesh.castShadow=shadows
    group.add(mesh)
    this.xyz.length=this.rgb.length=0
  }
}

function texture(w,h,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'))
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=8
  return map
}

function boundary() {
  const path=[]
  for(let i=-8;i<=8;i++) {
    const t=i*PI/32
    path.push([100*sin(t),-100*cos(t)])
  }
  path.push([POLE,-49],[12,9.71],[6,14],[-6,14],[-12,9.71],[-POLE,-49])
  return path
}

function ground(group,outline) {
  const size=2048
  const map=texture(size,size,ctx=>{
    ctx.scale(size/160,size/160)
    ctx.translate(80,110)
    ctx.beginPath()
    for(const [x,z] of outline) ctx.lineTo(x,z)
    ctx.closePath()
    ctx.lineJoin='round'
    const grass=ctx.createLinearGradient(0,-100,0,10)
    grass.addColorStop(0,'#349b59')
    grass.addColorStop(.55,'#40b762')
    grass.addColorStop(1,'#46b864')
    ctx.fillStyle=grass
    ctx.fill()
    ctx.save()
    ctx.clip()
    for (const flip of [-1,1]) {
      ctx.save()
      ctx.translate(0,-19.4)
      ctx.rotate(PI/4*flip)
      for(let i=-12;i<12;i++) {
        ctx.fillStyle=i%2 ? 'rgba(1,84,53,.09)' : 'rgba(213,255,152,.083)'
        ctx.fillRect(i*9.14-4.57,-130,9.14,260)
      }
      ctx.restore()
    }
    ctx.restore()
    // Warning track, with a narrow dark edge beneath the padded wall.
    ctx.strokeStyle='#b8683c'
    ctx.lineWidth=7.6
    ctx.stroke()
    ctx.strokeStyle='#8e4935'
    ctx.lineWidth=.9
    ctx.stroke()

    function circle(x,z,r,fill) {
      ctx.fillStyle=fill
      ctx.beginPath()
      ctx.arc(x,z,r,0,2*PI)
      ctx.fill()
    }
    const dirt=ctx.createLinearGradient(0,0,0,-47)
    dirt.addColorStop(0,'#e18c54')
    dirt.addColorStop(.55,'#d37547')
    dirt.addColorStop(1,'#d97e4b')
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(-19.4,-19.4)
    ctx.moveTo(0,0)
    ctx.lineTo(19.4,-19.4)
    ctx.lineWidth=3.05
    ctx.strokeStyle=dirt
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-19.4,-19.4)
    ctx.arc(0,-18.44,28.8,-PI+.247,-.247)
    ctx.lineTo(19.4,-19.4)
    ctx.lineTo(0,-38.8)
    ctx.closePath()
    ctx.fillStyle=dirt
    ctx.fill()
    ctx.save()
    ctx.translate(0,-19.4)
    ctx.rotate(PI/4)
    ctx.strokeStyle=dirt
    ctx.lineWidth=3
    ctx.strokeRect(-13.72,-13.72,27.44,27.44)
    ctx.restore()
    for(const x of [-19.4,19.4]) circle(x,-19.4,4.1,dirt)
    circle(0,-38.8,3.15,dirt)
    circle(0,-18.44,2.83,dirt)
    circle(0,0,4.15,dirt)
    for(const side of [-1,1]) {
      circle(side*8.5,3,1.56,dirt)
      ctx.save()
      ctx.translate(side*22,-8)
      ctx.rotate(-side*PI/4)
      ctx.font='italic 1000 2.05px Arial, sans-serif'
      ctx.textAlign='center'
      ctx.fillStyle='rgba(255,255,240,.83)'
      ctx.fillText('SUNPORT',0,0)
      ctx.fillRect(-4.8,.28,9.6,.12)
      ctx.restore()
    }
    // Subtle granular variation. Keep the chalk separate for sharp oblique angles.
    const pixels=ctx.getImageData(0,0,size,size)
    let seed=731
    for(let i=0;i<pixels.data.length;i+=4) {
      if(!pixels.data[i+3]) continue
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const noise=((seed>>>24)-127)*.056
      for(let j=0;j<3;j++) pixels.data[i+j]+=noise
    }
    ctx.putImageData(pixels,0,0)
  })
  const turf=new THREE.Mesh(new THREE.PlaneGeometry(160,160),new THREE.MeshLambertMaterial({map,alphaTest:.4}))
  turf.rotation.x=-PI/2
  turf.position.z=-30
  turf.name='Diamond'
  turf.receiveShadow=true
  group.add(turf)

  const m=new Scenery()
  m.post(0,.004,-18.44,2.75,.164,0xd67b48,1.14,32)
  m.box(0,.184,-18.44,.62,.033,.16,0xfffaf0)
  const white=0xfffdf2
  for(const side of [-1,1]) {
    m.frame(0,0,-side*PI/4)
    m.box(50*side,.009,0,100,.012,.12,white)
    m.box(side*33,.009,3,6,.012,.11,white)
    for (const end of [30,36]) m.box(side*end,.009,3.53,.11,.012,1.15,white)
    m.frame()
    const x=side*.86
    for(const s of [-1,1]) {
      m.box(x+.61*s,.01,0,.076,.014,1.9,white)
      m.box(x,.01,s*.915,1.22,.014,.076,white)
    }
    for(let i=0;i<36;i++) {
      const t=i*PI/18
      m.frame(side*8.5+1.27*sin(t),3-1.27*cos(t),t)
      m.box(0,.01,0,.233,.012,.09,white)
    }
  }
  m.frame()
  m.face(white,[-.235,.025,-.21],[-.235,.025,.045],[.235,.025,.045],[.235,.025,-.21])
  m.face(white,[-.235,.025,.045],[0,.025,.28],[.235,.025,.045])
  for(const [x,z] of [[19.4,-19.4],[-19.4,-19.4],[0,-38.8]]) {
    m.frame(x,z,PI/4)
    m.box(0,.046,0,.54,.092,.54,white)
    m.box(0,.092,0,.492,.03,.492,white)
  }
  m.finish(group,'Chalk and bases',true)
}

function sign(group,map,w,h,x,y,z,angle=0) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}))
  mesh.position.set(x,y,z)
  mesh.rotation.y=-angle
  mesh.name='Ballpark sign'
  group.add(mesh)
  return mesh
}

function fan(m,x,y,z,shirt,rand) {
  const skin=[0xe89663,0xf4ae7f,0xc3744b,0xffc790][Math.floor(rand()*4)]
  const cap=rand()<.55 ? 0x262a40 : [BLUE,ORANGE,GOLD,CREAM][Math.floor(rand()*4)]
  const h=.39+rand()*.17
  const a=[x-.23,y,z+.13], b=[x+.23,y,z+.13], c=[x+.19,y+h,z+.08], d=[x-.19,y+h,z+.08]
  const e=[x,y+h,z-.16]
  m.face(shirt,a,b,c,d)
  m.face(shirt,b,e,c)
  m.face(shirt,d,e,a)
  m.face(shirt,d,c,e)
  const p=[x-.133,y+h,z+.09], q=[x+.133,y+h,z+.09]
  const r=[x+.14,y+h+.225,z+.09], s=[x-.14,y+h+.225,z+.09], t=[x,y+h+.225,z-.15]
  m.face(skin,p,q,r,s)
  m.face(skin,q,t,r)
  m.face(skin,s,t,p)
  m.face(cap,s,r,t)
  m.face(cap,s,[x,y+h+.31,z+.04],r)
  if(rand()<.09) {
    m.face(skin,c,[x+.36,y+h+.36,z+.1],[x+.46,y+h+.35,z+.1],[x+.23,y+h-.08,z+.1])
  }
}

function pennant(m,x,y,z,color) {
  m.box(x,y+2,z,.075,4,.075,0xf3eee8)
  const a=[x,y+4,z], b=[x,y+2.78,z], c=[x+1.25,y+2.7,z+.24], d=[x+1.25,y+3.92,z+.24]
  m.face(color,a,b,c,d)
  m.face(color,d,c,[x+2.96,y+3.4,z-.13])
  m.face(CREAM,a,b,[x+.35,y+2.76,z+.077],[x+.35,y+3.99,z+.077])
}

function stands(group,outline,rand) {
  const boards=[
    ['HARBOR','#1059ab','#eaf4ff'],['SUNPORT','#fff3cc','#113550'],['SOLAR','#e95428','#fff3ca'],
    ['PACIFIC','#077d83','#fdffff'],['100 M','#124059','#ffdd79']
  ].map(([title,bg,fg])=>texture(512,128,c=>{
    c.fillStyle=bg
    c.fillRect(0,0,512,128)
    c.font='italic 1000 83px Arial, sans-serif'
    c.textAlign='center'
    c.fillStyle=fg
    c.fillText(title,256,95,448)
  }))
  const m=new Scenery(), crowd=new Scenery()
  const n=outline.length
  const angles=outline.map(([x,z],i)=>{
    const [x2,z2]=outline[(i+1)%n]
    return Math.atan2(z2-z,x2-x)
  })
  for(let i=0;i<n;i++) {
    const [x0,z0]=outline[i], [x1,z1]=outline[(i+1)%n]
    const x=(x0+x1)/2, z=(z0+z1)/2, len=hypot(x1-x0,z1-z0)
    const angle=angles[i], arc=i<16, back=i>=18 && i<=20
    m.frame(x,z,angle)
    crowd.frame(x,z,angle)
    // Intersect adjacent seating banks on the angle bisectors.
    const L=Math.tan((angle-angles[(i+n-1)%n])*.5)
    const R=Math.tan((angles[(i+1)%n]-angle)*.5)
    const left=d=>-len/2-L*d, right=d=>len/2+R*d
    const wall=arc ? 3.45 : 2.35
    const rows=arc ? 7 : back ? 10 : 14
    const bays=Math.round(len/10)
    const tier=(depth,y1,y2,shade)=>{
      const a=left(depth), b=right(depth)
      m.face(shade,[a,y1,-depth],[b,y1,-depth],[b,y2,-depth],[a,y2,-depth])
    }
    const step=(depth,back,y,shade)=>{
      m.face(shade,[left(depth),y,-depth],[right(depth),y,-depth],[right(back),y,-back],[left(back),y,-back])
    }
    tier(0,-.15,wall,0x104960)
    tier(-.04,0,.24,0x103346)
    for(let j=0;j<len/2.6;j++) m.box(-len/2+j*2.6,wall/2,.022,.038,wall,.05,0x0b3549)
    m.box(0,wall,-.11,len+.24,.17,.35,arc?GOLD:0xcce6e2)
    step(0,1,wall-.2,0x28495d)
    for(let k=0;k<bays;k++) {
      const bx=(k+.5)*len/bays-len/2
      if((arc || back || k%2===0) && (i!==7 && i!==8)) {
        const map=boards[(i===0||i===15)?4:(i+k)%4]
        const w=Math.min(len/bays*.81,wall*2.85)
        sign(group,map,w,w/4,x+bx*cos(angle)-.06*sin(angle),wall*.54,z+bx*sin(angle)+.06*cos(angle),angle)
      }
    }
    const shade = x>0 ? 0x1d85b6 : 0x257c9e
    const crowdColors=[0x1c97c3,0xaed8dc,0xffe170,0x3b4a70,0xf16546,0xfff9e0,0xfff9e0,0x9fe3d7]
    const rise=.43, run=.88
    for(let j=0;j<rows;j++) {
      const d=1+j*run, y=wall+.24+rise*j
      const a=left(d), b=right(d), width=(b-a)/bays
      tier(d,y-rise-.02,y,shade)
      step(d,d+run,y,0x144561)
      for(let k=0;k<bays;k++) {
        const l=a+k*width
        m.box(l+.53,y-.19,-d-.32,1.02,.43,.8,0xc4c8bc)
        const seats=Math.floor((width-1.18)/.74)
        for(let s=0;s<seats;s++) {
          const px=l+1.12+(s+.5)*(width-1.2)/seats
          const brand=x>0?ORANGE:BLUE
          if(rand()<.68) {
            const shirt=rand()<.3?brand:crowdColors[Math.floor(rand()*crowdColors.length)]
            fan(crowd,px,y,-d-.35,shirt,rand)
          } else {
            crowd.face(shade,[px-.27,y,-d-.6],[px+.27,y,-d-.6],[px+.27,y+.44,-d-.66],[px-.27,y+.44,-d-.66])
          }
        }
      }
    }
    const d=1+run*rows, height=wall+rise*rows
    tier(d,-1.4,height+.55,0x27435a)
    const mid=(left(d)+right(d))/2
    const w=right(d)-left(d)
    m.box(mid,height+.55,-d,w+.08,.14,.45,CREAM)
    if(!arc) {
      m.box(mid,height-.14,-d-.05,w,.52,.28,0x278c9e)
      m.box(mid,height-1.23,-d-.05,w,.14,.28,CREAM)
      for(let k=0;k<bays;k++) {
        const bx=left(d)+(k+.5)*w/bays
        m.box(bx,height*.5-.61,-d-.36,.52,height,.68,0xe3daba)
      }
    }
    if(!arc && !back) {
      // Shaded upper promenade along the baselines.
      for(let k=0;k<bays;k++) {
        const bx=left(d)+(k+.5)*w/bays
        m.box(bx,height+1.56,-d,.23,3.1,.23,0xe9dfbf)
        m.box(bx,height+3,-d+2.1,w/bays-.15,.27,5.4,k%2?0x78cacf:0xb0e1db)
        m.box(bx,height+2.8,-d+4.79,w/bays-.15,.45,.16,CREAM)
      }
    }
    if(arc && i%2===0 && Math.abs(x)>16) pennant(m,mid,height+.62,-d,i%4?ORANGE:BLUE)
  }
  m.frame()
  sign(group,boards[4],8,2,0,1.72,-99.65)
  for(const side of [-1,1]) {
    m.post(POLE*side,0,-POLE,.18,20,GOLD)
    m.frame(POLE*side,-POLE,side*PI/4)
    m.box(-side*.91,11.6,0,.09,16.5,.08,GOLD)
    for(let y=4;y<=19.9;y+=.68) m.box(-side*.46,y,0,.9,.06,.06,GOLD)
    m.frame()
  }
  m.finish(group,'Grandstands',true)
  crowd.finish(group,'Crowd')
}

function floodlights(m,lamps,x,z) {
  const angle=Math.atan2(x,-28-z)
  for(const part of [m,lamps]) part.frame(x,z,angle)
  m.post(0,-1,0,.75,24,0x688393,.43)
  m.box(0,23,0,9.6,.22,2,0x445968)
  m.box(0,25.12,0,9.4,4.48,.53,0x384e63)
  m.box(0,27.4,0,9.56,.15,.78,CREAM)
  for(const dx of [-4,-2,0,2,4]) m.box(dx,25.12,-.32,.12,4.48,.14,0x6b8b9a)
  for(let row=0;row<4;row++) for(let col=0;col<9;col++){
    const px=(col-4)*1.02, py=23.64+row
    lamps.face(0xfff9db,[px-.41,py-.4,.29],[px+.41,py-.4,.29],[px+.41,py+.4,.29],[px-.41,py+.4,.29])
  }
  for(const side of [-1,1]) {
    m.face(0x657988,[0,18,0],[side*4.5,23,0],[side*4.09,23,0],[0,18.69,0])
  }
}

function videoboard(group,m) {
  m.frame(0,-109)
  for (const x of [-10,10]) m.box(x,4,0,1.05,11,1.3,NAVY)
  m.box(0,13.58,0,28,11.73,1.08,NAVY)
  m.box(0,19.49,0,28.2,.26,1.45,GOLD)
  m.box(0,7.74,0,28.4,.36,1.45,0x15898d)
  for(const x of [-12,0,12]) pennant(m,x,19.6,0,x===0?GOLD:x>0?ORANGE:BLUE)
  const map=texture(1024,416,()=>{})
  const ctx=map.image.getContext('2d')
  sign(group,map,27,10.98,0,13.55,-108.43)
  let last
  group.userData.setScore=(home=0,away=0,inning=1)=>{
    const key=[home,away,inning].join('/')
    if(key===last) return
    last=key
    ctx.fillStyle='#102e45'
    ctx.fillRect(0,0,1024,416)
    ctx.fillStyle='#116ba8'
    ctx.fillRect(0,0,405,416)
    ctx.fillStyle='#da5030'
    ctx.fillRect(619,0,405,416)
    ctx.fillStyle='#ffcb42'
    ctx.beginPath()
    ctx.arc(512,133,74,PI,2*PI)
    ctx.fill()
    for(let y=142;y<181;y+=14) ctx.fillRect(438,y,148,8)
    ctx.textAlign='center'
    ctx.fillStyle='#fff4d4'
    ctx.font='bold 55px Arial, sans-serif'
    ctx.fillText('INN',512,257)
    ctx.font='900 106px Arial, sans-serif'
    ctx.fillText(inning,512,366,184)
    ctx.font='italic 900 79px Arial, sans-serif'
    ctx.fillText('HARBOR',203,109,360)
    ctx.fillText('SOLAR',821,109,360)
    ctx.font='900 242px Arial, sans-serif'
    ctx.fillText(home,202,349,344)
    ctx.fillText(away,822,349,344)
    ctx.fillStyle='rgba(3,28,58,.12)'
    for(let i=0;i<416;i+=5) ctx.fillRect(0,i,1024,1)
    map.needsUpdate=true
  }
  group.userData.setScore()
}

function palm(m,x,z,h,rand) {
  m.frame(x,z,rand()*PI)
  m.post(0,-1,0,.28,h+1,0x945e3c,.15,6)
  for(let i=0;i<9;i++) {
    const t=2*i*PI/9
    const len=h*(.33+.16*rand())
    const rise=rand()*1.9
    const leaf=(r,y,w)=>[len*r*cos(t)-w*sin(t),h+y,len*r*sin(t)+w*cos(t)]
    const root=[0,h,0]
    const tip=leaf(1,rise-1.74,0)
    const mid=leaf(.5,rise,0)
    for(const side of [-1,1]) {
      const edge=leaf(.5,rise-.37,side*len*.15)
      const color=side>0 ? 0x46a85d : 0x217959
      m.face(color,root,mid,edge)
      m.face(color,edge,mid,tip)
    }
  }
}

function island(m,x,z,r,h,color) {
  m.frame(x,z)
  // Broad, broken slopes and a narrower, off-centre summit.
  for(let i=0;i<12;i++) {
    const point=(j,scale,y)=>[cos(j*PI/6)*r*scale,y,sin(j*PI/6)*r*.72*scale]
    const shoulder=j=>point(j,.55+.09*sin(j*PI/2),h*(.45+.17*cos(j*2*PI/3)))
    m.face(color,point(i,1,-2),point(i+1,1,-2),shoulder(i+1),shoulder(i))
    m.face(color,shoulder(i),shoulder(i+1),[r*.12,h,0])
  }
}

function lighthouse(m,x,z) {
  m.frame(x,z)
  m.post(0,-2,0,11,3,0xc5a87e,9)
  m.post(0,1,0,3,8,0xfff8df,2.42,12)
  m.post(0,9,0,2.42,5,0xef5431,2.06,12)
  m.post(0,14,0,2.06,3,0xfff8df,1.84,12)
  m.post(0,17,0,2.84,.55,NAVY)
  m.post(0,17.55,0,1.46,2.7,0xffd363)
  m.post(0,20.25,0,2.13,2.32,0xf05236,0)
  for(let i=0;i<8;i++) {
    m.box(1.4*sin(i*PI/4),19,1.4*cos(i*PI/4),.21,3,.21,NAVY)
    m.box(2.65*sin(i*PI/4),18,2.65*cos(i*PI/4),.1,1.2,.1,NAVY)
  }
  for(let y=5;y<16;y+=5) m.box(0,y,3.1-y*.072,.68,1.25,.16,NAVY)
  m.box(0,23,0,.12,2.5,.12,NAVY)
  m.box(5,2.7,1,5,3.4,4.4,CREAM)
  m.box(5,4.5,1,5.4,.5,4.9,ORANGE)
}

function sailboat(m,x,z,s) {
  m.frame(x,z,.15)
  const y=-1.1
  m.box(0,y+.21*s,0,6*s,.7*s,1.7*s,0x284b6e)
  m.box(0,y+.6*s,0,6.2*s,.3*s,1.9*s,0xfaf6ed)
  m.box(0,y+4*s,0,.09*s,8*s,.1*s,0xfaf6ed)
  m.face(0xfff9eb,[.18*s,y+8*s,0],[.18*s,y+s,0],[3.61*s,y+1.5*s,0])
  m.face(0xfdd75a,[-.32*s,y+6*s,0],[-.32*s,y+s,0],[-2.9*s,y+s,0])
}

function harbor(group,rand) {
  const land=new Scenery(), sea=new Scenery()
  const water=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),new THREE.MeshBasicMaterial({color:0x26bac9}))
  water.rotation.x=-PI/2
  water.position.y=-1.2
  water.name='Pacific Ocean'
  group.add(water)
  for(let i=0;i<1100;i++) {
    const x=(rand()-.5)*550,z=30-rand()*360
    const w=rand()*6+.8,d=.14+rand()*.69
    sea.face(rand()<.32?0xa7efe5:0x56d5d6,[x,-1.16,z],[x+w,-1.16,z],[x+w+1,-1.16,z+d],[x+1,-1.16,z+d])
  }
  sea.finish(group,'Sea glints',false,true)
  // A narrow strip of beach and a breakwater beneath the stands.
  land.post(0,-1.35,-37,104,1.02,0xf8d489,99,42)
  land.post(0,-.35,-37,92,.25,0x69a765,91,42)
  for(let i=0;i<20;i++) {
    const x=(i-9.5)*31
    island(land,x,-330-rand()*26,38+rand()*55,12+rand()*38,0x43858e)
  }
  for(const side of [-1,1]) {
    for(let i=0;i<9;i++) {
      const x=side*(92+rand()*155)
      island(land,x,-242+rand()*110,42+rand()*40,12+rand()*22,0x38897c)
    }
    for(let i=0;i<5;i++) {
      island(land,side*(170+rand()*50),i*59-118,65,15+rand()*25,0x2a967e)
    }
  }
  // Port skyline with a two-legged tower and container cranes.
  land.frame(-117,-170)
  land.box(0,0,0,116,3,31,0x477984)
  for(let i=0;i<25;i++) {
    const x=i*4.3-54, z=rand()*20-10, h=5+rand()*15, w=5+rand()*4
    const color=[0xb1d2d3,0x80afbc,0x8bb3ba,0xf5dfb6][i%4]
    land.box(x,h/2,z,w,h,w,color)
    for(let y=3;y<h-1;y+=1.8) land.box(x,y,z+w/2,w*.79,.61,.12,0x52829c)
  }
  for(const side of [-1,1]) {
    land.box(-10+side*5,14,4,7,29,11,0x236a7c)
    land.box(-10+side*5,27,4,7.5,.56,11.45,0x81bbc0)
  }
  land.box(-10,34,4,9,23,11,0x247588)
  land.box(-10,46,4,6,2.8,8,0x236073)
  land.box(-10,50,4,.42,8,.42,CREAM)
  for(let y=8;y<45;y+=2.1) {
    land.box(-10,y,9.55,y<23?16:8,.23,.15,0x6aaab9)
  }
  for(let k=0;k<2;k++) {
    const x=34+k*19
    const h=27-k*6
    land.box(x,h/2,11,1.55,h,1.7,0xdb4f2a)
    land.box(x+6,h-8,11,29,1.21,1.8,0xeb6846)
    land.box(x-5,h-6.5,11,5,2.28,2,CREAM)
    land.face(0x9c4a37,[x,h,11],[x+19,h-8,11],[x+18,h-8,11],[x,h-.47,11])
    land.box(x+15,h-11,11,.18,6,.18,NAVY)
    land.box(x+15,h-15,11,3.98,2.35,2.23,0xcf5946)
  }
  lighthouse(land,53,-153)
  for(const boat of [[-23,-167,1.6],[25,-188,1.25],[78,-137,.91],[-39,-254,2.1],[95,-61,1.4]]) sailboat(land,...boat)
  for(const side of [-1,1]) {
    for(let i=0;i<12;i++) {
      const t=side*(.24+i*.051+rand()*.032)
      const radius=109+rand()*5
      palm(land,sin(t)*radius,-cos(t)*radius,9+rand()*7,rand)
    }
    for(let i=0;i<8;i++) palm(land,side*(84+rand()*4),-56+i*8,10+rand()*9,rand)
  }
  land.finish(group,'Sunport harbor')
}

export function buildStadium(scene) {
  let seed=15939
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const park=new THREE.Group()
  park.name='Sunport Park'
  const outline=boundary()
  ground(park,outline)
  stands(park,outline,rand)
  const m=new Scenery(), lamps=new Scenery()
  videoboard(park,m)
  for(const side of [-1,1]) {
    floodlights(m,lamps,side*49,-101)
    floodlights(m,lamps,side*74,-38)
    floodlights(m,lamps,side*43,23)
  }
  lamps.finish(park,'Floodlight panels',false,true)
  m.finish(park,'Scoreboard and floodlights',true)
  harbor(park,rand)
  scene.add(park)
  return park
}
