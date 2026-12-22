
const el=id=>document.getElementById(id),mobileMode=new URLSearchParams(location.search).get('mode');
const phone=mobileMode==='preview'||(mobileMode!=='stage'&&(/Android|iPhone|iPod|Mobile/i.test(navigator.userAgent)||matchMedia('(pointer:coarse) and (max-width: 900px)').matches||innerWidth<600)&&Math.min(innerWidth,innerHeight)<900);
if(phone)document.body.classList.add('mobile');
const boot=document.getElementById('boot'),bar=document.getElementById('bar'),info=document.getElementById('info'),begin=document.getElementById('begin');
(async()=>{
const manifest={"intro-hd.m4a": 863317, "bridge03.m4a": 109989, "bridge05.m4a": 113252, "bridge09.m4a": 124966, "qinhuai.mp3": 1628412, "score.bin": 7944943, "scene-a.bin": 10675849, "scene-b.bin": 9680185, "film-1.bin": 30775771},sizes=[0, 0, 0, 30775771, 0, 1240606, 994923, 917247, 1122770, 1301834, 1175635, 0, 1191928, 2748771, 2793394, 2915645, 2218039, 2021912, 2360731, 2822033, 2475509],total=Object.values(manifest).reduce((a,b)=>a+b,0);

const allFiles={},jobs={},done=new Set(),failed=new Set(),plates=[],partial={};
let intro=false,waiting=null;
function progress(){
 const bytes=Object.values(partial).reduce((a,b)=>a+b,0);
 if(phone){
 const filmBytes=Object.keys(partial).filter(n=>n.startsWith('film-')).reduce((v,n)=>v+partial[n],0);
 const fp=Math.floor(100*filmBytes/(sizes[3])),tp=Math.min(done.size===10?100:99,Math.floor(100*bytes/total));
 el('filmBar').value=fp;el('totalBar').value=tp;
 el('filmLabel').textContent='历史短片 '+fp+'%';
 el('totalLabel').textContent=(done.size===10?'已载齐 ':('总加载 '+tp+'% · '))+(bytes/1e6).toFixed(1)+' MB';
 el('retry').hidden=!failed.size;
 }
 bar.value=100*bytes/(intro?total:manifest['intro-hd.m4a']+sizes[19]);
 info.textContent=intro?(done.size===10?'全部素材已就绪 · 走秀《秦淮景》':('序幕已就绪 · 后台加载 '+(bytes/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB'+(failed.size?' · 部分素材待重试':''))):'正在加载序幕　'+(bytes/1e6).toFixed(1)+' / 3.7 MB';
}
const localFiles={};
async function read(name,offset,len){
 const id=name+offset;
 let blob=localFiles[name];
 if(!blob){
 const source=document.getElementById('offline-'+name);
 if(!source)throw Error('缺少离线素材 '+name);
 const base64=source.textContent.replace(/\s+/g,'');
 let bytes;
 if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(base64);
 else{const raw=atob(base64);bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)}
 if(bytes.byteLength!==manifest[name])throw Error('素材大小不符 '+name);
 blob=localFiles[name]=new Blob([bytes]);
 source.remove();
 }
 if(offset<0||offset+len>blob.size)throw Error('素材范围错误 '+name);
 partial[id]=len;
 progress();
 return blob.slice(offset,offset+len);
}
const sum=arr=>arr.reduce((a,b)=>a+b,0);
async function src(i){
 const dub=['bridge03.m4a','bridge05.m4a','bridge09.m4a',null,'intro-hd.m4a'][i];
 if(dub)return URL.createObjectURL((await read(dub,0,manifest[dub])).slice(0,manifest[dub],'audio/mp4'));
 let start=i>=17?17:i>=13?13:0;
 let name=start===17?'scene-b.bin':start===13?'scene-a.bin':'score.bin';
 let offset=sum(sizes.slice(start,i))-(start===0&&i>3?sizes[3]:0);
 let blob=await read(name,offset,sizes[i]);
 return URL.createObjectURL(blob.slice(0,blob.size,i>=13?'image/png':'audio/mp4'))
}
async function picture(i){
 if(plates[i]?.naturalWidth)return;
 const img=new Image();img.src=await src(13+i);await img.decode();plates[i]=img;
}
async function audio(el,n){if(!el.src)el.src=await src(n)}
const pieces=[];
async function fetchSection(k){
 if(k===0)await Promise.all([picture(6),audio(tracks[0],4)]);
 else if(k===7){
 film.src=URL.createObjectURL((await read('film-1.bin',0,sizes[3])).slice(0,sizes[3],'video/mp4'));
 }else{
 let tasks=[k===8?read('qinhuai.mp3',0,manifest['qinhuai.mp3']).then(b=>{tracks[8].src=URL.createObjectURL(b.slice(0,b.size,'audio/mpeg'))}):audio(tracks[k],k<7?k+4:k+3)];
 if(k===1)tasks.push(picture(0),picture(1),audio(bridgePlayers[0],0));
 if(k===2)tasks.push(picture(1),picture(2),audio(bridgePlayers[1],1));
 if(k===3||k===4)tasks.push(picture(3));
 if(k===5)tasks.push(picture(4),audio(bridgePlayers[2],2));
 if(k===6)tasks.push(picture(1),picture(5));
 if(k>=8)tasks.push(picture(7));
 await Promise.all(tasks);if(k===1||k===6)prepareNight()
 }
}
function ensure(k){
 if(done.has(k))return Promise.resolve(true);
 if(jobs[k])return jobs[k];
 failed.delete(k);
 return jobs[k]=(async()=>{
 for(let attempt=0;attempt<3;attempt++){
 try{await fetchSection(k);done.add(k);progress();return true}
 catch(e){console.warn('分段加载重试',k,e);await new Promise(r=>setTimeout(r,800*(attempt+1)))}
 }
 failed.add(k);delete jobs[k];progress();return false
 })()
}
function section(i){return i===18?8:i<0?0:i<=2?1:i<=5?2:i===6?3:i===7?4:i<=9?5:i<=12?6:i===13?7:i===14?8:9}
// All scenic coordinates are measured on the 1672 x 941 plate.
const W=1672,H=941,TAU=Math.PI*2, {sin,cos,exp,abs,pow,min,max,floor,sqrt}=Math;
const cap=x=>max(0,min(1,x)), ease=x=>(x=cap(x),x*x*(3-2*x)), ramp=(t,a,b)=>ease((t-a)/(b-a));
let seed=193712;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function layer(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
const screen=document.getElementById('screen'),c=screen.getContext('2d',{alpha:false});
let fit=true,scale=1,dx=0,dy=0;
function resize(){
 const dpi=min(2,window.devicePixelRatio||1,2560/innerWidth,1600/innerHeight);
 screen.width=Math.round(screen.clientWidth*dpi);screen.height=Math.round(screen.clientHeight*dpi);
 scale=((phone||fit)?min:max)(screen.width/W,screen.height/H);
 dx=(screen.width-W*scale)/2;dy=(screen.height-H*scale)/2;
}
function path(points){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function fill(color,alpha=1){c.globalAlpha=cap(alpha);c.fillStyle=color;c.fill();c.globalAlpha=1}
function wash(color,a){if(a<=0)return;c.globalAlpha=cap(a);c.fillStyle=color;c.fillRect(0,0,W,H);c.globalAlpha=1}
function glow(x,y,w,h,color,a,mode='screen'){
 if(a<=0||w<=0||h<=0)return;
 c.save();c.translate(x,y);c.scale(w,h);c.globalCompositeOperation=mode;
 let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(.34,color+'a0');g.addColorStop(.7,color+'2b');g.addColorStop(1,color+'00');
 c.fillStyle=g;c.globalAlpha=cap(a);c.fillRect(-1,-1,2,2);c.restore()
}
function ray(x,y,u,v,w1,w2,col,intensity){
 if(intensity<=0)return;
 c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));let l=Math.hypot(v-y,u-x);
 c.globalCompositeOperation='screen';
 let f=c.createLinearGradient(0,0,l,0);
 for(const [k,a] of [[0,'00'],[.13,'bf'],[.28,'ff'],[.7,'60'],[1,'00']])f.addColorStop(k,col+a);
 for(let i=1;i<=8;i++){let k=i*.125;path([[0,-w1*k],[l,-w2*k],[l,w2*k],[0,w1*k]]);fill(f,intensity*.16)}
 c.restore()
}
const dust=Array.from({length:230},()=>[rand()*W,rand()*H,rand(),rand()*TAU,rand()]);
function air(t,light,x0=850,y0=490,w=700,h=490,cold=false,wind=0){
 c.save();c.globalCompositeOperation='screen';c.fillStyle=cold?'#e0f1ff':'#ffe3ae';
 for(const [x,y,z,p,r] of dust){
 let X=(x+t*(3+9*r)+sin(.55*t+p)*(7+z*12)+wind*(40+z*90))%W,Y=(y+t*(3+z*7)+cos(t*.43+p)*17+H)%H;
 let a=light*(1-((X-x0)/w)**2-((Y-y0)/h)**2)*(.54+.36*sin(t*(.4+r)+p));
 if(a<.035)continue;c.globalAlpha=cap(a);c.beginPath();c.arc(X,Y,.42+z*z*1.68,0,TAU);c.fill()
 }c.restore()
}
function flare(t){return .48*sin(7*t+.2*sin(t*4))+.21*sin(11.3*t)+.16*sin(19*t)+.15*sin(3.2*t)}
// Periodic fractal noise, used for water vapour and drifting smoke.
function texture(size,rgb,soft,contrast){
 let el=layer(size,size),ctx=el.getContext('2d'),im=ctx.createImageData(size,size),vals=new Float32Array(size*size);
 for(let n=4,amp=1;n<=size/2;n*=2,amp*=.57){
 let v=Float32Array.from({length:n*n},rand);
 for(let j=0;j<size;j++){let y=j*n/size,y0=floor(y),y1=(y0+1)%n,fy=ease(y-y0);
 for(let i=0;i<size;i++){let x=i*n/size,x0=floor(x),x1=(x0+1)%n,fx=ease(x-x0);
 vals[j*size+i]+=amp*((1-fy)*((1-fx)*v[y0*n+x0]+fx*v[y0*n+x1])+fy*((1-fx)*v[y1*n+x0]+fx*v[y1*n+x1])-.5)
 }}}
 for(let i=0;i<vals.length;i++){let x=(i%size)/size-.5,y=floor(i/size)/size-.5;
 let a=cap(.41+vals[i]*contrast)*(soft?pow(max(0,1-4*(x*x+y*y)),2):1);
 im.data.set([...rgb,Math.round(a*255)],i*4)}
 ctx.putImageData(im,0,0);return el
}
let smoke,cloud,ash,beams,night;
const cues=[
 ['一墙之隔','黄昏 · 地窖透光','开场，楼梯下只留窄缝。'],
 ['一墙之隔','木板掀开','木板被顶开时切入，暖光沿地面铺开。'],
 ['一墙之隔','远处闷响','所有人定住时触发。落灰后自动压暗，接约 5 秒女声旁白。'],
 ['十三个','天亮 · 院门未开','第二天开场，黑场亮起，院门还关着，先不出声。'],
 ['十三个','三声枪响 · 军官进门','按空格后三声枪响，响完静两秒再开门，脚步声靠近。'],
 ['十三个','院门合上','最后一个士兵出去时切入。接约 5.5 秒女声旁白。'],
 ['天台','深夜 · 城南','二楼平台亮灯，风声渐起。'],
 ['替','风过天台','玉墨第一次说完“我们去”时切入，天台风声极低。'],
 ['围坐','长桌烛光','长桌就位，演员围坐。'],
 ['围坐','只留一支烛光','本场最后一句结束时切入，接约 6 秒女声旁白。'],
 ['告别','破晓前','梳头时切入。唱《秦淮景》时保持。'],
 ['告别','叩门三声','歌声落下时按一次，三次重叩自动完成。'],
 ['告别','收光 · 黑场','三声叩门后，全员收光落黑。']
];
cues[-2]=['候场','黑场待命','主持人退场后按空格。'];
cues[-1]=['序幕','金陵 · 一九三七','按空格开始 36 秒序幕，自动落黑。音乐与音效默认开启。'];
function inkTitle(){
 const plate=layer(2400,680),g=plate.getContext('2d');g.scale(4,4);g.translate(32,30);
 let seed=1937;function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function brush(...pts){
 let a=[],b=[];
 for(let i=0;i<pts.length-1;i++){
 let p=pts[i],q=pts[i+1],f=pts[i-1]||p,h=pts[i+2]||q;
 let n=Math.ceil(1.6*Math.hypot(q[0]-p[0],q[1]-p[1]));
 for(let j=0;j<n;j++){
 let t=j/n;a.push(p.map((v,k)=>v+(q[k]-v)*t*t*(3-2*t)+.42*t*(1-t)*((q[k]-f[k])*(1-t)-(h[k]-v)*t)))
 }}
 a.push(pts[pts.length-1]);
 for(let i=0;i<a.length;i++){let [x,y,w]=a[i],p=a[i-1]||a[i],q=a[i+1]||a[i],r=Math.atan2(q[1]-p[1],q[0]-p[0]);b.push([x,y,-Math.sin(r)*w*.5,Math.cos(r)*w*.5])}
 function strand(k,z){return b.map(([x,y,u,v],i)=>{let d=k+z*(rnd()-.5)+.03*Math.sin(i*.32);return [x+d*u,y+d*v]})}
 g.fillStyle='#fff';g.beginPath();for(let p of [...strand(-.93,.18),...strand(.93,.18).reverse()])g.lineTo(...p);g.closePath();g.fill();
 for(let i=0;i<10;i++){
 g.beginPath();let k=(i%2?-1:1)*(.9+rnd()*.46);for(let p of strand(k,.055).slice(Math.floor(rnd()*a.length*.29),Math.ceil(a.length*(.65+.35*rnd()))))g.lineTo(...p);
 g.lineWidth=.15+rnd()*.31;g.strokeStyle=i%3?'#fffd':'#fffa';g.stroke()
 }
 }
 function start(x,y,s,rot){g.restore();g.save();g.translate(x,y);g.rotate(rot);g.transform(s,0,-.14*s,s,0,0)}
 g.save();
 start(0,-1,1.12,-.07);
 brush([49,0,1],[53,7,11],[42,25,9],[20,45,5],[-7,61,0]);
 brush([49,12,1],[68,25,6],[87,35,12],[102,39,0]);
 brush([31,41,1],[39,42,7],[63,37,8],[70,38,1]);
 brush([48,42,3],[53,48,11],[51,84,7],[49,90,1]);
 brush([21,60,0],[30,61,7],[71,53,8],[79,54,1]);
 brush([24,65,1],[35,73,10],[36,81,1]);brush([75,58,1],[70,67,10],[56,80,0]);
 brush([6,89,1],[18,92,9],[56,86,7],[88,85,11],[104,88,0]);
 start(115,6,.93,-.06);
 brush([4,18,1],[11,24,9],[10,86,9],[8,111,0]);
 brush([7,21,2],[30,12,10],[20,39,4],[29,57,9],[24,69,9],[13,63,0]);
 brush([37,24,0],[45,25,7],[80,17,8],[88,18,1]);
 brush([56,1,1],[63,8,11],[59,35,7],[56,39,0]);
 brush([28,42,1],[39,43,6],[86,34,9],[97,36,0]);
 brush([49,42,3],[45,51,8],[26,63,0]);
 brush([67,40,3],[69,50,7],[89,52,9],[100,49,0]);
 brush([58,50,1],[56,59,9],[30,79,0]);
 brush([49,67,1],[78,60,9],[67,76,6],[47,92,6],[16,105,0]);
 brush([42,70,1],[62,85,6],[86,97,12],[110,101,0]);
 start(226,-6,.97,.01);
 brush([0,51,1],[6,53,10],[57,45,7],[105,38,10],[116,40,0]);
 brush([47,-4,1],[55,5,13],[54,50,10],[53,94,8],[49,128,0]);
 start(337,10,.85,-.08);
 brush([21,22,0],[34,24,9],[73,18,11],[83,20,0]);
 brush([22,51,0],[32,53,8],[68,46,9],[78,48,0]);
 brush([-7,86,1],[5,88,12],[49,81,8],[92,81,13],[103,85,0]);
 start(439,-2,1.03,.02);
 brush([24,4,1],[27,12,11],[17,29,8],[-2,48,0]);
 brush([19,29,1],[27,29,6],[43,24,8],[48,25,1]);
 brush([10,48,1],[18,49,7],[38,43,8],[42,44,0]);
 brush([0,66,0],[9,67,7],[39,57,7],[44,58,0]);
 brush([23,46,2],[27,53,9],[24,89,10],[45,71,0]);
 brush([44,24,1],[55,24,7],[91,12,11],[87,32,8],[73,67,7],[55,89,5],[29,107,0]);
 brush([48,33,0],[60,60,5],[81,86,10],[102,98,10],[119,104,0]);
 brush([64,33,1],[72,41,10],[73,49,1]);
 g.restore();g.setTransform(1,0,0,1,0,0);
 g.globalCompositeOperation='destination-out';
 for(let i=0;i<20000;i++){g.fillStyle='rgba(0,0,0,'+rnd()*.66+')';g.fillRect(rnd()*2400,rnd()*680,rnd()*6,.5+rnd()*2)}
 g.globalCompositeOperation='source-in';let grd=g.createLinearGradient(0,32,40,626);
 ['#c3955d','#ffe9b6','#fff6da','#edce96','#bd8753'].forEach((col,i)=>grd.addColorStop(i/4,col));g.fillStyle=grd;g.fillRect(0,0,2400,680);
 return plate
}
let ink,inkMask;
function lettering(y,width,progress,opacity){
 if(opacity<=0||progress<=0)return;
 c.save();c.translate(W/2,y);let fitTitle=min(1,screen.width/(scale*1270),screen.height/(scale*670));c.scale(fitTitle,fitTitle);
 let h=width*680/2400;
 c.shadowColor='#070204';c.shadowBlur=13;c.shadowOffsetY=4;
 c.globalAlpha=opacity;
 let source=ink;
 if(progress<1){
 inkMask??=layer(1440,408);
 const g=inkMask.getContext('2d');g.clearRect(0,0,1440,408);g.drawImage(ink,0,0,1440,408);
 g.save();g.globalCompositeOperation='destination-in';
 const x=progress*1690-125,mask=g.createLinearGradient(x-78,160,x+78,204);
 mask.addColorStop(0,'#fff');mask.addColorStop(1,'#fff0');g.fillStyle=mask;g.fillRect(0,0,1440,408);g.restore();source=inkMask
 }
 c.drawImage(source,-width/2,-h/2,width,h);c.restore()
}

ink=inkTitle();
 if(typeof document.fonts!=='undefined')document.fonts.load('700 56px JinSerif').catch(()=>{});
 const logo=document.getElementById('logo');
 if(logo&&logo.tagName==='IMG')logo.src=ink.toDataURL();
 function opening(u){
 if(u>=36)return;
 if(u>3&&u<19){
 c.drawImage(plates[6],0,0,W,H);
 c.save();
 for(let [r,k,m] of wisps){
 let p=(r+u*.077)%1,z=106+420*p;
 c.globalAlpha=.46*ramp(p,0,.2)*(1-ramp(p,.52,1));
 c.drawImage(smoke,704+100*p+75*(k-.5)+24*sin(u*.55+4*p)-z/2,338-501*p+40*m-z/2,z,z)
 }
 for(let i=0;i<8;i++){
 c.globalAlpha=.24;c.drawImage(ash,((u*36+403*i)%2600)-890,460+88*sin(i*5+u*.24),925,266)
 }
 c.restore();
 let burst=max(0,u-5.3);
 glow(1332,556,242,196,'#ffb168',.62*exp(-1.6*burst)*ramp(burst,0,.21));
 air(u*2,.85,850,450,1080,640,true,u*.32);
 let shade=c.createLinearGradient(0,0,W,0);shade.addColorStop(0,'#010406ef');shade.addColorStop(.55,'#010406ae');shade.addColorStop(1,'#01040608');wash(shade,1);
 wash('#000',1-ramp(u,3,8)*(1-ramp(u,15.3,19)))
 }
 if(u>19){
 if(plates[3])rooftop(u,u);else c.drawImage(plates[6],0,0,W,H);wash('#010409',.27+.51*ramp(u,26,30));wash('#000',1-ramp(u,19,21.6)*(1-ramp(u,32,36)))
 }
 function line(str,x,y,size,at,end,spacing=3,center=false,color='#fff7e8',duration=1.5){
 if(u<=at||u>=end)return;
 c.save();c.translate(W/2,H/2);
 let factor=min(1,screen.width/(scale*1530),screen.height/(scale*715));c.scale(factor,factor);c.translate(-W/2,-H/2);
 c.font='bold '+size+'px JinSerif,"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
 c.textBaseline='middle';c.fillStyle=color;c.shadowColor='#000';c.shadowBlur=7;
 let widths=Array.from(str,ch=>c.measureText(ch).width+spacing);
 if(center)x-=(widths.reduce((a,b)=>a+b)-spacing)/2;
 let j=0;for(let ch of str){c.globalAlpha=ramp(u-at-duration*j/str.length,0,.55)*(1-ramp(u,end-1.25,end));c.fillText(ch,x,y);x+=widths[j++]}
 c.restore()
 }
 line('1937 年 12 月 13 日',176,266,51,.45,16.6,4,false,'#dfcab0',1.65);
 line('南京沦陷',171,384,100,2.8,16.7,17,false,'#f6deb4');
 line('侵华日军制造了南京大屠杀。',174,529,47,5.4,16.9);
 line('在随后六周里，三十多万中国同胞遇难。',174,612,47,7.8,17.2,3,false,'#fff7e8',2.8);
 line('故事要从南京城里的一座教堂说起。',836,391,53,19.7,27.9,4,true);
 line('一群女学生和一群秦淮女子，躲进了这里。',836,491,50,22,28.4,3,true,'#fff7e8',2.1);
 lettering(452,1100,ramp(u,28.6,30.3),ramp(u,28.6,29.25)*(1-ramp(u,34.35,35.6)));
}

let cue=-2,began=0,previous=null,span=0,black=false,mutedAt=-10,ready=false;
const since=(now)=>max(0,now-began);
function prepare(){
 smoke=texture(144,[9,14,22],true,1.04);ash=texture(128,[206,187,150],true,.84);cloud=texture(384,[111,136,170],false,1.28);
 resize();ready=true;
}
function prepareNight(){
 night=layer(W,H);let g=night.getContext('2d');g.drawImage(plates[1],1354,257,236,604,0,0,310,655);
 g.globalCompositeOperation='source-atop';g.fillStyle='rgba(153,193,225,.83)';g.fillRect(0,0,310,655);
}
// Perspective of an arched pair of oak leaves turning about vertical hinges.
function aperture(){c.beginPath();c.moveTo(1331,870);c.lineTo(1331,430);c.bezierCurveTo(1331,334,1411,265,1472,241);c.bezierCurveTo(1534,265,1614,334,1614,430);c.lineTo(1614,870);c.closePath()}
function leaf(img,side,angle,light){
 let x=side===1?1331:1614, wide=side===1?141:142,theta=angle*Math.PI/180;
 let depth=sin(theta),co=cos(theta),edge=1/(1-wide*depth/1870);
 let end=x+side*wide*co*edge;
 c.save();c.beginPath();c.moveTo(x,870);c.lineTo(x,426);
 c.bezierCurveTo(x,329,x+(end-x)*.55,261,end,465+(241-465)*edge);
 c.lineTo(end,465+405*edge);c.closePath();c.clip();
 // narrow strips project at differing depth; the outer hinge stays fixed
 for(let j=0;j<wide;j+=4){
 let stop=min(wide,j+4),z=1/(1-j*depth/1870),z2=1/(1-stop*depth/1870);
 let a=x+side*j*co*z,b=x+side*stop*co*z2;
 c.drawImage(img,side===1?x+j:x-stop,229,stop-j,642,min(a,b)-.36,465-236*z,abs(b-a)+.72,642*z);
 }
 wash('#060813',depth*.47);
 c.restore();
 if(angle>.2){
 const d=side*9*depth;
 path([[end,465-224*edge],[end+d,465-220*edge],[end+d,465+404*edge],[end,465+405*edge]]);fill('#191b20');
 let b=end+d;path([[b,465-216*edge],[b+side*1.9,465-215*edge],[b+side*1.9,465+405*edge],[b,465+405*edge]]);fill('#d5ecff',light*.72);
 }
}
function door(img,p,dawn,t){
 if(p<=.001)return;
 let angle=(dawn?39:81)*p, second=dawn?0:76*ramp(p,.08,1);
 let light=ramp(p,dawn?.24:.13,dawn?.97:.78);
 c.save();aperture();c.clip();
 if(dawn){c.drawImage(night,0,0,310,655,1329,238,289,638);glow(1475,586,140,430,'#e1f7ff',.87)}
 else c.drawImage(plates[1],1356,245,232,623,1329,238,289,634);
 c.restore();
 let xa=1331+141*cos(second*Math.PI/180)/(1-.075*sin(second*Math.PI/180)),
 xb=1614-142*cos(angle*Math.PI/180)/(1-.076*sin(angle*Math.PI/180));
 if(xb>xa){
 let w=xb-xa; c.save();c.globalCompositeOperation='screen';
 let g=c.createLinearGradient(0,867,0,950);g.addColorStop(0,dawn?'#b2deff':'#fff0cf');g.addColorStop(1,dawn?'#456a9b00':'#977f6200');
 for(let k=0;k<10;k++){
 path([[xa-k,867],[xb+k,867],[xb-160+k*8,946],[xa-340-k*12,946]]);
 fill(g,.087*light)}
 c.restore();
 }
 if(second>.001)leaf(img,1,second,light);
 else {c.save();c.beginPath();c.rect(1327,228,145,646);c.clip();c.drawImage(img,0,0,W,H);c.restore()}
 leaf(img,-1,angle,light);
 if(dawn){
 let a=light*(.93+.045*sin(t*1.8));glow(1480,574,105,442,'#bce2ff',a*.68);
 glow(1480,856,203,128,'#a5d8ff',a*.57);
 ray(1496,290,720,1030,40,240,'#a5dfff',a*.16);ray(1493,466,799,1050,106,246,'#c9ecff',a*.24);
 ray(1493,601,932,1012,27,128,'#b3e5ff',a*.16);air(t,a,1330,702,480,320,true)
 }else{
 ray(1490,346,817,949,54,232,'#fff8dd',.15*light);
 glow(1458,626,295,511,'#fbf7e6',.17*light)
 }
}
function dusk(t,u){
 let shock=cue===2?u:-1, open=cue===0?0:cue===1?ramp(u,.05,1.3):1;
 let ripple=shock>=0?exp(-shock*3.3)*sin(shock*37):0;
 let f=flare(t),a=.9+.1*f;
 c.drawImage(plates[0],0,0,W,H);
 ray(868,174,320+22*sin(t*.15),840,39,143,'#ffbf72',.14+.025*sin(t*.4));
 ray(780,228,296,678,7,55,'#f4a667',.14);
 glow(824,391,421,193,'#e99554',.15+.05*sin(t*.4));
 glow(275,294,171,206,'#ff922f',.22+f*.09+ripple*.27);
 glow(275,295,53,62,'#ffc763',.33+.2*f);
 let p=cap(open+.015*f+.045*ripple);
 // A board beneath the stairs pitches out from its top edge.
 let base=869-p*34;
 if(p>.003){
 let grad=c.createLinearGradient(0,base-3,0,870);grad.addColorStop(0,'#ad5420');grad.addColorStop(.9,'#ffdc85');grad.addColorStop(1,'#ffe5ba');
 path([[0,base],[228,base],[230,870],[0,871]]);fill(grad,p);
 path([[0,base-7],[228,base-6],[228,base],[0,base]]);fill('#20130e',p);
 ray(95,859,536,953,77,115,'#ffab4e',.59*p);
 glow(137,872,341,64,'#ffac43',p*.73*a);glow(98,808,248,195,'#f78723',p*.29*a)
 }
 glow(75,840,160,145,'#ff981c',.09+.065*f+.1*p);
 air(t,.55,614,485,577,500,false,shock<0?0:ramp(u,.08,1.65));
 if(shock>=0){
 let pulse=exp(-6*shock);
 glow(971,350,624,475,'#ffa967',pulse*.61);
 for(let i=0;i<72;i++){let s=shock-i%8*.045;if(s<=0)continue;
 let y=182+(i%7)*44+70*s*s;
 c.fillStyle=i%3?'#a39478':'#615241';c.globalAlpha=.68*(1-ramp(s,.8,2.2));c.fillRect(375+(i*91)%897+sin(i*19)*18*s,y,i%4+1,2+i%4)}
 c.globalAlpha=1;
 c.save();c.globalAlpha=.27*ramp(u,0,.6)*(1-ramp(u,1.5,3));c.drawImage(ash,160-15*u,175+105*u,570,470);c.restore();
 wash('#000000',ramp(u,1.35,3.5));
 }
}
function morning(t,u){
 let p=cue===3?0:cue===4?ramp(u,doorOpen(),doorOpen()+1.25):1-ramp(u,.02,.77);
 let slam=cue===5&&u>.76?exp(-5*(u-.76)):0;
 c.drawImage(plates[2],0,0,W,H);
 let breeze=.5+.5*sin(.38*t);
 ray(1509,-73,239+27*breeze,808,54,124,'#dfebfd',.145+.04*breeze);
 ray(1647,10,500,787,16,93,'#e4f4ff',.09);
 door(plates[2],p,false,t);if(cue===4)intrusion(u,p);
 wash('#0a1829',.12+.085*(1-p)+.07*slam);
 if(cue===5){let relight=ramp(u,2.4,3.4);glow(804,735,370,320,'#ffa14f',relight*(.11+.027*flare(t)))}
 air(t,.63,946,435,781,423,true,slam);
 if(cue===3)wash('#000000',1-ramp(u,.01,.69))
}
const wisps=Array.from({length:24},()=>[rand(),rand(),rand()]);
function rooftop(t,u){
 c.drawImage(plates[3],0,0,W,H);
 let hold=cue===7?ramp(u,.1,4.5):0,gust=cue===7?ramp(u,0,2):0;
 let v=t+gust*4.3;
 c.save();
 // Cloud layers soften into the skyline and stop at the church buttress.
 c.beginPath();c.moveTo(270,0);c.lineTo(1672,0);c.lineTo(1672,460);c.lineTo(1230,509);c.lineTo(800,475);c.lineTo(550,501);c.lineTo(226,483);c.lineTo(235,150);c.closePath();c.clip();
 for(let k=0;k<2;k++){
 let tw=1340-k*300,off=(v*(k?10:5.6))%tw;
 c.globalCompositeOperation=k?'multiply':'screen';c.globalAlpha=k?.36:.25;
 for(let i=-1;i<2;i++)c.drawImage(cloud,off+i*tw,-92+sin(t*.072)*31,tw+1,644)
 }
 c.restore();
 let fire=(.72+.15*flare(t)+.095*sin(2.8*t)+.06*sin(t*1.5))*(1-.67*hold);
 glow(1254,501,187,55,'#ff7033',fire*.56);glow(1256,509,42,13,'#ffad54',fire*.96);
 for(let i=0;i<8;i++)glow(1233+i*6,509,4,5+4*sin(t*4+i*19),'#ffa048',fire*(.55+.45*sin(t*5.7+i)));
 c.save();
 for(let [r,k,m] of wisps){
 let p=(r+v*.044)%1,sz=35+316*p;
 let x=1257+270*p**1.35+(k-.5)*p*127+sin(t*.72+7*p)*p*29,y=512-229*p+(m-.5)*43*p;
 c.globalAlpha=.42*ramp(p,0,.1)*(1-ramp(p,.42,1));c.drawImage(smoke,x-sz*.53,y-sz*.47,sz,sz*.91)
 }
 c.restore();
 glow(651+125*sin(.11*t),121,432,302,'#a6d1ec',.079+.032*sin(.32*t));
 let flash=cue===7?sin(min(1,u/1.7)*Math.PI):0;
 glow(68,510,101,167,'#ef963d',max(0,.19+.07*flare(t)-.2*flash));
 glow(305,771,358,257,'#fea357',(.11+.036*flare(t))*(1-.9*flash));
 for(let i=0;i<54;i++){
 let x=(i*397+v*(66+27*(i%3))+gust*290)%W,y=428+(i*137)%462+17*sin(v*.62+i);
 c.globalAlpha=.13+.1*sin(t+i);c.fillStyle='#cad7dd';c.fillRect(x,y,2+i%3+gust*8,1.36)
 }
 c.globalAlpha=1;wash('#020715',hold*.19);
}
const blows=[.08,.82,1.68],snuffs=[.24,1.04,1.89,2.96];
function altar(t,u,last=false){
 
 let fall=last?1:0;
 c.save();
 c.translate(816,894);
 glow(0,0,403,43,'#000000',.8,'source-over');
 function metal(x,y,w,h){
 const g=c.createLinearGradient(x-w/2,y,x+w/2,y);
 ['#21110c','#9e6133','#ffcf86','#693f23','#231410','#b67641'].forEach((v,i)=>g.addColorStop(i/5,v));
 c.fillStyle=g;c.fillRect(x-w/2,y,w,h)
 }
 if(!last){
 c.globalAlpha=.99*(1-fall);
 for(let x of [-204,204]){c.fillStyle='#29150c';c.fillRect(x-11,-86,22,88);c.fillStyle='#7f4927';c.fillRect(x-7,-86,3,86);metal(x,-12,27,7)}
 metal(0,-95,553,9);c.fillStyle='#492511';c.fillRect(-270,-86,540,21);c.fillStyle='#7b482e';c.fillRect(-264,-69,528,2);
 c.globalAlpha=1
 }
 for(let j of (last?[4]:[0,1,2,3,4])){
 let x=[-219,218,-112,105,0][j],age=j===4?(cue===14?u-.22:-1):(cue===9?u-snuffs[j]:-1);
 let lit=1-ramp(age,0,.23),fl=flare(t+j*7),h=[69,58,91,74,95][j];
 c.save();c.translate(x,j===4?-95*(1-fall): -95);
 if(j!==4&&fall===1){c.restore();continue}
 let draft=cue===12?ramp(u,.36,1.6)*(.69+.23*sin(t*6)):cue===13?(1-ramp(u,.05,1.58))*(.69+.23*sin(t*6)):0;
 if(cue===11)for(let at of blows){let z=u-at-.09;if(z>=0)draft+=.64*exp(-6*z)*sin(18*z)}
 let strength=lit*(1+.14*fl)*(1-.44*abs(draft));
 glow(0,-h-69,202,232,'#ff8727',strength*.43);
 glow(0,2,85,10,'#ffb34c',strength*.58);
 c.save();c.globalAlpha=.23+.77*lit;
 metal(0,-6,57,6);metal(0,-12,41,6);metal(0,-44,10,35);metal(0,-28,17,5);metal(0,-48,44,7);
 let wax=c.createLinearGradient(-12,0,12,0);
 ['#8e5633','#fff1be','#d9a871','#744426'].forEach((v,i)=>wax.addColorStop(i/3,v));
 c.fillStyle=wax;c.fillRect(-11,-48-h,22,h);
 c.fillStyle='#ffe3a4';c.beginPath();c.ellipse(0,-48-h,11,3,0,0,TAU);c.fill();
 c.fillStyle='#341608';c.fillRect(-1,-56-h,2,9);c.restore();
 if(j===4)glow(0,21+95*(1-fall),15,29,'#ffa04b',.42*strength*fall);
 c.translate(0,-54-h);
 if(lit>0){
 glow(0,-15,58,69,'#ff9626',.85*strength);
 c.save();c.scale(1,lit*(1+.18*fl-.24*abs(draft)));c.transform(1,0,.72*draft+.16*fl+.68*ramp(age,-.11,.19),1,0,0);
 c.beginPath();c.moveTo(0,-36);c.bezierCurveTo(-22,5,13,13,7,-12);c.quadraticCurveTo(3,-23,0,-36);fill('#ffb336',lit);
 glow(0,-11,10,21,'#fffede',lit);glow(0,-9,7,17,'#ffffff',lit);c.restore()
 }
 if(age>0&&age<2.7)for(let n=0;n<28;n++){
 let z=age-n*.027;if(z<0)continue;
 glow(-32*z+12*sin(z*7+t+n*.08),-65*z,5+10*z,9+13*z,'#ced1da',.08*(1-ramp(z,.15,1.96)))
 }
 c.restore()
 }
 c.restore()
}
function debris(s,k){
 if(s<0||s>2.5)return;
 c.save();c.globalAlpha=.32*exp(-1.6*s);c.drawImage(ash,1200-55*s,144+133*s,478+90*s,223+s*90);
 for(let i=0;i<49;i++){
 let z=s-(i%9)*.023;if(z<0)continue;
 let x=1470+sin(i*73+k)*170,y=173+abs(x-1470)*.61+z*(40+i%7*9)+198*z*z;
 c.globalAlpha=(.48+.2*k)*(1-ramp(z,.44,1.75));c.fillStyle=i%3?'#dbd4bf':'#554d48';c.fillRect(x-46*z+11*sin(i+z*6),y,1+i%4,1+i%5)
 }c.restore()
}
function intrusion(u,p){
 if(!p)return;
 c.save();
 let g=c.createLinearGradient(1472,864,1444,950);g.addColorStop(0,'#fffad6');g.addColorStop(1,'#f7e8be22');
 path([[1470-94*p,866],[1470+94*p,866],[1510,945],[502,945]]);fill(g,.55*p);
 for(let j=0;j<3;j++){
 let z=u-doorOpen()-.95-j*.91;if(z<=0)continue;
 let a=ramp(z,0,.48)*(1-ramp(z,1.2,2.34))*p;
 for(let d of [-1,1]){
 let x=1470+34*d+24*sin(j*3),end=x-386-270*z+90*d+66*cos(5.61*z)*d;
 for(let n=-3;n<=3;n++){path([[x-19+n,865],[x+20+n,865],[end+96+n*10,945],[end-106+n*10,945]]);fill('#060811',.23*a)}
 }
 }c.restore()
}

function candle(t,u){
 let d=cue===9?ramp(u,0,3.9):0;
 let f=flare(t)+.23*sin(24*t),x=816+10*f,y=664+5*sin(7*t);
 c.drawImage(plates[4],0,0,W,H);
 
 wash('#060507',.12+.049*f);
 const spot=c.createRadialGradient(x,y,12,x,y,423);
 spot.addColorStop(0,'#02020430');spot.addColorStop(.41,'#020204a2');spot.addColorStop(1,'#020204fc');wash(spot,d);
 glow(272,302,132,172,'#ff932d',(.21+.079*flare(t+1))*(1-d));
 glow(x,y,485-285*d,430-d*240,'#ff903b',.204+.06*f-.05*d);
 glow(x-5,y-25,207-117*d,176-86*d,'#ffbf58',.163+.069*f-.04*d);
 glow(x,908,318-158*d,108,'#e99236',(.19+.05*f)*(1-.7*d));
 altar(t,u);air(t,.46,x,y,417-d*198,368-d*150)
}
function dawn(t,u){
 const open=0;
 let knock=0,flash=0;
 if(cue===11)blows.forEach((at,k)=>{let z=u-at;if(z>=0){knock+=(.7+.25*k)*exp(-7*z)*sin(41*z);flash+=(.7+.25*k)*exp(-9*z)}});
 c.drawImage(plates[5],0,0,W,H);
 if(cue===11&&u<4.3){
 c.save();aperture();c.clip();for(let side of [-1,1]){
 c.save();c.beginPath();c.rect(side<0?1320:1472,207,side<0?152:156,674);c.clip();
 c.drawImage(plates[5],side*15*knock,5*knock,W,H);c.restore()
 }
 c.fillStyle='#c7e5ff';c.globalAlpha=cap(flash);c.fillRect(1472-7*flash,243,14*flash,626);c.restore();
 ray(1472,447,952,942,6,155,'#accfff',flash*.44);glow(1472,654,176,371,'#b8dcff',flash*.59);
 blows.forEach((at,k)=>debris(u-at,k));
 glow(1472,526,5,287,'#d2efff',abs(knock)*.75)
 }
 let dying=cue===12?ramp(u,.4,3.2):0;
 let cold=cue===12?ramp(u,.4,3.2):0;
 ray(820,159,216,918,22,161,'#90bfff',.089+.02*sin(t*.6));
 glow(845,256,409,363,'#7baae6',.092+.025*sin(t*.29));
 wash('#000511',.108+.39*cold);
 door(plates[5],open,true,t);
 if(cue===12)wash('#000816',.38*cold);
 let tremble=0;
 glow(802+6*flare(t),691,258,253,'#ffa240',(.15+.026*flare(t)+tremble)*(1-dying)*(1-open*.91));
 air(t,.43,846,490,733,450,true,open*.65);
 altar(t,u,true);if(cue===12)wash('#000000',dying)
}
cues.push(['追忆','你听见了吗','收光落黑后按空格。历史短片 89 秒，片尾保持黑场。'],['走秀','海棠花林','后排站定按空格播放《秦淮景》（艺伎齐唱）· 陈其钢，约 1 分 42 秒。'],['谢幕','全员返场','全体上场。候齐后再按空格鞠躬。'],['谢幕','鞠躬致意','全员站定，按下后片名和致谢浮现。'],['退场','花落 · 收光','鞠躬后按下，音乐与画面用 6 秒渐隐。'])
cues.push(['走秀','海棠花林 · 静候','先出场景，不放歌。走秀演员就位后按下一步开始《秦淮景》。']);
const sequence=[-2,-1,...Array.from({length:13},(_,i)=>i),18,14,13,15,16,17];
const nextCue=(i,step=1)=>sequence[sequence.indexOf(i)+step]??i;
const cueNo=i=>sequence.indexOf(i)-1;
cues[14]=['走秀','秦淮景 · 开始音乐','演员就位后启动《秦淮景》，走秀结束再按下一步播放历史短片。'];
cues[13][2]='走秀结束，收到放片口令后按空格。历史短片 89 秒，片尾保持黑场。';
function garden(t,u){
 let v=t-gardenStart,light=(cue===14||cue===18)?0:cue===15?ramp(u,0,3):1;
 c.drawImage(plates[7],0,0,W,H);
 // Slow drifting shafts of light remain behind the actors.
 for(let i=0;i<3;i++){
 const x=470+140*i+56*sin(v*.18+i*2);
 ray(x,-45,x+370+35*cos(.34*v+i),886,6+i*5,43+13*i,'#fff6cf',.056+.036*sin(.43*v+i*2))
 }
 for(let i=0;i<4;i++)ray(468+i*101,0,860+i*131+sin(.32*v+i)*54,865,12,108,'#fbfbeb',.083+.036*sin(v*.26+i));
 glow(626+40*cos(v*.32),122,500,570,'#fff6e4',.11+.13*light+.025*sin(v*.7));
 air(v,.92,803,352,932,578,false,v*.23);
 let windAge=max(0,t-petalStart),sweep=ramp(windAge,0,5.8),gust=sin(Math.PI*sweep);
 glow(540+350*gust,223,760,484,'#ffe9bb',.23*gust);
 for(let i=0;i<112;i++){
 let m=sin(i*587)*.5+.5,p=(i*.61803+v*(.033+.046*m))%1;
 let x=((i*347+v*(35+38*m)+255*sweep*m+46*sin(v*1.3+i)+180)%2020)-150,y=p*1110-77+12*sin(i*.37+v*1.74);
 let s=2+m*m*8+(i%12===0?13:0);
 c.save();c.translate(x,y);c.rotate(i*54+v*(1+m)+sin(v+i));c.scale(s,s*(.12+.88*abs(sin(v*2.1+i*7))));
 c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(-.3,-.84,.83,-.74,1,0);c.quadraticCurveTo(.34,.88,-1,0);fill(['#ffc2b5','#cd2c4c','#f2808e','#fc667e'][i%4],.54+.32*m);
 c.restore()
 }
 if(cue===18)wash('#000',1-ramp(u,0,1.7));
 if(cue===16||cue===17){
 let a=cue===17?1:ramp(u,0,1.8);
 wash('#07101c',a*.59);glow(836,444,818,428,'#170e10',.58*a,'source-over');lettering(363,932,1,a);
 c.save();c.translate(W/2,H/2);let f=min(1,screen.width/(scale*1300),screen.height/(scale*750));c.scale(f,f);
 c.textAlign='center';c.shadowBlur=9;c.shadowColor='black';c.fillStyle='#fff5dc';c.font='bold 50px JinSerif,"Noto Serif CJK SC","Songti SC",SimSun,serif';
 c.globalAlpha=cue===17?1:ramp(u,1,2.3);c.textBaseline='middle';
 Array.from('感谢观看').forEach((ch,i)=>c.fillText(ch,(i-1.5)*81,106));
 for(let sign of [-1,1]){let g=c.createLinearGradient(sign*194,0,sign*373,0);g.addColorStop(0,'#ffe3b3');g.addColorStop(1,'#ffe3b300');c.fillStyle=g;c.fillRect(sign*194,105,sign*179,2)}
 c.restore()
 }
 if(cue===17)wash('#000',ramp(u,0,6))
}
let gardenStart=0,petalStart=Infinity;

function localMedia(url){return url}
const bridgeKeys=[2,5,9],bridgeTimes=[5,5.5,6];
const bridgePlayers=[0,1,2].map(()=>new Audio());
const bridgeGains=[];let activeVoice=-1,automatic=true;
function stopVoice(){
 if(activeVoice<0)return;
 const n=activeVoice,g=bridgeGains[n].gain;
 g.cancelScheduledValues(ac.currentTime);g.setTargetAtTime(0,ac.currentTime,.025);activeVoice=-1;
 bridgePlayers[n].pause();
 musicGain();updatePanel()
}
function narrate(){
 const n=bridgeKeys.indexOf(cue);pendingLine=false;
 if(n<0||!started)return;
 if(n===activeVoice){stopVoice();return}
 const a=bridgePlayers[n],g=bridgeGains[n].gain;
 activeVoice=n;g.cancelScheduledValues(ac.currentTime);g.setValueAtTime(1.03,ac.currentTime);a.currentTime=0;
 a.onended=()=>{if(activeVoice===n){activeVoice=-1;musicGain();updatePanel()}};
 a.play().catch(()=>{if(n===activeVoice){stopVoice();issue='请按 N 重试本段朗读';updatePanel()}});
 musicGain();updatePanel()
}
function autoVoice(){pendingLine=false;automatic=!automatic;if(!automatic)stopVoice();updatePanel()}
const film=document.createElement('video');
film.playsInline=true;film.preload='auto';
const tracks=Array.from({length:10},(v,i)=>{if(i===7)return film;let a=new Audio();a.loop=i!==0;a.preload='auto';return a});
let song=-1,duck=false,issue='',outs=[],started=false;
function route(){
 if(started||!ac)return;
 started=true;
 for(let b of bridgePlayers){let g=ac.createGain();g.gain.value=0;ac.createMediaElementSource(b).connect(g);g.connect(main);bridgeGains.push(g)}
 for(let a of tracks){
 let g=ac.createGain();g.gain.value=0;
 let src=ac.createMediaElementSource(a);src.connect(g);g.connect(main);outs.push(g)
 }
}
function musicGain(){
 if(!ac||!started)return;
 let target=duck&&song!==0&&song!==7?0:song===7?.96:song===8?3.08:song===9?.81:song===0?1.04:cue===6?.008:cue===7?.008:cue===10?.21:cue===11?.18:cue===12?.28:.335;
 if(song!==0&&song!==7)target*=musicLevel;
 if(activeVoice>=0)target*=.51;if(cue===17||cue===12||cue===2)target=0;
 let stamp=ac.currentTime;
 for(let j=0;j<outs.length;j++){
 let g=outs[j].gain;g.cancelScheduledValues(stamp);g.setValueAtTime(g.value,stamp);
 g.linearRampToValueAtTime(j===song?target:0,stamp+(j!==song?(j===4&&song===5?1.1:.12):cue===17?5.95:j===7||song===7||song===8?.09:.75))
 }
}
function playTrack(n){
 let a=tracks[n];issue='';
 a.play().catch(()=>{if(n===song&&a.paused){issue='媒体播放受阻，请在大屏窗口按 R 重试';updatePanel()}})
}
function changeTrack(replay){
 let n=cue===18?-1:cue< -1?-1:cue<0?0:cue<=2?1:cue<=5?2:cue===6?3:cue===7?3:cue<=9?5:cue<=12?6:cue===13?7:cue===14?8:9;
 if(n!==song||replay){if(n!==song)duck=false;
 let old=song;song=n;issue='';
 if(old>=0&&old!==n){if(old===7||old===0||old>n||n<0)tracks[old].pause();else setTimeout(()=>{if(song!==old)tracks[old].pause()},old===4&&n===5?1150:150)}
 if(n===-1)for(let a of tracks)a.pause();if(n>=0){tracks[n].currentTime=0;playTrack(n)}
 }
 musicGain()
}
function filmFrame(){
 if(film.readyState<2||film.ended)return;
 let r=min(screen.width/1920,screen.height/1080);
 c.setTransform(1,0,0,1,0,0);
 c.drawImage(film,(screen.width-r*1920)/2,(screen.height-r*1080)/2,1920*r,1080*r)
}
function duckTrack(){if(song<=0||song===7)return;duck=!duck;musicGain();updatePanel()}

function stageTime(t){
 if(cue===-1&&tracks[0].src&&!issue)return tracks[0].ended?36:tracks[0].currentTime;
 return since(t)
}
const introSubs=[[.8,5.65,'一九三七年十二月十三日'],[6,8.4,'南京沦陷了。'],[8.6,12.65,'侵华日军制造了南京大屠杀。'],[12.8,17.8,'短短六周，三十多万中国同胞遇难。'],[19.9,23.0,'故事要从南京城里的一座教堂说起。'],[23.0,26.85,'一群女学生，和一群秦淮女子，躲进了这里。'],[29.42,32.85,'这就是，金陵十三钗的故事。']];
const bridgeSubs=[[[.42,1.75,'天亮了。'],[1.75,4.49,'她们等来的，却是一阵军靴声。']],[[.84,2.22,'门关上了。'],[2.22,5.19,'他们要带走的，是十三个女学生。']],[[.74,3.39,'那天夜里，她们围坐在一起。'],[3.39,5.62,'烛光，照着每一张脸。']]];
function narrationTitle(){
 let a=null,segments=null;
 if(cue===-1){a=tracks[0];segments=introSubs}
 else if(activeVoice>=0){a=bridgePlayers[activeVoice];segments=bridgeSubs[activeVoice]}
 if(!a||a.paused||a.ended||!on||black)return;
 let t=a.currentTime,seg=segments.find(([start,end])=>t>=start&&t<end);if(!seg)return;
 c.save();c.setTransform(1,0,0,1,0,0);
 const size=Math.max(18,Math.min(screen.width/28,screen.height*.055)),margin=screen.height*.025;
 c.font='bold '+size+'px JinSerif,"Noto Serif CJK SC","Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
 let w=Math.min(screen.width*.94,c.measureText(seg[2]).width+size*1.8),h=size*1.65;
 c.fillStyle='rgba(0,0,0,.78)';c.fillRect((screen.width-w)/2,margin,w,h);
 c.shadowColor='#000';c.shadowBlur=5;c.fillStyle='#fff5e1';c.fillText(seg[2],screen.width/2,margin+h/2,screen.width*.9);c.restore();
}
function render(t){
 if(!ready)return;
 let u=stageTime(t);
 c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,screen.width,screen.height);
 c.save();c.setTransform(scale,0,0,scale,dx,dy);c.beginPath();c.rect(0,0,W,H);c.clip();
 if(cue===11||cue===5||cue===2){
 let j=0;for(let at of (cue===11?blows:[cue===5?.77:.02])){
 let z=u-at;if(z>=0)j+=(cue===2?1.6:1)*exp(-8*z)*sin(z*49)}
 let m=1+.021*abs(j);c.translate(836+5*j,470+8*j);c.scale(m,m);c.translate(-836,-470)
 }
 if(cue===2&&u<1.1){
 let a=exp(-4*u);c.translate(836+sin(49*u)*3*a,470+cos(36*u)*4*a);c.scale(1+.012*a,1+.012*a);c.translate(-836,-470)
 }
 if(cue===13){filmFrame()}else if(cue>=14)garden(t,u);else if(cue===-2){}else if(cue===-1)opening(u);else if(cue<=2)dusk(t,u);else if(cue<=5)morning(t,u);else if(cue<=7)rooftop(t,u);else if(cue<=9)candle(t,u);else dawn(t,u);
 c.restore();
 if(previous&&u<span){
 c.globalAlpha=1-ramp(u,0,span);c.drawImage(previous,0,0,screen.width,screen.height);c.globalAlpha=1
 }else previous=null;
 narrationTitle();
 let opacity=ramp(t-mutedAt,0,.44);
 c.globalAlpha=black?opacity:1-opacity;c.fillStyle='#000';c.fillRect(0,0,screen.width,screen.height);c.globalAlpha=1;
}
// Optional local sound effects. No recordings or network dependencies.
let fxBus,fxLevel=.88,musicLevel=1,ac,main,bed,fx,noise,on=true,volume=.69;
// 枪声素材： craigsmith 《S20-01 Japanese rifle shot; birds.wav》，来自 freesound.org/people/craigsmith/sounds/675660，CC0 公有领域。
let gunBuffer,gunOffset=0,gunLen=.9,gunReady;
const GUN_AT=[.12,.64,1.16];
const doorOpen=()=>GUN_AT[GUN_AT.length-1]+gunLen+2;
async function loadGun(){
 if(gunBuffer||gunReady)return gunReady;
 gunReady=(async()=>{
  try{
   const holder=document.getElementById('offline-gunshot.mp3');if(!holder)return false;
   const b64=holder.textContent.replace(/\s+/g,'');let bytes;
   if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(b64);
   else{const raw=atob(b64);bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)}
   const buf=await ac.decodeAudioData(bytes.buffer),d=buf.getChannelData(0),sr=buf.sampleRate,frame=1024,env=[];
   for(let i=0;i+frame<d.length;i+=frame){let m=0;for(let k=0;k<frame;k++){const v=Math.abs(d[i+k]);if(v>m)m=v}env.push(m)}
   let pf=0;for(let i=1;i<env.length;i++)if(env[i]>env[pf])pf=i;
   const top=env[pf]||1;let a=pf,b=pf;
   while(a>0&&env[a-1]>top*.06)a--;
   const cap=pf+Math.round(sr*1.5/frame);while(b<env.length-1&&b<cap&&env[b+1]>top*.045)b++;
   gunOffset=Math.max(0,(a*frame-.03*sr)/sr);
   gunLen=Math.max(.45,Math.min(1.6,(b-a+1)*frame/sr));
   gunBuffer=buf;holder.remove();return true
  }catch(e){console.warn('枪声素材解码失败，改用合成枪声',e);return false}
 })();
 return gunReady
}
function audioStart(){
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return false;
 if(!ac){
 ac=new AC();
 main=ac.createGain();main.gain.value=0;
 const limit=ac.createDynamicsCompressor();limit.threshold.value=-5;limit.knee.value=6;limit.ratio.value=12;limit.attack.value=.002;limit.release.value=.19;main.connect(limit);limit.connect(ac.destination);
 noise=ac.createBuffer(1,ac.sampleRate*5,ac.sampleRate);
 let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 let wind=ac.createBufferSource();wind.buffer=noise;wind.loop=true;
 let windFilter=ac.createBiquadFilter();windFilter.type='bandpass';windFilter.frequency.value=379;windFilter.Q.value=.85;
 let lfo=ac.createOscillator(),range=ac.createGain();lfo.frequency.value=.108;range.gain.value=132;lfo.connect(range);range.connect(windFilter.frequency);lfo.start();
 bed=ac.createGain();bed.gain.value=0;wind.connect(windFilter);windFilter.connect(bed);fxBus=ac.createGain();fxBus.connect(main);bed.connect(fxBus);wind.start();
 }
 loadGun();ac.resume().catch(()=>{});return true
}
function levels(){
 if(!ac)return;
 main.gain.setTargetAtTime(on&&!black?volume:0,ac.currentTime,.045);
 fxBus.gain.setTargetAtTime(fxLevel,ac.currentTime,.02);bed.gain.setTargetAtTime((cue===6||cue===7)?.003:0,ac.currentTime,.7)
}
function toggleSound(){
 if(!audioStart())return;on=!on;levels();updatePanel()
}
function sounds(index,play){
 if(!ac)return;
 let t=ac.currentTime;
 if(fx){let old=fx;old.gain.setTargetAtTime(0,t,.009);setTimeout(()=>old.disconnect(),95);fx=null}
 levels();if(!on||!play||black||index===-2||index===3||index===13)return;
 fx=ac.createGain();fx.connect(fxBus);
 const ir=ac.createBuffer(1,floor(ac.sampleRate*2.35),ac.sampleRate),data=ir.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*exp(-3.45*i/ac.sampleRate);
 const rev=ac.createConvolver(),send=ac.createGain();rev.buffer=ir;send.gain.value=.39;rev.connect(send);send.connect(fx);
 function emit(at,len,hz,endHz,amp,isNoise=false,attack=.004,q=1){
 let start=t+at,g=ac.createGain(),src=isNoise?ac.createBufferSource():ac.createOscillator(),o=src;
 if(isNoise){src.buffer=noise;let f=ac.createBiquadFilter();f.type='bandpass';f.Q.value=q;src.connect(f);o=f}
 o.frequency.setValueAtTime(hz,start);o.frequency.exponentialRampToValueAtTime(endHz,start+len);
 g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(amp,start+attack);g.gain.exponentialRampToValueAtTime(.0001,start+len);
 o.connect(g);g.connect(fx);g.connect(rev);src.start(start);src.stop(start+len+.04)
 }
 function hit(at,size,rate){
 emit(at,.61,108*rate,73*rate,.57*size);emit(at,.29,196*rate,159*rate,.24*size);
 emit(at,.18,350*rate,245*rate,.11*size);emit(at,.17,970*rate,269*rate,.69*size,true);
 emit(at+.011,.076,2450,730,.29*size,true);emit(at+.106,.25,190,116,.075*size)
 }
 function wood(at,a){
 emit(at,.68,1010,430,.21*a,true,.053,4);emit(at+.12,.84,206,337,.57*a,true,.13,9);
 for(let k=0;k<8;k++)emit(at+.14+.052*k+.002*k*k,.084,421-k*21,319-k*12,.105*a,true,.006,3)
 }
 function gunFire(){
 const scale=[1,1.05,.97];
 GUN_AT.forEach((at,i)=>{
  if(!gunBuffer){shot(at,scale[i]);return}
  const s=ac.createBufferSource(),g=ac.createGain(),start=t+at,amp=scale[i];
  s.buffer=gunBuffer;s.playbackRate.value=1+(i-1)*.012;
  g.gain.setValueAtTime(amp,start);g.gain.setValueAtTime(amp,start+Math.max(.05,gunLen*0.72));g.gain.linearRampToValueAtTime(0,start+gunLen);
  s.connect(g);g.connect(fx);g.connect(rev);s.start(start,gunOffset,gunLen)
 })
 }
 function shot(at,a=1){
 emit(at,.05,6800,1100,3.1*a,true,.0006,.35);emit(at,.2,3400,700,2.35*a,true,.0009,.7);
 emit(at,.52,1500,340,1.55*a,true,.003,1.15);emit(at,.66,230,68,1.15*a,false,.002);
 emit(at+.04,.86,760,190,1.02*a,true,.02,.7);emit(at+.18,1.2,150,58,.4*a,true,.05,.6);
 emit(at+.3,1.05,132,52,.3*a,false,.06)
 }
 if(index===-1){
 for(let at of [.36,19.5,28.85])for(let [f,a] of [[146.83,.178],[294,.081],[351,.039],[441,.028],[596,.017],[807,.012]])emit(at,at>28?5.7:7.2,f,f*.997,a,false,.034);
 for(let at of [5.3,12.1]){emit(at,3.5,135,48,.58,true,.19);emit(at,3.5,78,38,.105,false,.13);emit(at,2,345,118,.32,true,.13)}
 }
 if(index===1){hit(.01,.18,1.52);wood(.17,.91)}
 if(index===2){emit(.02,3.7,110,43,1.97,true,.17,.9);emit(.03,2.2,65,39,.45,false,.047);emit(.024,1.46,430,79,.61,true,.048);emit(.35,2.8,119,62,.72,true,.22)}
 if(index===4){gunFire();const d=doorOpen();hit(d-.14,.46,1.4);wood(d,1.3);for(let i=0;i<5;i++){let j=d+1.02+i*.56;emit(j+.084,.146,1730,701,.44,true,.005);emit(j,.23,117,52,.18+i*.048);hit(j,.36+i*.082,1.16+.08*(i%2));emit(j+.071,.14,1430,560,.21,true)}}
 if(index===5){wood(.03,.43);hit(.77,.8,.78);hit(.88,.28,1.61)}
 if(index===7)emit(.01,3.4,385,755,.003,true,.6);
  function pound(at,k){
 let power=[.65,.83,1.09][k],rate=1.06-.06*k;
 for(let [delay,g] of [[0,1],[.061,.17],[.122,.099],[.216,.064]]){
 let a=at+delay,b=g*power;
 emit(a,.105,1890,462,1.18*b,true,.0014,.62);
 emit(a,.048,3630,1670,.43*b,true,.001);
 emit(a,.32,142*rate,65*rate,.59*b,false,.003);
 for(let [freq,len,v] of [[91,.85,.38],[146,.53,.34],[219,.41,.25],[356,.22,.16],[618,.16,.079]])
 emit(a+.005,len,freq*rate,freq*rate*.973,b*v,false,.004)
 }
 for(let n=0;n<4;n++){
 let when=at+.048+n*.032+.005*n*n,amp=.28*power/(1+n);
 emit(when,.076,2890,1360,amp,true,.002,2);
 emit(when,.14,1175,1146,amp*.24)
 }
 emit(at+.031,1.38,225,87,.81*power,true,.029,1.5)
 }
 if(index===11)blows.forEach(pound);
 if(index===9)for(let at of snuffs){emit(at,.54,1622,450,.28,true,.055,.65);emit(at+.07,.32,502,178,.19,true,.035)}
 if(index===6||index===7)for(let i=0;i<3;i++)emit(.1+i*.39,4.4+i,240+81*i,720-61*i,.003,true,1.2+i*.2,3);
 if(index===41){
 for(let i=0;i<21;i++)emit(.01+i*.135,.078,3220,680,.105,true,.002);
 }if(index===42){for(let [f,v] of [[174,.107],[348,.061],[419,.031],[519,.034],[731,.028],[960,.017]])emit(.01,6.8,f,f*.999,v,false,.022);
 }if(index===43){for(let i=0;i<14;i++)emit(.01+i*.174,.23,1080,277,.26-i*.009,true,.039,.56)
 }

}
const now=()=>performance.now()/1000;
let holdSpeech=false,pendingLine=false;
let panel=null,lastMove=-1,filmTick=-1;
function filmSounds(){
if(cue!==13||film.seeking||film.readyState<2)return;
const z=film.currentTime;
for(let [at,code] of [[25.1,41],[65.14,42],[69.7,43]])if(filmTick<at&&z>=at&&z-at<.7&&!black)sounds(code,true);
filmTick=z
}
function jump(i,replay=false,manual=true){
 if(!ready||i< -2||i>=cues.length||(!replay&&cue===i))return;
 let stamp=now();
 if(!replay&&i>cue&&(stamp-lastMove<.26||(cue===11&&since(stamp)<1.97)))return;
 const k=section(i);
 if(i!==-2&&!done.has(k)){
 waiting=k;ensure(k);return
 }
 waiting=null;
 lastMove=stamp;
 let old=cue;stopVoice();
 span=0;previous=null;
 if(!black){
 if(i===13||i===14||i===18||i===-2)span=0;else if(i===0&&old<0)span=1.55;else if(i===6||i===8||i===10)span=1.84;
 else if(abs(old-i)>1||old>i)span=.65;
 if(span){previous=layer(screen.width,screen.height);previous.getContext('2d').drawImage(screen,0,0)}
 }
 if(black){mutedAt=stamp;black=false}
 filmTick=-1;cue=i;if(phone)el('choose').value=i;began=stamp;
 if(i>=0&&i<=12&&!manual&&old>i){began-=6;previous=null}
 if(cue===18||(cue===14&&old!==18)||(cue===15&&old!==14)){gardenStart=stamp;petalStart=Infinity}
 if(cue===15)petalStart=stamp;
 if(audioStart())route();changeTrack(replay);sounds(i,manual||i>old);pendingLine=automatic&&holdSpeech&&(i===2||i===5)&&(manual||i>old);
 if(!pendingLine&&automatic&&bridgeKeys.includes(i)&&(manual||i>old))narrate();updatePanel()
}
function dim(){black=!black;if(black)sounds(-2,false);mutedAt=now();levels();updatePanel()}
async function full(){
 try{
 const el=document.documentElement;
 if(document.fullscreenElement||document.webkitFullscreenElement)await(document.exitFullscreen||document.webkitExitFullscreen).call(document);
 else await(el.requestFullscreen||el.webkitRequestFullscreen).call(el)
 }catch{}
}
function setFit(){fit=!fit;resize();updatePanel()}
function key(e){
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 let k=e.key.toLowerCase(),act;
 if(e.target?.type==='range'&&k.startsWith('arrow'))return;
 if(k==='tab')return;
 if(['arrowright','arrowdown','pagedown',' ','enter'].includes(k))act=()=>jump(nextCue(cue),false,false);
 else if(['arrowleft','arrowup','pageup','backspace'].includes(k))act=()=>jump(nextCue(cue,-1),false,false);
 else if(k==='home')act=()=>jump(-2,true);
 else if(k==='end')act=()=>jump(17,true);
 else if(k==='7')act=()=>jump(13,true);
 else if(k==='8')act=()=>jump(18,true);
 else if(k==='9')act=()=>jump(15,true);
 else if(k==='n')act=narrate;else if(k==='a')act=autoVoice;else if(k==='v')act=duckTrack;
 else if(k==='b'||k==='.'||k==='0')act=dim;
 else if(k==='m')act=toggleSound;
 else if(k==='f')act=full;
 else if(k==='c')act=setFit;
 else if(k==='p')act=showPanel;
 else if(k==='r')act=()=>jump(cue,true);
 else if(/^[1-6]$/.test(k))act=()=>jump([0,3,6,7,8,10][Number(k)-1],true);
 if(act){e.preventDefault();if(!e.repeat)act()}
}
const pad=n=>String(n).padStart(2,'0');
const pEl=id=>panel.document.getElementById(id);
function updatePanel(){promptM?.();if(panel&&!panel.closed)promptP?.();syncM?.();if(panel&&!panel.closed)syncP?.();
 if(!panel||panel.closed)return;
 try{
 pEl('title').textContent=(cue<0?"":pad(cueNo(cue)))+'   '+cues[cue][1];
 pEl('following').textContent=cue!==17?'下一步  ·  '+cues[nextCue(cue)][1]:'已到尾声';
 pEl('hint').textContent='';
 pEl('next').disabled=cue===17;pEl('back').disabled=cue===-2;
 pEl('mute').textContent=on?'总声已开  M':'总声已关  M';
 pEl('mute').className=on?'lit':'';
 pEl('narrate').disabled=!bridgeKeys.includes(cue);
 pEl('narrate').textContent=activeVoice>=0?'停止幕间旁白 N':pendingLine?'播放旁白 N':'重读幕间旁白 N';
 pEl('autoVoice').textContent=automatic?'幕间自动朗读 A':'幕间手动朗读 A';
 pEl('music').textContent=duck?'恢复配乐 V':'本场静音 V';
 pEl('music').disabled=song<=0||song===7;pEl('music').className=duck?'lit':'';
 pEl('vol').value=volume*100;
 pEl('dim').textContent=black?'恢复画面  B':'临时黑场  B';
 pEl('dim').className=black?'lit':'';
 pEl('size').textContent=fit?'切换铺满 C':'完整显示 C';
 for(let i=-2;i<cues.length;i++)pEl('step'+i).className=cue===i?'current':'';
 pEl('step'+cue).scrollIntoView({block:'nearest'});
 }catch{panel=null}
}
function showPanel(){
 if(panel&&!panel.closed){panel.focus();return}
 panel=window.open('','_blank','popup=yes,width=1040,height=900,resizable=yes');
 if(!panel)return;
 let d=panel.document;d.open();d.write(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>金陵十三钗 · 后台控屏</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:#101417;color:#f6f2ea;font:14px/1.55 system-ui,"PingFang SC",sans-serif;color-scheme:dark}header{height:64px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #313a3e;padding:0 22px}b{font-size:20px;font-family:Songti SC,serif;letter-spacing:.09em}small{color:#adb9c0;font-size:13px}main{display:grid;grid-template-columns:minmax(270px,36%) 1fr;height:calc(100vh - 64px)}nav{overflow:auto;padding:12px;border-right:1px solid #313a3e}section{padding:19px 24px;overflow:auto}button{font:inherit;background:#243036;color:#f5f4ed;cursor:pointer;padding:10px 12px;border-radius:5px;border:none}button:hover{background:#334149}button:disabled{opacity:.38}nav button{background:none;color:#dce3e6;display:grid;align-items:center;grid-template-columns:28px 69px 1fr;text-align:left;padding:10px 7px;width:100%;font-size:13px}nav button span{font:12px monospace;color:#84969e}nav button i{font-size:12px;font-style:normal;color:#99acb5}nav button.current{background:#3d3326;color:#ffdeb0}nav button.current span,nav button.current i{color:#e9bd84}canvas{width:100%;display:block;background:black;aspect-ratio:16/9;border-radius:4px}h2{font:600 19px/1.25 system-ui;margin:0 0 14px}h3{margin:16px 0 4px;font-size:16px;color:#efce99}p{margin:0 0 15px;min-height:42px;color:#dae1e5}.row{display:flex;gap:7px;align-items:center;margin-top:10px}.row button{flex:1;white-space:nowrap;padding:10px 5px}.row #next{background:#eac28c;color:#21180d;font-weight:600;flex:2}.row .lit{color:#ffda9d;background:#57442e}input{width:28%;accent-color:#d5ae72}footer{color:#9baab0;font-size:12px;margin-top:13px}time{font:16px monospace;color:#e6c99d;float:right}
 @media(max-width:700px){main{display:flex;flex-direction:column}nav{order:2;min-height:220px}section{flex-shrink:0;padding:12px}canvas{max-height:24vh;object-fit:contain}header small{display:none}body{font-size:13px}main{overflow:auto}}
 </style>
 <header><b>金陵十三钗</b><small>后台控屏　·　仅在扩展屏模式下使用此窗口</small></header>
 <main><nav>${sequence.map(i=>{let v=cues[i];return '<button id="step'+i+'"><span>'+(i<0?"·":pad(cueNo(i)))+'</span><i>'+v[0]+'</i>'+v[1]+'</button>'}).join('')}</nav>
 <section><time id="clock">00:00</time><h2 id="title"></h2><canvas width="640" height="360" id="live"></canvas>
 <h3 id="following"></h3><p id="hint"></p>
 <div class="row"><button id="back">上一步 ←</button><button id="again">重放 R</button><button id="next">下一步　空格</button></div>
 <div class="row"><button id="dim"></button><button id="size"></button><button id="mute"></button><input id="vol" aria-label="音量" type="range" min="0" max="100"></div>
 <div class="row"><button id="music"></button><button id="movie">短片 7</button><button id="walk">走秀 8</button><button id="bow">返场 9</button></div><div class="row"><button id="narrate"></button><button id="autoVoice"></button></div><footer>Home 回到候场　·　数字 1–6 跳转场次　·　双击大屏画面全屏　·　7 短片　8 走秀　9 返场</footer>
 </section></main></html>`);d.close();
 for(let i=-2;i<cues.length;i++)pEl('step'+i).onclick=()=>jump(i,true);
 pEl('back').onclick=()=>jump(nextCue(cue,-1),false,false);pEl('next').onclick=()=>jump(nextCue(cue),false,false);
 pEl('again').onclick=()=>jump(cue,true);pEl('mute').onclick=toggleSound;
 pEl('dim').onclick=dim;pEl('size').onclick=setFit;
 pEl('music').onclick=duckTrack;pEl('movie').onclick=()=>jump(13,true);pEl('walk').onclick=()=>jump(18,true);pEl('bow').onclick=()=>jump(15,true);
 pEl('narrate').onclick=narrate;pEl('autoVoice').onclick=autoVoice;pEl('vol').oninput=e=>{volume=Number(e.target.value)/100;levels()};
 pEl('vol').onchange=e=>e.target.blur();
 promptP=guide(d,pEl('back').parentNode,false);syncP=mixUI(d,pEl('vol').parentNode);d.addEventListener('keydown',key);updatePanel();mirror()
}
function mirror(){
 if(!panel||panel.closed)return;
 try{
 promptP?.();let s=floor(stageTime(now()));pEl('clock').textContent=pad(floor(s/60))+':'+pad(s%60);
 if(cue===-1){pEl('hint').textContent=s<36?'序幕剩余 '+(36-s)+' 秒。结束后自动保持黑场。按空格可跳过。':'序幕已结束。等演员就位，按空格淡入教堂。'}
 if(cue===11&&s>=2)pEl('hint').textContent='';if(cue===11&&s<2)pEl('hint').textContent='叩门进行中 · '+blows.filter(x=>x<=since(now())).length+' / 3　等三声叩门结束再按空格。';if(cue===13)pEl('hint').textContent=film.ended?'短片已结束。等演员就位，空格进入全员返场。':'短片剩余 '+Math.ceil(89-film.currentTime)+' 秒，播完保持黑场。';
 if(cue===18)pEl('hint').textContent='花林已亮 · 暂无音乐，演员就位后按下一步播放《秦淮景》。';
 if(cue===14){let a=tracks[8],v=floor(a.currentTime);pEl('hint').textContent='《秦淮景》艺伎齐唱 · 陈其钢　'+pad(floor(v/60))+':'+pad(v%60)+' / 01:42　循环播放，空格切历史短片'}
 if(cue===10)pEl('hint').textContent='《秦淮景》现场唱时按 V 收掉配乐，唱完再按 V。按空格叩门。';
 if(activeVoice<0&&bridgeKeys.includes(cue))pEl('hint').textContent='';if(activeVoice>=0)pEl('hint').textContent='幕间旁白还剩 '+Math.max(0,bridgeTimes[activeVoice]-bridgePlayers[activeVoice].currentTime).toFixed(1)+' 秒　·　N 停止　·　空格切换并结束朗读';
 if(issue)pEl('hint').textContent=issue;
 if(waiting!==null)pEl('hint').textContent=done.has(waiting)?'素材已就绪，请再次切换':failed.has(waiting)?'下载失败，请再次切换重试':'正在加载目标场景，请稍后再次切换';
 pEl('clock').title=info.textContent;
 pEl('clock').textContent+=' · '+(done.size===10?'已载齐':Math.floor(bar.value)+'%');
 pEl('live').getContext('2d').drawImage(screen,0,0,640,360)
 }catch{panel=null}
}
function phoneTick(){
 if(!phone)return;promptM?.();
 const t=floor(stageTime(now())),tm=v=>pad(floor(v/60))+':'+pad(floor(v%60));
 const say=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text};
 say('timer',tm(t));say('scene',cues[cue][0]+' · '+cues[cue][1]);
 let msg='';
 if(cue===-1)msg=t>=36?'序幕结束，等待演员就位。':'序幕还剩 '+(36-t)+' 秒，结束后保持黑场。';
 if(cue===11&&t<2)msg='叩门 '+blows.filter(x=>x<=since(now())).length+' / 3 · 等三声叩门结束再切换';if(cue===13)msg=film.ended?'短片已结束，点击下一步进入全员返场。':'历史短片　'+tm(film.currentTime)+' / 01:29';
 if(cue===18)msg='花林已亮 · 暂无音乐，演员就位后点下一步播放《秦淮景》。';
 if(cue===14)msg='《秦淮景》艺伎齐唱　'+tm(tracks[8].currentTime)+' / 01:42　下一步播放历史短片';
 if(cue===10)msg='现场演唱时关闭配乐，唱完恢复配乐，再点下一步叩门。';
 if(activeVoice>=0)msg='幕间旁白播放中，点击下一步会中断朗读。';
 if(waiting!==null)msg=done.has(waiting)?'目标已加载，请再次选择。':failed.has(waiting)?'下载失败，点击重试。':'目标场景正在下载，完成后请再次选择。';
 say('notice',issue? '播放受阻，请点击重放。':msg);
 for(let [id,state,a,b] of [['silent',!on,'恢复声音','总静音'],['dark',black,'恢复画面','临时黑场'],['bgm',duck,'恢复配乐','关闭配乐'],['auto',automatic,'自动旁白','手动旁白'],['voice',activeVoice>=0,'停止旁白',pendingLine?'播放旁白':'重读旁白']]){
 say(id,state?a:b);el(id).classList.toggle('active',state)}
 el('bgm').disabled=song<=0||song===7;el('voice').disabled=!bridgeKeys.includes(cue);el('prev').disabled=cue===-2;el('forward').disabled=cue===17;
}
const book=[
 ['开演口令','主持人退场，灯光就绪','收到开演口令，启动 36 秒序幕','不要在报幕时提前播放。'],
 ['序幕结束','片名淡出，画面全黑','书娟和三名女学生按住木板时切入','第一句是女学生甲「别让她们下来」。'],
 ['胖春花 · 画外','「别推别推，把人家孩子的手夹了。」','一句说完，木板被掀开、玉墨上来时按','玉墨「把板子掀开一条缝」那段已删。'],
 ['胖春花','「都少说一句。外头要是进人，咱们是死在一块儿的。」','「一块儿的」说完就按，触发远处闷响','闷响后直接灯暗，玉墨「进去了」已删。'],
 ['换场 · 看动作','远处闷响，所有人定住','灯暗后按，进入第二天开场','这一步不出声，直接切天亮院门。'],
 ['门前的空档','天光亮起，院门还关着','灯亮、演员站定后再按下一步','下一次按：先三声枪响，静两秒再开门。'],
 ['日军军官','「不来，这间屋子，就没有了。」','三声枪响、静两秒才开门，等最后一名士兵走出院门再按','门关后还有对话。避免旁白抢词，可提前切手动。'],
 ['孟书娟','「说什么都没用。」','等灯暗、二楼平台就位，再切到天台','红菱「他数错了」、怡春「他数对了」已删，前面不要切。'],
 ['玉墨 · 天台','「书娟，你听着。（很慢）我替你们去。」','书娟问「活着出去？去哪儿？」后，玉墨答「我们去」就按','玉墨后面的大段话与「全场静止」说明已删。'],
 ['约翰','「定了就别再商量。时间不够，我去找衣服。」','等灯暗、长桌就位，众人围坐时按','乔治说「我去」时继续站着。'],
 ['玉墨','「我想说，我们不是天生就低人一等的。这句话，说一次就够了。」','等「说一次就够了」说完，按一下熄四支烛','中间有停顿，等她把后半句说完。'],
 ['换场 · 看动作','只剩一支烛光','玉墨站到镜前，开始梳头时按','下一句是书娟「玉墨姐姐。这个给你。」'],
 ['全体合唱 · 最后一句','「细细呀道道来，唱给诸公听呀。」','最后一个「呀」收音时按一次，自动叩三声','玉墨说「我们唱一遍吧」时可按 V 关闭配乐。唱完再按 V 恢复。'],
 ['换场 · 看动作','三下叩门，歌声停住','三声叩门后，全员收光落黑时按','原「来了」「站好」「躲进地窖」等尾声台词已删。'],
 ['收光结束','舞台全黑','按下一步亮花林，先不播放音乐','走秀演员就位后再按下一步。'],
 ['短片结束','等片尾完全落黑','收到全员返场口令时按下一步','不要在最后一帧字幕出现时抢切。'],
 ['走秀结束','最后一组走完','收到放片口令时按下一步','走秀音乐会循环，跟现场走位。'],
 ['全员返场','最后一位演员到位，全体面向观众','领队发出鞠躬口令时按','片名和致谢会一起浮现。'],
 ['鞠躬结束','全体鞠躬后起身','收到退场口令时按，声画渐隐 6 秒','只按一次，等待收光。'],
 ['演出结束','保持黑场','不用再按下一步','确认结束后可用 Home 复位。'],
 ['花林静候','花林场景已亮，音乐尚未开始','走秀演员站定后按下一步播放《秦淮景》','本步保持静音。']
];
function guide(doc,anchor,small){
 const style=doc.createElement('style');
 style.textContent=`
 .promptBox{background:#17262a;color:#e6eeee;border:1px solid #345055;border-left:4px solid #8dd2c0;border-radius:7px;padding:12px 15px;margin:10px 0;font:14px/1.48 system-ui,sans-serif;text-align:left}
 .promptBox .who{display:flex;justify-content:space-between;gap:8px;color:#a5dcce;font-weight:650;flex-wrap:wrap}
 .promptBox .words{font-size:clamp(19px,2.25vw,27px);font-weight:650;color:#fff;line-height:1.42;margin:7px 0;letter-spacing:.015em}
 .promptBox .go{color:#ffda9f;font-size:17px;font-weight:650;border-top:1px solid #ffffff20;padding-top:7px}
 .promptBox .note{color:#becdce;margin-top:4px}
 .promptBox .dest{font-size:13px;color:#d0e3e1}
 .mobile .promptBox{padding:9px 10px;margin:6px 0 10px;font-size:12px}
 .mobile .promptBox .words{font-size:17px;margin:5px 0}
 .mobile .promptBox .go{font-size:15px}
 .mobile #notice{min-height:0;margin:4px 0;line-height:1.35}
 `+(small?'':`section{padding:12px 16px}section #live{width:100%;height:min(20vh,190px);object-fit:contain}section h2{margin-bottom:7px}section #following{display:none}section #hint{min-height:0;margin:5px 0;color:#b9d4de}section .row{margin-top:6px}section .row button{padding:8px 4px}@media(max-height:740px){header{height:40px}main{height:calc(100vh - 40px)}section #live{height:14vh}.promptBox{padding:8px 10px}.promptBox .words{font-size:20px}}`);
 if(doc!==document&&doc.head.appendChild)doc.head.appendChild(document.getElementById('typeface').cloneNode(true));
 style.textContent+='.promptBox .words{font-family:JinSerif,"Songti SC",SimSun,serif;font-weight:700;letter-spacing:.035em}#deck h2,section h2{font-family:JinSerif,"Songti SC",SimSun,serif;font-weight:700}';
 doc.head.append(style);
 const box=doc.createElement('div');box.className='promptBox';
 box.innerHTML='<div class="who"><span></span><span class="dest"></span></div><div class="words"></div><div class="go"></div><div class="note"></div>';
 anchor.before(box);
 const [who,dest,words,go,note]=box.querySelectorAll('span,.words,.go,.note');
 let last='';
 return ()=>{
 let [actor,line,how,tip]=book[cue+2],next=nextCue(cue);
 let mark=next<0?'序幕':cue===17?'结束':pad(cueNo(next))+' '+cues[next][1];
 let elapsed=stageTime(now());
 let status=black?'临时黑场中 · 先恢复画面':cue===17?(elapsed<6?'收光中，等待全黑':'已结束'):cue===11&&elapsed<1.97?'叩门中 · 请等三声结束':cue===13&&!film.ended?'短片播放中 · 等片尾黑场':cue===-1&&elapsed<36?'序幕播放中 · 等片名淡出':activeVoice>=0?'旁白播放中 · 等朗读结束':'';
 if(pendingLine&&!black)status=(cue===2?'闷响之后（灯暗）':'书娟说完「说什么都没用」')+(small?'，点「播放旁白」':'，按 N 播放旁白');
 if(waiting!==null&&!done.has(waiting))status=failed.has(waiting)?'加载失败 · 重新选择该场重试':'正在加载 · 就绪后再切换';
 if(issue)status=small?'播放受阻 · 点重放':issue;
 let id=cue+' '+status;if(id===last)return;last=id;
 who.textContent=actor;dest.textContent=cue===17?'结束':'下一步 → '+mark;words.textContent=line;
 if(box.style)box.style.borderLeftColor=status?'#e2b578':'#8dd2c0';go.textContent=status||(cue===17?'保持黑场':(small?'点「下一步」 · ':'空格 · ')+how);
 note.textContent=status&&cue!==19?how+'。'+tip:tip;
 }
}
let promptP,promptM;

function mixUI(doc,host){
 const row=doc.createElement('div');row.style='display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0;font-size:13px';
 for(let [title,value,apply] of [['配乐',musicLevel,v=>{musicLevel=v;musicGain()}],['音效',fxLevel,v=>{fxLevel=v;levels()}]]){
 let label=doc.createElement('span'),slider=doc.createElement('input');slider.type='range';slider.style.width='85px';slider.max=100;slider.value=value*100;slider.setAttribute('aria-label',title);
 slider.oninput=()=>{label.textContent=title+' '+slider.value+'%';apply(slider.value/100)};slider.onchange=()=>slider.blur();label.textContent=title+' '+slider.value+'%';row.append(label,slider)
 }
 const label=doc.createElement('label'),check=doc.createElement('input');check.type='checkbox';check.style='width:16px;height:16px;vertical-align:middle;margin:0 6px 0 0';check.checked=holdSpeech;
 label.style='display:block;font-size:13px;color:#d5e9e2;width:100%;margin:3px 0 0;cursor:pointer';
 label.append(check,'自动旁白时，03、05 等台词结束后手动播放');
 check.onchange=()=>{holdSpeech=check.checked;check.blur();updatePanel()};
 const test=doc.createElement('button');test.textContent='候场试叩';test.onclick=()=>{if(cue===-2&&audioStart()){route();sounds(11,true)}test.blur()};row.append(test,label);host.after(row);
 const sync=()=>{test.disabled=cue!==-2||black||!on};sync();return sync
}
let syncP,syncM;
function bindPhone(){
 promptM=guide(document,el('choose'),true);syncM=mixUI(document,el('gain').parentNode);const list=el('choose');
 for(let i of sequence)list.add(new Option((i<0?'':pad(cueNo(i))+'　')+cues[i][0]+' · '+cues[i][1],i));
 list.onchange=()=>{jump(+list.value,true);list.value=cue};
 document.querySelectorAll('[data-cue]').forEach(b=>b.onclick=()=>jump(+b.dataset.cue,true));
 for(let [id,fn] of Object.entries({prev:()=>jump(nextCue(cue,-1),false,false),forward:()=>jump(nextCue(cue),false,false),repeat:()=>jump(cue,true),dark:dim,silent:toggleSound,bgm:duckTrack,auto:autoVoice,voice:narrate}))el(id).onclick=()=>{fn();phoneTick()};
 el('gain').oninput=e=>{volume=+e.target.value/100;levels();el('percent').textContent=e.target.value+'%'};
 el('keys').hidden=false;el('openPhone').hidden=true;phoneTick()
}
function start(){
 prepare();began=now();let last=-1,lastPreview=-1;
 function loop(m){
 const fast=cue===13||cue===2||cue===11||cue===3||cue===4||cue===12;
 const needsFrame=cue===13||m-last>=(fast?13:29)||last<began*1000;
 if(needsFrame){last=m;render(m/1000)}
 if(m-lastPreview>130){lastPreview=m;mirror();phoneTick()}
 requestAnimationFrame(loop)
 }
 requestAnimationFrame(loop);window.addEventListener('resize',resize);
 window.addEventListener('beforeunload',()=>{if(panel&&!panel.closed)panel.close()});
 if(phone){bindPhone();return}document.addEventListener('keydown',key);document.addEventListener('dblclick',full);
 document.addEventListener('contextmenu',e=>e.preventDefault());
 let tx,ty;
 document.addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
 document.addEventListener('touchend',e=>{let x=e.changedTouches[0].clientX-tx,y=e.changedTouches[0].clientY-ty;if(abs(x)>70&&abs(x)>abs(y)*1.5)jump(nextCue(cue,x<0?1:-1),false,false)},{passive:true})
}


el('retry').onclick=()=>{for(const k of [...failed])ensure(k)};
if(!await ensure(0))throw Error('序幕加载失败');
intro=true;progress();
begin.textContent='进入黑场候场 · 空格开演';
(async()=>{for(const k of [1,2,3,4,5,6,8,9,7])await ensure(k)})();
begin.hidden=false;
if(phone){el('openPhone').disabled=false;el('openPhone').textContent='开始预览 · 播放序幕';el('openPhone').onclick=enter;el('scene').textContent='序幕已就绪';el('notice').textContent='点击开启声音，画面始终完整显示。'}
function enter(e){
 if(e.type==='keydown'&&e.key!==' '&&e.key!=='Enter')return;
 e.preventDefault();e.stopImmediatePropagation();
 document.removeEventListener('keydown',enter,true);
 if(ready)return;if(audioStart())route();if(!phone)full();start();boot.remove();if(phone)jump(-1,true);
}
document.addEventListener('keydown',enter,true);
begin.onclick=enter;
})().catch(err=>{
 if(phone){el('scene').textContent='序幕加载失败';el('openPhone').disabled=false;el('openPhone').textContent='重新加载';el('openPhone').onclick=()=>location.reload()}
 console.error(err);bar.hidden=true;info.textContent='加载失败，请检查文件和浏览器后重试。'+err.message;
 begin.hidden=false;begin.textContent='重新加载';begin.onclick=()=>location.reload()
});
