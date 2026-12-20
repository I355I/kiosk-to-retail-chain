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
 ['   oooo   ','  oyyyyo  ',' oywwyyyo ','oywwyyyyyo','oyyyoyyyyo','oyyyoyyyyo',' oyyyyyyo ','  oooooo  ']
]
function sprite(ctx,id,x,y,n=1){
 const palette={b:'#478ace',w:white,c:'#91d6ee',o:'#c7752f',y:gold,r:red,s:shade,k:'#653339',g:'#449666'}
 const pixels=[]
 sprites[id].forEach((line,j)=>[...line].forEach((p,i)=>{
   if(p!=' ') pixels.push([x+i*n,y+j*n,palette[p]])
 }))
 for(const [a,b] of pixels){ctx.fillStyle=ink;ctx.fillRect(a-1,b-1,n+2,n+2)}
 for(const [a,b,c] of pixels){ctx.fillStyle=c;ctx.fillRect(a,b,n,n)}
}
function drawStreet(shop,waiting){
 const c=document.querySelector('#street').getContext('2d')
 function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function box(x,y,w,h,color){r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,color)}
 function cloud(x,y){
  for(const [dx,dy,w,h] of [[0,0,42,4],[5,-4,30,6],[12,-8,18,6],[16,-11,11,5]])r(x+dx,y+dy,w,h,'#fffced')
 }
 r(0,0,320,128,'#89d9f5')
 r(0,41,320,45,'#a9e7fa')
 cloud(39,30);cloud(205,19);cloud(254,39);cloud(87,13)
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
 // kiosk
 const paint=[null,red,'#228e87','#6561bf'][shop]
 r(68,104,144,6,'#bc8968')
 box(77,35,128,71,'#a25237');box(80,39,119,65,'#f8aa49')
 for(let i=0;i<8;i++)r(81,49+i*7,117,1,'#d77b35')
 box(88,49,105,34,'#473543')
 for(let i=0;i<3;i++){
  for(let j=0;j<5;j++)sprite(c,(i+j)%6,91+j*11,52+i*12)
  r(89,62+i*12,60,2,'#be7944')
 }
 box(148,51,43,31,'#70b9ce')
 r(151,53,2,24,white);r(155,53,1,24,white)
 function person(x,y,shirt,hair){
  box(x+3,y+19,7,15,'#405578');box(x+11,y+19,7,15,'#405578')
  r(x+1,y+33,9,3,ink);r(x+11,y+33,9,3,ink)
  box(x,y+12,21,13,shirt);box(x+2,y,17,15,'#ffb986')
  r(x+1,y,19,5,hair);r(x+4,y-2,12,4,hair);r(x+1,y+4,4,6,hair);r(x+16,y+4,4,6,hair)
  for(const a of [7,13])r(x+a,y+7,2,3,ink)
  r(x+9,y+11,4,1,shade);r(x+5,y+15,2,8,white);r(x+14,y+15,2,8,white)
  r(x+6,y+18,10,6,white)
 }
 person(157,59,paint,'#5b3435')
 r(158,58,18,4,paint);r(155,61,23,2,white)
 box(85,82,111,21,paint);box(82,79,117,6,'#ffdb83')
 for(let x=90;x<193;x+=8)r(x,86,2,15,'#0002')
 box(73,29,135,9,paint)
 box(101,9,79,23,paint);r(104,11,73,1,'#ffffff77')
 c.font='bold 14px Arial';c.textAlign='center';c.fillStyle=white
 c.fillText(['','ЛАРЁК','МАГАЗИН','ПАРК'][shop],140,26)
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
 box(203,85,19,24,'#c57939');box(205,87,15,18,'#304f4c')
 sprite(c,0,208,89);r(208,101,9,1,white)
 if(waiting){r(136,115,31,3,'#bd8865');person(141,80,'#357dca',ink);box(148,66,8,12,gold);r(151,68,2,5,ink);r(151,74,2,2,ink)}
}
