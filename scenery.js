// Original low-resolution illustrations. The seeded background never changes when
// rewinding. Only decorative ripples, snow and smoke use the animation clock.
function illustrate(canvas, season, state = {}, dismissal = false) {
  const W = 480, H = 176;
  canvas.width = W; canvas.height = H;
  const paper = document.createElement('canvas');
  paper.width = W; paper.height = H;
  let c = paper.getContext('2d'), seed = 9215;
  const rng = n => Math.floor((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296*n);
  const box = (x,y,w,h,col) => { c.fillStyle=col; c.fillRect(Math.round(x),Math.round(y),w,h); };
  function line(x,y,u,v,col,size=1) {
    const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
    for(let i=0;i<=n;i++) box(x+(u-x)*i/n,y+(v-y)*i/n,size,size,col);
  }
  function disc(x,y,r,col) {
    for(let i=-r;i<=r;i++) {
      const a=Math.round(Math.sqrt(r*r-i*i));
      box(x-a,y+i,2*a+1,1,col);
    }
  }
  const dark='#17172e', ink='#24203a', timber='#573348', glow='#ffe89a';
  // Each season has a different sky, water, light and weather.
  const palettes = [
    ['#434678','#ef8271','#ffcb87','#805274','#42385a','#494976','#f8a877'],
    ['#426c92','#efa184','#ffde97','#887694','#454961','#49768d','#ffd592'],
    ['#252f53','#556690','#b9b3bd','#56577b','#333853','#354e6a','#bcc2cb'],
    ['#833d68','#fa8456','#ffe48a','#9b5260','#58314f','#714361','#ffbb61'],
    ['#151333','#41326c','#c66874','#523765','#29203f','#2b2956','#f67c54'],
    ['#3b497a','#978dc9','#ffe1c5','#827fa7','#424564','#495681','#e3cadd'],
    ['#397293','#fcab7d','#ffeb97','#7a7493','#365263','#3b7184','#ffe28e']
  ];
  const [zenith,mid,haze,far,near,river,shine] = palettes[season];
  const winter=season===5, storm=season===2;
  const sun = dismissal ? 155 : 306;
  function wash(top,bottom,colors) {
    const g=c.createLinearGradient(0,top,0,bottom);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    c.fillStyle=g; c.fillRect(0,top,W,bottom-top);
  }
  wash(0,109,[zenith,mid,haze,haze]);
  for(let i=0;i<130;i++) box(rng(W),rng(48),1,1,'#fff4cb77');
  const sy=season===4?34:54;
  for(let r=46;r>16;r-=6) disc(sun,sy,r,'#ffd58112');
  disc(sun,sy,16,season===4?'#fff3e3':'#ffefac');
  for(let i=0;i<34;i++) {
    const x=rng(W), y=rng(65);
    for(let j=0;j<16;j++) box(x+rng(48),y+rng(5),5+rng(29),1+rng(2),storm?'#37375370':'#ffd6b02b');
  }
  function pine(x,y,h,col) {
    box(x,y-h,1,h,col);
    for(let i=2;i<h;i+=2) {
      const a=1+Math.floor(i/5)+rng(2);
      box(x-a,y-h+i,a*2,2,col);
      if(winter && i%6===2) box(x-a,y-h+i,a,1,'#bdc7db');
    }
  }
  for(let j=0;j<2;j++) {
    for(let x=0;x<W;x++) {
      let y=Math.round(74+j*16+8*Math.sin(x*.041+j*3)+5*Math.sin(x*.081)+
        2*Math.sin(x*.241)-Math.abs(x-sun)*.085+rng(3));
      box(x,y,1,112-y,j?near:far);
      if(j && rng(4)===0) pine(x,y+4,4+rng(13),near);
    }
  }
  // The abbey sits above the riverside village.
  function tower(x,y,w,h) {
    box(x,y,w,h,ink);box(x+1,y+1,w/2|0,h-1,timber);
    for(let i=0;i<=w;i++) {
      const r=Math.round((w+4)*i/(2*w));
      box(x+(w>>1)-r,y-w+i,2*r+1,1,ink);
    }
    for(let i=4;i<h-2;i+=9)box(x+3,y+i,2,4,glow);
    box(x+(w>>1),y-w-7,1,8,dark);
    box(x+(w>>1),y-w-7,7,3,'#c35446');
  }
  const abbey=dismissal?344:94;
  tower(abbey-19,61,14,31);tower(abbey+10,55,11,40);
  tower(abbey-5,43,13,51);box(abbey-23,79,50,22,ink);
  for(let x=0;x<W;x++) {
    const y=Math.round(104+Math.sin(x*.05)*2);
    box(x,y,1,9,ink);
    if(rng(6)===0) pine(x,y,5+rng(14),ink);
  }
  const vents=[];
  function house(x,base,w,h) {
    const top=base-h;
    box(x,top,w,h,ink); box(x+1,top,w-3,h-2,'#794253');
    box(x+1,top,w>>1,h-2,'#ac6051');
    for(let i=1;i<w;i+=6)box(x+i,top,1,h,ink);
    for(let i=2;i<w-3;i+=6) {
      box(x+i,top+3,4,6,dark);box(x+i+1,top+4,2,4,glow);
    }
    const roof=Math.ceil(w*.42);
    box(x+w-5,top-roof,3,roof,dark);vents.push([x+w-4,top-roof]);
    for(let i=0;i<=roof;i++) {
      const a=Math.round((w+6)*i/(2*roof));
      box(x+(w>>1)-a,top-roof+i,2*a+1,1,dark);
      box(x+(w>>1)-a,top-roof+i,a,1,winter?'#d1cee0':i%3?'#a54340':'#ce6043');
    }
    box(x-2,top,w+4,2,dark);
  }
  for(let i=0;i<17;i++)house((dismissal?264:8)+i*11,108+rng(4),12+rng(9),10+rng(9));
  wash(110,H,[river,near,dark]);
  for(let i=0;i<1700;i++) {
    const x=rng(W), y=110+rng(66);
    box(x,y,2+rng(10),1,Math.abs(x-sun)<(y-72)*.55 && rng(3)?shine+'a1':rng(2)?'#ffcf9a32':'#1b153f51');
  }
  for(let i=0;i<7;i++){
    const x=sun-64+rng(100),y=15+rng(27);
    line(x-3,y-1,x,y+1,near);line(x,y+1,x+3,y-1,near);
  }
  for(let i=0;i<25;i++) {
    const x=rng(57);
    pine(x,124,25+rng(96),dark);pine(W-x,129,31+rng(95),dark);
  }
  function hull(x,y,color) {
    for(let i=0;i<8;i++) box(x-30+i,y+i,60-2*i,1,i===1?color:dark);
    box(x-5,y-22,2,22,dark); box(x-4,y-22,14,6,color);
    box(x-2,y-21,2,4,'#fff6ce');box(x-9,y-5,17,5,timber);
    box(x+16,y-8,1,8,ink); box(x+15,y-8,3,3,glow);
  }
  if(dismissal) {
    hull(116,130,'#ffaa33');hull(270,125,'#4cc9ff');
  } else {
    hull(245,134,'#ffc35b');
    for(let k=0;k<(state.guild||0);k++) hull(335+65*k,119+6*k,'#bb8fe6');
  }
  // Decks, rope, signal lamps and an original cloaked knight silhouette.
  const edge=dismissal?318:178;
  const left=dismissal?edge:0, right=dismissal?W:edge;
  box(left,148,right-left,10,dark);
  for(let x=left;x<right;x+=10) {
    box(x,148,9,3,winter?'#dddcee':'#b87056');box(x,152,8,1,timber);
  }
  for(let x=left+4;x<right;x+=41) {
    box(x,133,6,43,dark);box(x,133,2,17,timber);box(x-1,133,8,2,'#bc8661');
    if(x+41<right)for(let j=0;j<41;j++)box(x+j,137+Math.sin(Math.PI*j/41)*5,1,2,dark);
  }
  const actor=dismissal?366:132;
  const lamp=actor+(dismissal?61:-64);
  box(lamp,77,4,71,dark);box(lamp-2,83,26,3,dark);line(lamp+4,96,lamp+16,84,ink,2);
  box(lamp+18,85,1,15,dark);
  for(let r=17;r>5;r-=3)disc(lamp+18,104,r,'#ff851b20');
  box(lamp+14,98,9,13,dark);box(lamp+15,100,7,9,'#ff982e');box(lamp+17,101,3,7,glow);
  for(let k=0;k<(state.tools||0);k++){
    const x=12+k*15;box(x,136,14,12,ink);box(x+1,137,12,10,'#884f3e');
    line(x+1,137,x+11,146,'#db995f');line(x+1,146,x+11,137,'#db995f');
  }
  const a=actor;
  box(a-5,131,5,17,dark);box(a+4,131,5,17,dark);box(a+4,146,9,2,dark);
  for(let i=0;i<34;i++){
    const len=Math.floor(i*.47);
    box(a-8-len,108+i,16+len,1,dark);
    box(a-7-len,108+i,12+len,1,'#832842');
    box(a-7-len,108+i,3,1,'#da503a');
    box(a-1-(len>>1),108+i,3,1,'#b43338');
  }
  box(a-8,105,19,8,dark);box(a-6,105,15,5,'#70748b');box(a+4,105,5,3,'#ffc76c');
  box(a-5,92,13,14,dark);box(a-4,93,11,8,'#777b95');box(a+3,93,4,6,'#dad4be');
  box(a-1,91,6,2,'#f9ce8c');box(a-1,99,11,2,dark);box(a+6,101,2,4,'#e1ae69');
  line(a,92,a-8,85,'#bd3541',3);line(a-8,85,a-17,90,'#ce493e',3);
  box(a+7,114,4,12,'#9690a0');line(a+10,123,a+17,144,'#f5c076',2);
  for(let x=0;x<W;x+=2){
    const h=4+rng(9)+Math.max(0,33-Math.floor(Math.min(x,W-x)/2));
    line(x,H,x-2,H-h,dark,2);
    if(rng(5)===0)box(x-2,H-h,2,2,'#dc9464');
  }
  c=canvas.getContext('2d');
  let frameID, prev=-100;
  function draw(ms) {
    if(ms-prev>80) {
      prev=ms;
      c.drawImage(paper,0,0);
      const t=ms/1000;
      for(let i=0;i<32;i++)box(73+(i*123%313)+Math.sin(t+i)*4,114+i*7%16,5,1,'#ffe2ae88');
      for(const [x,y] of vents)for(let i=0;i<5;i++){
        const d=(t*4+i*4+x)%21;
        box(x-d*.6+Math.sin(d*.3),y-d,3,3,'#ffe8cd31');
      }
      if(winter||storm)for(let i=0;i<130;i++){
        const x=(i*223+t*12)%W, y=(i*93+t*(storm?94:14))%H;
        box(x,y,1,storm?4:1,storm?'#dbe6ff66':'#fffdf0da');
      }
    }
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)frameID=requestAnimationFrame(draw);
  }
  draw(0);
  return ()=>cancelAnimationFrame(frameID);
}
