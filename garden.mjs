// Eight botanical studies. The two rows of the atlas hold clipped foliage,
// flowering perennials and low ground cover, painted once per session.
let atlas
export function herbarium(T) {
  if (!atlas) {
    atlas = new T.CanvasTexture(botanyAtlas())
    atlas.anisotropy = 4
  }
  return atlas
}

export function botanyAtlas() {
  const sheet = document.createElement('canvas')
  sheet.width = 2048
  sheet.height = 1024
  const ctx = sheet.getContext('2d', { willReadFrequently: true })
  let seed = 1576
  const r = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function stroke(x,y,u,v,color,w) {
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(u,v)
    ctx.strokeStyle=color
    ctx.lineWidth=w
    ctx.stroke()
  }
  function blade(x,y,a,len,w,c){
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(a)
    const bend=(r()-.5)*len*.42
    for(const s of [1,-1]){
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.bezierCurveTo(s*w,-len*.26,bend+s*w,-len*.7,bend,-len)
      ctx.quadraticCurveTo(bend*.45,-len*.62,0,0)
      ctx.fillStyle=c
      ctx.fill()
      if(s<0){ctx.fillStyle='rgba(14,40,20,.22)';ctx.fill()}
    }
    stroke(0,0,bend*.73,-len*.77,'rgba(232,232,147,.38)',w*.11)
    ctx.restore()
  }
  function bloom(x,y,size,hue){
    const a=r()*6
    for(let i=0;i<11;i++)
      blade(x,y,a+i*.571,size*(.77+.23*r()),size*.36,
        'hsl('+hue+', '+(hue===55?32:78)+'%, '+((hue===55?84:52)+r()*15)+'%)')
    for(let i=0;i<14;i++){
      ctx.fillStyle=i%3?'#e7ac2b':'#9f5d19'
      ctx.beginPath()
      ctx.arc(x+size*(r()-.5)*.46,y+size*(r()-.5)*.46,size*.105,0,6.29)
      ctx.fill()
    }
  }
  for(let k=0;k<8;k++){
    ctx.save()
    ctx.translate(k%4*512,Math.floor(k/4)*512)
    ctx.beginPath()
    ctx.rect(5,5,502,502)
    ctx.clip()
    const shrub=k<2
    for(let j=0;j<(shrub?76:k===7?105:11);j++){
      const x=65+r()*382,y=shrub?44+r()*148:60+r()*205
      const base=256+(x-256)*(shrub?.94:.49)
      const green=(v)=>'hsl('+([91,74,93,108,82,90,114,80][k]+r()*17-9)+','+
        (k===6?22:36+r()*24)+'%,'+(11+v*17+15*r()+(k===1?10:0))+'%)'
      if(k===7){blade(base,510,(x-base)*.005,170+r()*325,5+10*r(),green(r()));continue}
      stroke(base,512,x,y,green(.36),shrub?4:3)
      for(let m=0;m<14;m++){
        const f=(m+r())/15*(shrub?1:k===2?.62:.86)
        const u=base+(x-base)*f,v=512+(y-512)*f
        for(const s of [-1,1]){
          const length=shrub?21+24*r():(56+58*r())*(1-.39*f)
          blade(u,v,s*(.26+r()*1.28),length,length*(k===6?.12:.32),green(f))
        }
      }
      if(k===2) for(let m=0;m<17;m++){
        const f=m*.017
        bloom(x+(base-x)*f+(r()-.5)*(12+m),y+(512-y)*f,7+m*.54,261+r()*21)
      }
      if(k===3) for(let m=0;m<12;m++){
        const u=x+(r()-.5)*76,v=y-22-r()*17
        stroke(x,y,u,v,green(.9),1.5)
        bloom(u,v,7+r()*6,55)
      }
      if(k===4||k===5)bloom(x,y,20+23*r(),k===4?24+r()*20:342+r()*16)
    }
    ctx.restore()
  }
  return sheet
}

// Bend each spray out from its root; cross several at different angles.
export function nursery(T,shape,r) {
  const cards=Array.from({length:8},(_,k)=>{
    const card=new T.PlaneGeometry(1,1,1,3)
    const {uv,position:p}=card.attributes
    for(let i=0;i<p.count;i++){
      const t=uv.getY(i)
      p.setXYZ(i,p.getX(i)*(.76+.24*t),t,t*t*.19)
      uv.setXY(i,(k%4+uv.getX(i))/4,(1-Math.floor(k/4)+t)/2)
    }
    return card
  })
  return (k,x,y,z,w,h,a=r()*6.28)=>shape('botany',cards[k],x,y,z,w,h,w,a)
}
