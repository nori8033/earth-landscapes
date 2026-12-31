// Park coordinates in metres from the centre of the sculpture. The east promenade
// is on the garage deck. The rink and Michigan Avenue are about five metres lower.
export default function millennium({ T, box, ring, shape, tree, random, beacon }) {
  const eye = 22.4
  const stone = 'cec3b3', edge = 'e3dacc', dark = '323335', steel = '787878'
  const cream = 'ddd6c7', bronze = '635445', sand = 'b59b7f', slate = '3e515e'
  const block = (key,x,y,z,w,h,d,t=0) => box(key,x-eye,y,z,w,h,d,t)
  const post = (key,x,y,z,r,h,r2=r,n=10) => ring(key,x-eye,y,z,r,h,r2,n)
  const draw = (key,geo,x,y,z,t=0) => shape(key,geo,x-eye,y,z,1,1,1,t)
  const light = (x,y,z,type) => beacon(x-eye,y,z,type)
  const plant = (x,z,h,level=0) => tree(x-eye,z,h,Math.hypot(x-eye,z)<22,false,false,level)
  const signs = [-1,1]
  const sphere = new T.SphereGeometry(1,10,7)
  function globe(key,x,y,z,w,h,d=w) {
    shape(key,sphere,x-eye,y,z,w,h,d)
  }
  function beam(key,a,b,r,n=6) {
    const p = new T.Vector3(...a), q = new T.Vector3(...b)
    const mid = p.clone().lerp(q,.5)
    const tube = new T.CylinderGeometry(r,r,p.distanceTo(q),n)
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize()))
    draw(key,tube,mid.x,mid.y,mid.z)
  }
  function lamp(x,z,y=0,short=false) {
    const top = short ? 4.3 : 7.15
    block(edge,x,y+.075,z,.79,.15,.79)
    post(dark,x,y+.15,z,.37,.33,.36,8)
    post('968a7c',x,y+.48,z,.325,.31,.3,8)
    post(stone,x,y+.79,z,.32,.14,.23,8)
    post('968a7c',x,y+.91,z,.24,.52,.135,8)
    post('555047',x,y+1.43,z,.135,top-1.43,.08)
    for (const dy of [1.44,1.56,top-.61,top-.46,top-.32,top])
      post(dark,x,y+dy,z,.168,.066,.158)
    post('555047',x,y+top,z,.16,.27,.235)
    globe('lamp',x,y+top+.57,z,.25,.38)
    post(dark,x,y+top+.91,z,.15,.085,.04)
    post(dark,x,y+top+.99,z,.049,.085,.012)
    if (short) return
    for (const s of signs) {
      const X = x + .45*s
      beam(dark,[x,y+top-.47,z],[X,y+top+.36,z],.05)
      post(dark,X,y+top+.35,z,.13,.12,.195)
      globe('lamp',X,y+top+.74,z,.202,.31)
      post(dark,X,y+top+1,z,.12,.085,.024)
    }
  }
  function rail(x,z,d,y) {
    const count = Math.round(d/2.4)
    for(let i=0;i<=count;i++){
      const Z=z-d/2+i*d/count
      block(cream,x,y+.56,Z,.54,1.12,.29)
      block(edge,x,y+1.13,Z,.61,.105,.34)
      if (i===count) continue
      for(let j=1;j<12;j++) block(stone,x,y+.56,Z+j*d/count/12,.16,.81,.095)
    }
    block(edge,x,y+1,z,.47,.18,d)
    block(stone,x,y+.11,z,.44,.22,d)
  }

  block('grass',0,-5.65,0,1540,1,2500)
  block('paving',86,-.28,0,207,.56,395)
  block('paving',-36,-5,0,37,.1,67)
  block('paving',-85,-5.1,0,64,.15,600)
  // Six shallow steps, with contrasting nosings and an outer band of darker stone.
  for (let i=0;i<6;i++){
    const w=33.6-.7*i, d=63.6-.7*i, y=(i+1)*.135
    block(i===5?'paving':stone,3.8,y-.071,0,w,.142,d)
    for(const s of signs){
      block(edge,3.8+s*(w/2-.038),y-.026,0,.078,.057,d)
      block(edge,3.8,y-.026,s*(d/2-.038),w,.057,.078)
    }
  }
  for(const s of signs) {
    block('968a7c',3.8+s*14.62,.812,0,.17,.009,59.5)
    block('968a7c',3.8,.812,s*29.62,29.4,.009,.17)
    for (const z of [5.15,17.8,27.8]) lamp(20.98,z*s)
    for (const z of [17,27]) lamp(-15,z*s)
  }
  // Dark silicone bed beneath each of the two load-bearing pads.
  for(const s of signs) {
    globe('282728',0,.809,s*7.3,1.16,.032,.81)
    lamp(-15,s*5.6)
  }
  rail(-17.18,0,54,0)
  for(const s of signs) block(stone,-17.15,.54,30.7*s,.6,1.08,7.5)

  // Long communal tables, slab end supports and inset metal seats.
  for(let j=-5;j<=5;j++){
    const z=j*2.72
    block(stone,28,.765,z,.9,.09,2.66)
    block('968a7c',28,.704,z,.81,.047,2.57)
    for(const s of signs){
      block('968a7c',28,.041,z+s*.99,2.02,.082,.155)
      block(stone,28,.38,z+s*.99,.43,.65,.15)
      for (const q of signs) block(steel,28+s*.84,.234,z+q*.99,.095,.389,.118)
      block('968a7c',28+s*.84,.417,z,.361,.058,2.53)
      for(let k=-2;k<=2;k++) block(cream,28+s*.84+.077*k,.46,z,.071,.04,2.57)
    }
  }
  // Double rows of shade trees flank the Chase Promenade.
  for(const s of signs) {
    for(const x of [40,53,66]) lamp(x,5.25*s,0,true)
    block(stone,53,.195,19.7*s,33,.39,29.5)
    block('grass',53,.4,19.7*s,32.4,.069,28.9)
    for(let j=0;j<5;j++) for(let i=0;i<5;i++)
      plant(39.3+6.8*i,(7.5+5.95*j)*s,11.5+random()*3.5,.437)
    block(stone,2,.23,36.9*s,37,.46,6.1)
    block('grass',2,.46,36.9*s,36.4,.085,5.5)
    for(let i=0;i<6;i++) plant(-13+6*i,36.5*s,11.4+random()*3.5,.5)
    for(const x of [3,12,40,62]){
      for(const z of [44,51,75,88,102,116,132,148,164,180])
        plant(x+random()*1.4,z*s,12+random()*4.5)
    }
    for(const x of [-13,23,37,70]) lamp(x,41*s,0,true)
    for(const x of [4,52]) {
      block(stone,x,.25,62*s,25,.5,7.5)
      block('grass',x,.52,62*s,24.55,.09,7)
      for(let i=-5;i<=5;i++) plant(x+i*2.17,62*s,3.1+random(),.54)
    }
    for(let i=0;i<16;i++) {
      plant(-63+random()*3,(3.6+i*6.9)*s,13+random()*4,-5)
      plant(-43+random()*4,(36+i*6.2)*s,14+random()*4,-5)
    }
  }

  // Low planting breaks up the trunk line along the lower level and encloses
  // the side paths. The west parapet stays visible through the arch.
  for (const s of signs) {
    for(let j=0;j<8;j++) plant(-57,(3+j*7.8)*s,7.8+random()*1.31,-5)
    block(cream,53,.45,5.11*s,33.14,.105,.44)
    block(cream,36.67,.45,19.7*s,.46,.105,29.56)
    for(let j=0;j<6;j++) {
      block(stone,39.4+5.4*j,.225,5.26*s,5.34,.45,.51)
      block(stone,36.65,.226,(7.41+4.88*j)*s,.43,.45,4.81)
    }
    for(const z of [74,110,148]) {
      lamp(17.9,z*s,0,true)
      lamp(36,z*s,0,true)
    }
  }
  // Lateral planting beds close the east edge of the Great Lawn.
  for(let i=0;i<31;i++) {
    plant(183+random()*8,-72+i*7,11+random()*6)
    if(i%3===0) plant(186+random()*2,-76+i*7,8+random()*2)
  }
  for(const sign of signs) {
    for(let i=0;i<23;i++) {
      plant(-9+i*8,(145+random()*13)*sign,12+random()*5)
      if(i%4===0) plant(10+i*7,(178+random()*10)*sign,10+random()*6)
    }
  }
  // Masonry piers and sill courses sit in front of the modular glazing. The
  // Michigan Avenue blocks face east with their long axis running north-south.
  function tower(x,z,w,d,base,top,skin,trim,cols=0,rows=0) {
    const h = top-base, y=(top+base)/2
    block(skin,x,y,z,w,h,d)
    block(trim,x,top,z,w+.44,.46,d+.44)
    if(cols) {
      for(let j=0;j<=cols;j++) for(const s of signs)
        block(trim,x+s*w/2,y,z+d*(j/cols-.5),.52,h,.42)
      const n=Math.round(w*cols/d)
      for(let j=1;j<n;j++) for(const s of signs)
        block(trim,x+w*(j/n-.5),y,z+s*d/2,.4,h,.46)
    }
    for(let j=1;j<rows;j++) block(trim,x,base+h*j/rows,z,w+.32,.22,d+.32)
  }
  function spire(x,z,y,h){
    post(steel,x,y,z,.42,h,.16)
    light(x,y+h,z,'medium')
  }
  // Signals use the observer frame even when the building is opened separately.
  for(const s of signs) {
    light(-164,181,-132+s*27)
    for(const q of signs) light(161+s*31,341,-287+q*31,'medium')
  }
  for(const [x,y,z] of [[-171,257,141],[-192,257,158],[27,277,-243],[56,303,-302],[235,236,-245],[288,236,-245]])
    light(x,y,z,'medium')
  tower(-113,510,47,42,-5,107,'cbcWindow',cream,10,6)
  tower(-111,511,23,23,107,129,'clubWindow',cream,5)
  post('527971',-111,129,511,16,17,1,4)
  for(const [x,z,w,d,h,skin] of [
    [-80,-249,42,53,133,'bronzeWindow'],[-185,-240,48,63,121,'cbcWindow'],
    [-303,-299,52,52,171,'silverWindow'],[-170,-353,53,47,149,'clubWindow'],
    [-122,-448,47,49,145,'cbcWindow'],[-277,-410,65,57,198,'silverWindow'],
    [-255,-215,39,55,111,'hotelWindow'],[-254,-107,54,64,136,'silverWindow'],
    [-251,-33,45,48,126,'clubWindow'],[-272,52,64,38,104,'bronzeWindow'],
    [-309,93,39,44,168,'bronzeWindow'],[-310,178,69,85,173,'bronzeWindow'],
    [-245,284,64,67,166,'bronzeWindow'],[-310,464,54,66,181,'hotelWindow'],
    [-250,527,60,49,166,'bronzeWindow'],[-181,580,51,63,129,'cbcWindow'],
    [-138,674,64,52,151,'clubWindow'],[-186,807,58,45,192,'silverWindow'],
    [-110,1094,64,66,217,'blueWindow'],[-40,1380,62,67,248,'atriumWindow'],
    [58,1570,50,57,263,'blueWindow'],[144,1733,51,56,221,'blueWindow'],
    [330,-282,53,62,204,'atriumWindow'],[401,-280,63,65,188,'silverWindow'],
    [480,-276,62,57,158,'atriumWindow'],[560,-268,96,60,123,'cbcWindow'],
    [650,-300,72,76,165,'hotelWindow'],[713,-301,49,60,170,'silverWindow'],
    [243,-474,62,61,257,'atriumWindow'],[95,-452,51,61,212,'blueWindow'],
  ]){
    const trim=skin==='cbcWindow'?stone:skin==='hotelWindow'?bronze:slate
    tower(x,z,w,d,-5,h,skin,trim,6,7)
    block(trim,x,h+2,z,w*.64,4,d*.61)
    if(h>195) light(x,h+4,z)
  }
  for(let i=0;i<3;i++){
    const h=352-i*52
    tower(507+i*42,-502,41,46,-5,h,'blueWindow',slate,5,12)
  }
  // Trump International and Willis Tower, both set back beyond the street wall.
  for (const [y,h,w] of [[0,145,85],[145,242,57],[242,355,41]])
    tower(-307,-698,w,w,y,h,'atriumWindow',steel,0,14)
  spire(-307,-698,355,68)
  for(const i of [-1,0,1]) for(const j of [-1,0,1]) {
    const h=[[201,277,201],[347,442,347],[277,442,277]][i+1][j+1]
    tower(-1040+23*i,475+23*j,23,23,-5,h,'bronzeWindow',dark,4,5)
    if(h===442) spire(-1040+i*23,475+j*23,h,83)
  }
  // Great Lawn. The tubular trellis springs from both perimeter walks.
  block('grass',124,.03,48,84,.08,137)
  // South Chase Promenade. Keep the path open down to Monroe Street.
  for(const x of [-11,4,12,40,52,62]){
    for(let i=0;i<9;i++) {
      const z=81+i*15.1
      plant(x+random()*2-1,z+random()*2,12+random()*5)
    }
    block('grass',x,.07,133,5,.14,123)
    for(let j=0;j<24;j++) plant(x+random()*3-1.5,75+j*5,2.1+random()*2)
  }
  for(let j=0;j<14;j++) {
    const x=-73+j*10
    plant(x,192+random()*4,14+random()*4,x<-18?-5:0)
    plant(x+4,222+random()*4,14+random()*6,-5)
  }
  block(stone,74,-2.57,197,207,5.12,1)
  block('paving',60,-5.1,209,275,.2,22)
  for(const s of signs) for(let j=0;j<18;j++) plant(77+3*s,78+j*6,5.4+random()*2)
}
