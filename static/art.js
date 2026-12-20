// Pixel art drawn at native resolution. Reuse sprites in the shop and the tables.
const ink='#27283b', white='#fff6d8', red='#e34a40', shade='#a42e38', gold='#ffc63d'
const sprites=[
 ['  bbbb  ',' bwwwwb ',' bbbbbbb',' bwwwwcb',' bwwwccb',' bbbbbcb',' bwwbbcb',' bbbbbcb',' bwwwccb',' bbbbbbb'],
 ['      oo  ','    ooyyo ','   oywyyo ','  oyyooyoo',' oyywyyoo ','oyyoyyoo  ','oywyyo    ',' oooo     '],
 ['    k gg ','    kgg  ',' rrrkrrr ','rwwrrrrrs','rwrrrrrrs','rrrrrrrss',' srrrsss ','  ss ss  '],
 ['  gggg  ',' owwwwk ','oyyyyyok','oyyyyyok','owwwwwok','owgggwok','owgggwok','owwwwwok','oyyyyyok',' oooooo '],
 ['     yy ','   yyyy ',' yyyoyy ','yyyyyyyy','oooooooo','oyyoyyyo','ooyyyyoo','oooooooo'],
 ['  ssssss',' skokokk',' skkkkkk',' skokokk',' rwwwwwr',' rrwwwrr',' rryyyrr',' rrrrrrr',' sssssss'],
 ['  oooooooo  ',' oyyyyyyyyo ','oyyyyyyyyyyo','rrrrwwwwrrrr','rrwwrrwwrrww','sswwsswwssww',' kcccccccck ',' kckkkkyyck ',' kcccccccck ',' oooooooooo ',' orrrwwrrro ',' oooooooooo '],
 ['  gggggg  ',' gwwwwwwg ','ggwwggwwgg','gwwgyygwwg','ggwwggwwgg',' gwwwwwwg ','  gggggg  '],
 ['   oooo   ','  oyyyyo  ',' oywwyyyo ','oywwyyyyyo','oyyyoyyyyo','oyyyoyyyyo',' oyyyyyyo ','  oooooo  '],
 // Frosted bottle, takeaway cup and strawberry cone.
 ['   rrr   ','   wcb   ','   wcb   ','  wwccb  ',' wwwwccb ',' wbbbbbb ',' wwwrwww ',' wwrwrww ',' wbbbbbb ',' wwccccb ',' cccccbb '],
 ['   w  w   ','  w  w    ',' kkkkkkkk ','wwwwwwwwww',' wwwwwwww ',' oooooooo ','  okkkoo  ','  okykoo  ','  ookkoo  ','  wwwwww  ','   wwww   '],
 ['    rr    ','   pppp   ','  pwwppp  ',' pwwpppps ',' ppppppps ',' wwwwwwww ','  yoyoyo  ','  oyoyo   ','   yoy    ','   oyo    ','    y     ']
]
function sprite(ctx,id,x,y,n=1){
 const palette={b:'#478ace',w:white,c:'#91d6ee',o:'#c7752f',y:gold,r:red,s:shade,k:'#653339',g:'#449666',p:'#ff91b6'}
 const pixels=[]
 sprites[id].forEach((line,j)=>[...line].forEach((p,i)=>{
   if(p!=' ') pixels.push([x+i*n,y+j*n,palette[p]])
 }))
 for(const [a,b] of pixels){ctx.fillStyle=ink;ctx.fillRect(a-1,b-1,n+2,n+2)}
 for(const [a,b,c] of pixels){ctx.fillStyle=c;ctx.fillRect(a,b,n,n)}
}
function drawStreet(shop,waiting,visitorStyle,signatureIcon,conditions){
 const c=document.querySelector('#street').getContext('2d')
 const {phase,sky}=conditions
 const dusk=phase===2, wet=sky==='rain', overcast=wet||sky==='cloud'
 document.querySelector('.scene').dataset.sky=sky
 function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function box(x,y,w,h,color){r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,color)}
 function cloud(x,y){
  for(const [dx,dy,w,h] of [[0,0,42,4],[5,-4,30,6],[12,-8,18,6],[16,-11,11,5]])
   r(x+dx,y+dy,w,h,wet?'#899ab5':dusk?'#b984ae':'#fffced')
 }
 function disc(x,y,size,color){
  for(let i=-size;i<=size;i++){
   const w=Math.round(Math.sqrt(size*size-i*i))
   r(x-w,y+i,2*w+1,1,color)
  }
 }
 const colors=dusk?['#413f81','#825b9b','#fa947e']:
   wet?['#63769a','#8ca3b8','#a6bace']:sky==='cloud'?['#95b3c9','#bad1da','#d6dfe1']:
   sky==='heat'?['#58c9ee','#a9e5e9','#ffde94']:
   phase===0?['#82cffa','#ffd6ab','#fff2bc']:['#63c5ef','#89d9f5','#a9e7fa']
 const gradient=c.createLinearGradient(0,0,0,58)
 colors.forEach((v,i)=>gradient.addColorStop(i/2,v))
 r(0,0,320,128,gradient)
 if(dusk){
  for(let i=0;i<32;i++)r(i*71%320,i*17%27,1,1,white)
  disc(207,14,9,white);disc(211,11,8,'#5e498a')
 }else if(!overcast){
  const y=phase===0?19:13, size=sky==='heat'?11:8
  disc(204,y,size+5,'#fff0a655');disc(204,y,size+2,gold);disc(204,y,size,'#fff9c3')
  for(const [dx,dy] of [[-18,0],[18,0],[0,17],[-13,-12],[13,-12],[-13,12],[13,12]])
   r(203+dx,y+dy,3,3,'#fff3a7')
 }
 cloud(39,30);cloud(224,23);cloud(254,39);cloud(68,13)
 if(overcast)for(let i=0;i<10;i++)cloud(i*34-12,9+i*11%21)
 for(let i=0;i<19;i++){
  const x=i*18-4,y=39+(i*31)%27
  r(x,y,16,45,'#83bed8');r(x+2,y-2,9,2,'#83bed8')
  for(let j=0;j<4;j++)for(let k=0;k<6;k++) r(x+2+j*4,y+3+k*6,2,3,'#bde7ee')
 }
 r(0,80,320,21,'#73bc61')
 r(0,95,320,4,'#bdd969')
 r(0,99,320,29,'#ebc491')
 for(let i=0;i<50;i++) r(i*53%320,101+i*17%27,3+i%6,1,i%2?'#dca978':'#ffe0ab')
 function leaves(x,y,s){
  for(const [dy,w,h,color] of [[0,1,1,'#306655'],[-.45,.76,1.65,'#306655'],[-.3,.91,1,'#418e54'],[-.52,.62,1,'#70b94d'],[-.6,.38,.43,'#a5d951']]){
   const w2=Math.round(w*s)
   r(x-w2,y+Math.round(dy*s),2*w2,Math.round(h*s),color)
  }
  for(let i=0;i<12;i++) r(x-s+3+(i*13)%(2*s-6),y+(i*17)%s,3,2,i%2?'#559e4d':'#80c84e')
 }
 function tree(x,y,s){
  box(x-4,y,9,99-y,'#965139');r(x-2,y,2,94-y,'#ce8042')
  leaves(x,y,s);leaves(x-12,y+7,15);leaves(x+13,y+3,16);leaves(x+2,y-13,17)
 }
 function park(){
  tree(295,48,25);tree(318,68,17);tree(20,54,24);tree(56,69,14)
  for(let i=0;i<6;i++) leaves(2+i*14,85,9)
  for(let i=0;i<4;i++) leaves(282+i*13,85,9)
  for(let i=0;i<8;i++){r(7+i*9,88-i%3*2,2,2,gold);r(278+i*6,87+i%4,2,2,white)}
  // bench and street lamp
  r(226,103,49,2,'#c59572')
  for(const x of [232,264])r(x,84,3,20,ink)
  for(const y of [83,88,95])box(228,y,43,5,'#c76d3e')
  r(278,54,3,47,ink);box(276,94,7,9,'#496170');box(273,45,13,15,gold)
  box(271,43,17,4,'#45627a');r(275,40,9,3,ink);r(278,37,3,4,ink);r(275,48,4,8,white)
 }
 function courtyard(){
  // Warm brick apartments, balconies, a courtyard fence and a swing.
  for(let i=0;i<5;i++){
   const x=i*71-8,y=[27,41,33,30,17][i]
   r(x,y,70,88-y,i%2?'#f6c689':'#e5a181')
   r(x+55,y,15,88-y,'#bf7970')
   r(x-1,y-2,72,3,'#76576a');r(x+39,y-7,13,5,'#976775')
   for(let h=y+5;h<80;h+=17){
    for(let j=0;j<4;j++){
     const a=x+5+j*15
     r(a,h,10,11,'#fff0c8');r(a+1,h+1,8,9,dusk&&(j+i+h)%3?gold:'#6896b8')
     r(a+5,h+1,1,9,white);r(a+1,h+1,3,3,'#a4deec')
     if(j===1){r(a-2,h+6,14,6,'#a35550');r(a-1,h+6,12,4,'#e27755')}
    }
   }
  }
  for(const y of [81,90])r(0,y,320,3,'#986447')
  for(let x=0;x<320;x+=7){r(x,78,5,17,'#ffe0a6');r(x+1,76,3,2,'#ffe0a6')}
  tree(18,56,22);tree(311,48,20)
  for(const x of [0,34,52,219,299,316])leaves(x,87,10)
  for(let i=0;i<32;i++){
   r(239-Math.floor(i/4),68+i,3,1,'#b73f3e')
   r(278+Math.floor(i/4),68+i,3,1,'#b73f3e')
  }
  box(236,65,48,5,red)
  for(const x of [249,268])r(x,70,1,19,ink)
  box(246,88,26,5,gold)
  box(262,103,10,9,red);r(263,106,8,2,white)
 }
 function downtown(){
  for(let i=0;i<12;i++){
   const x=i*29-4,y=i===7?39:6+(i*17)%40
   r(x,y,28,90,'#575783');r(x,y,21,90,'#7876a1')
   r(x+5,y-4,9,4,'#575783');r(x+10,y-9,1,5,ink)
   for(let j=0;j<4;j++)for(let h=y+4;h<78;h+=8)
    r(x+2+j*5,h,3,5,(h+j)%3?(dusk?'#ffde87':'#a1a1c4'):'#ffdf89')
  }
  r(0,78,320,21,'#454761')
  for(let x=0;x<320;x+=24)r(x,89,13,2,white)
  r(0,99,320,29,'#aaa9be')
  for(let y=99;y<128;y+=10){
   r(0,y,320,1,'#87869e')
   for(let x=y%20;x<320;x+=21)r(x,y,1,10,'#87869e')
  }
  // Taxi and pedestrian crossing
  for(let x=222;x<264;x+=8)r(x,79,5,19,white)
  box(269,68,31,14,gold);box(260,77,50,12,gold)
  for(const x of [272,285])box(x,70,12,8,'#94d9eb')
  for(const x of [267,294]){box(x,85,9,7,'#474159');r(x+3,87,3,3,white)}
  box(280,65,10,4,white);r(261,80,5,3,white)
  r(34,54,3,48,ink);box(29,38,13,26,'#393c53')
  for(const [j,color] of [red,gold,'#58da98'].entries())r(33,41+j*7,5,5,color)
 }
 if(shop===1)courtyard()
 else if(shop===2)downtown()
 else park()

 // Shade the street separately so the counter remains lit.
 if(dusk)r(0,0,320,128,'#24165766')
 else if(phase===0)r(0,0,320,128,'#ffac641c')
 if(wet||sky==='cloud')r(0,0,320,128,wet?'#263e6666':'#56648133')
 if(sky==='heat')r(0,0,320,128,'#ffab3022')
 if(dusk||wet){
  const lights=[[],[[250,36],[40,48]],[[263,82],[307,82]],[[279,52]]][shop]
  for(const [x,y] of lights){
   disc(x,y,13,'#ffbc3922');disc(x,y,7,'#ffde6844')
   if(shop!==1)r(x-2,y-2,4,4,white)
  }
 }
 if(wet){
  for(const [x,y] of [[7,109],[46,120],[247,115],[286,104],[162,122]]){
   r(x,y,26,3,'#7999b9');r(x+4,y-1,15,5,'#7999b9')
   if(shop!==3){
    r(x+6,y,8,1,'#daeffc');r(x+17,y+2,5,1,white)
   }
  }
 }

 const paint=[null,'#d53934','#087570','#366442'][shop]
 const wood='#a96139'
 r(68,104,144,6,shop===2?'#77768c':'#bc8968')
 if(shop===1){
  box(77,35,128,71,'#a25237');box(80,39,119,65,'#f8aa49')
  for(let i=0;i<8;i++)r(81,49+i*7,117,1,'#d77b35')
 }else if(shop===2){
  box(52,29,177,77,white)
  for(const x of [56,197]){
   box(x,45,28,58,'#376b90')
   for(let j=0;j<20;j++)r(x+3+j,74-j,3,13,'#6daac6')
   r(x+13,45,2,58,ink);r(x,58,28,2,ink)
   r(x+1,96,26,6,paint)
  }
  box(48,25,185,20,paint);r(50,40,181,3,'#77ffdc')
  for(let i=0;i<8;i++)r(60+i*22,46,8,2,gold)
 }else{
  box(79,35,123,71,wood)
  for(let x=83;x<200;x+=7)r(x,40,2,64,'#e9ab64')
  for(let i=0;i<17;i++){
   const w=41+i*2
   r(140-w,16+i*2,w*2,3,ink)
   r(142-w,16+i*2,w*2-4,2,['#40844c','#588f56','#266045'][i%3])
  }
  box(64,49,153,5,wood)
  for(const x of [69,204]){
   r(x+3,54,1,7,ink);box(x,60,8,11,gold);r(x+2,61,2,8,white)
  }
 }
 // Symmetrical display shelves frame the seller.
 box(88,49,105,34,'#473543')
 for(const x of [90,158]){
  for(let i=0;i<2;i++){
   for(let j=0;j<3;j++)sprite(c,(i*3+j+(x===90?0:2))%6,x+j*11,55+i*12)
   r(x,65+i*12,32,2,'#be7944')
  }
 }
 box(122,50,37,32,'#70b9ce')
 r(124,53,2,24,white);r(154,53,1,24,white)
 function person(x,y,style){
  const [shirt,hair,skin,pants]=[
   ['#3179cb',ink,'#ffbf90','#384c76'],       // cap and varsity jacket
   ['#da537e','#843445','#ffd3ab','#662f58'], // ponytail
   ['#13897f','#573338','#c88660','#303349'], // beard and glasses
   ['#9359ce','#f7b83a','#ffbd97','#514479'], // bob and headband
   ['#ec8536','#422844','#b97254','#246b74'], // curls and bun
   [paint,'#5b3435','#ffbf90',ink]
  ][style]
  if(style===1){box(x+16,y-1,8,16,hair);r(x+18,y-1,3,5,gold)}
  if(style===4){box(x+5,y-6,11,7,hair);r(x+5,y-1,11,2,gold)}
  for(const a of [3,11]){
   box(x+a,y+22,7,13,pants);box(x+a-1,y+33,9,4,ink);r(x+a,y+35,7,1,white)
  }
  box(x+1,y+12,19,14,shirt)
  for(const a of [-3,18]){
   box(x+a,y+14,6,9,shirt);box(x+a,y+21,6,6,skin)
  }
  box(x+2,y,17,15,skin)
  r(x+1,y,19,5,hair);r(x+4,y-2,13,4,hair)
  for(const a of [1,16])r(x+a,y+4,4,style===3?13:6,hair)
  if(style===0||style===5){r(x+2,y-2,17,5,shirt);r(x-1,y+2,21,2,style===5?white:gold)}
  if(style===2){
   r(x+4,y+11,13,4,hair)
   for(const a of [5,11])box(x+a,y+6,6,5,white)
  }
  if(style===3){r(x+2,y+1,17,2,shade);r(x+14,y,4,4,red)}
  for(const a of [7,13])r(x+a,y+7,2,3,ink)
  r(x+9,y+11,4,1,style===2?skin:shade)
  if(style===5){
   for(const a of [5,14])r(x+a,y+15,2,8,white)
   r(x+6,y+18,10,6,white)
  }else if(style===0||style===2){
   r(x+10,y+15,1,10,white);r(x+4,y+18,4,2,gold)
  }else{
   r(x+7,y+15,7,2,white);r(x+9,y+17,3,2,gold)
   if(style===3)box(x,y+23,21,6,pants)
   if(style===4){r(x+4,y+15,3,9,'#613643');box(x,y+22,11,8,'#914739')}
  }
 }
 person(130,58,5)
 box(85,82,111,21,shop===3?wood:paint);box(82,79,117,6,'#ffdb83')
 for(const x of [127,148])box(x,78,6,4,'#ffbf90')
 if(shop===1){
  for(let x=90;x<193;x+=8)r(x,86,2,15,'#0002')
  box(73,29,135,9,paint)
  for(let i=0;i<11;i++){
   const x=68+i*13,color=i%2?white:paint
   for(let j=0;j<12;j++)r(x+Math.round((5-i)*j/13),46-j,14,1,color)
   r(x,46,13,6,ink);r(x+2,51,9,3,ink);r(x+1,46,12,5,color);r(x+3,50,8,3,color)
   r(x+1,46,12,2,'#0002')
  }
  for(let k=0;k<2;k++){
   const x=61+23*k
   for(let i=0;i<4;i++)sprite(c,k?2:1,x+i*5,91-i%2*3)
   box(x-2,98,25,13,'#c37a45');r(x,101,21,1,'#743d32');r(x,105,21,1,'#743d32')
  }
 }else if(shop===2){
  for(let x=91;x<193;x+=12)r(x,87,6,13,'#34a59c')
  box(177,70,13,9,ink);r(179,72,9,4,'#70f6e5')
 }else{
  for(const y of [87,93,99])r(86,y,109,2,'#82462d')
  for(const x of [70,207]){
   box(x-11,98,23,12,wood);leaves(x,91,9)
   for(let j=0;j<5;j++)r(x-9+j*4,89+j%2*4,3,3,j%2?white:gold)
  }
 }
 // A pavement sign advertises the local item in each scene.
 const x=shop===2?233:shop===3?230:201
 box(x,81,22,28,shop===2?paint:'#c57939');box(x+2,83,18,22,'#30404c')
 sprite(c,signatureIcon,x+6,86);r(x+5,101,12,1,gold)
 box(101,9,79,23,paint);r(104,11,73,1,'#ffffff77')
 const sign=document.querySelector('#sign')
 sign.dataset.shop=shop
 sign.textContent=['','ЛАРЁК','МАГАЗИН','ПАРК'][shop]
 if(waiting){
  r(91,116,32,3,'#0003');person(97,80,visitorStyle)
  box(103,60,9,13,gold);r(107,62,2,5,ink);r(107,69,2,2,ink)
 }
}
