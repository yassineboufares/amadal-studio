'use strict';
const $=s=>document.getElementById(s), cv=document.querySelector('canvas'),g=cv.getContext('2d',{alpha:false}),say=s=>{$('note').textContent=s;$('note').title=s},fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),round=t=>Math.round(t*30)/30,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';'),uid=()=>crypto.randomUUID(),assets=new Map(),players=new Map(),fields=['x','y','scale','angle','opacity','volume'],cacheKey='amadal-studio-v1';
let P,t=0,id,playing=false,rendering=false,stopRender=false,origin,raf,drag,undo=[],redo=[],hits=[],ac,mix,mode,px=60,cut,dirty=false;
const selected=()=>P.clips.find(c=>c.id===id),end=()=>Math.max(0,...P.clips.map(c=>c.start+c.len)),track=c=>P.tracks.find(a=>a.id===c.track),active=c=>t>=c.start&&t<c.start+c.len&&!track(c).mute;
function project(){return {version:1,name:'Untitled',ratio:'land',tracks:Array.from({length:5},(_,i)=>({id:uid(),name:'T'+(5-i)})),clips:[]}}
function clip(kind,n,start,len,opts={}){return {id:uid(),kind,track:P.tracks[n].id,start,len,offset:0,x:50,y:50,scale:100,angle:0,opacity:100,volume:100,color:'#ffffff',text:'عنوان جديد',value:30000,size:96,motion:'None',ease:'Smooth',keys:{},...opts}}
function example(){P=project();P.name='193 days • Atlas';P.clips=[clip('art',3,0,12,{motion:'Push'}),clip('text',2,0,5,{text:'193 يوم ديال السفر',size:116,y:48,motion:'Rise'}),clip('text',2,5,7,{text:'ميزانية البداية',size:63,y:39,motion:'Rise',color:'#ffe6b9'}),clip('counter',1,5,7,{text:'MAD',size:125,y:53,motion:'Fade'})];id=P.clips[1].id}
function remember(){undo.push(JSON.stringify(P));if(undo.length>65)undo.shift();redo=[]}
function historyStep(a,b){if(!a.length)return;pause();b.push(JSON.stringify(P));P=JSON.parse(a.pop());refresh()}
function persist(){try{localStorage.setItem(cacheKey,JSON.stringify(P));dirty=true}catch{say('Save a project copy now')}}
function refresh(){let [w,h]=P.ratio==='land'?[1920,1080]:P.ratio==='port'?[1080,1920]:[1080,1080];if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
$('project').value=P.name;$('ratio').value=P.ratio;$('info').textContent=w+' × '+h+'   /   30 FPS';t=Math.min(t,end());for(let [k,v] of players)if(!P.clips.some(c=>c.id===k)){v.pause();players.delete(k)}
timeline();inspect();draw();persist()}
function val(c,k,u=t-c.start){let a=c.keys[k];if(!a?.length)return c[k];let i=a.findIndex(p=>p[0]>=u);if(i<0)return a.at(-1)[1];if(i===0)return a[0][1];let [l,x]=a[i-1],[r,y]=a[i],f=(u-l)/(r-l);return x+(y-x)*(c.ease==='Hold'&&f<1?0:c.ease==='Smooth'?f*f*(3-2*f):f)}
function set(c,k,v,force=false){let u=round(clamp(t-c.start,0,c.len));if(fields.includes(k)&&(force||c.auto||c.keys[k]?.length)){let a=c.keys[k]??=[];if(!a.length&&u>0)a.push([0,c[k]]);let p=a.find(j=>Math.abs(j[0]-u)<.015);if(p)p[1]=v;else a.push([u,v]);a.sort((x,y)=>x[0]-y[0])}else c[k]=v}
const art=document.createElement('canvas');art.width=2400;art.height=1350;
function landscape(){
let a=art.getContext('2d'),seed=57,rand=()=>((seed=seed*16807%2147483647)/2147483647),sky=a.createLinearGradient(0,0,0,990);['#113444','#397b89','#f3ae78','#f6ce9d'].forEach((c,i)=>sky.addColorStop(i/3,c));a.fillStyle=sky;a.fillRect(0,0,2400,1350);a.fillStyle='#fff1bf';a.beginPath();a.arc(1740,430,134,0,Math.PI*2);a.fill();
for(let j=0;j<5;j++){a.fillStyle=['#957678','#70596a','#324b61','#193747','#0c2331'][j];a.beginPath();a.moveTo(0,1350);let d=0;for(let x=0;x<=2410;x+=7){d=d*.91+rand()*35-17;a.lineTo(x,670+j*142-200*Math.abs(Math.cos(x/373+j*.8))+d+80*Math.sin(x/133+j))}a.lineTo(2400,1350);a.fill()}
for(let i=0;i<140;i++){let x=rand()*2400,y=rand()*350;a.fillStyle='#ffffff88';a.fillRect(x,y,2,2)}
for(let i=0;i<14000;i++){a.fillStyle=i%2?'#ffffff0b':'#0000000b';a.fillRect(rand()*2400,rand()*1350,2,2)}
}landscape();
function audio(){if(!ac){ac=new AudioContext();mix=ac.createMediaStreamDestination()}ac.resume()}
function media(c){let a=assets.get(c.file);if(!a)return;if(c.kind==='image')return a.el;let v=players.get(c.id);if(!v){v=document.createElement(c.kind);v.src=a.url;v.onloadedmetadata=()=>{if(active(c))v.currentTime=c.offset+t-c.start};v.preload='auto';v.playsInline=true;v.onseeked=()=>{if(!playing)draw()};v.onloadeddata=()=>{if(!playing)draw()};players.set(c.id,v)}
if(ac&&!v.gain){let src=ac.createMediaElementSource(v);v.gain=ac.createGain();src.connect(v.gain);v.gain.connect(ac.destination);v.gain.connect(mix)}
if(v.gain)v.gain.gain.value=val(c,'volume')/100;
let pos=c.offset+t-c.start;if(v.readyState>=1&&!v.seeking&&Math.abs(v.currentTime-pos)>(playing?.16:.015))v.currentTime=Math.max(0,pos);
if(playing&&v.paused&&(Number.isNaN(v.duration)||pos<v.duration))v.play().catch(()=>{});return v}
function draw(){
let W=cv.width,H=cv.height;g.fillStyle='#090b10';g.fillRect(0,0,W,H);hits=[];
for(let [key,v] of players)if(!P.clips.some(c=>c.id===key&&active(c)))v.pause();
for(let r of [...P.tracks].reverse())for(let c of P.clips){if(c.track!==r.id||!active(c))continue;let u=t-c.start,f=clamp((u+(c.phase||0))/.65),ease=1-(1-f)**3,x=val(c,'x')*W/100,y=val(c,'y')*H/100,s=val(c,'scale')/100,w=650,h=240,a=val(c,'angle')*Math.PI/180,v=c.file?media(c):art;if(c.kind==='audio')continue;
if(c.motion==='Rise')y+=75*(1-ease);if(c.motion==='Push')s*=1+.09*(u+(c.phase||0))/(c.duration||c.len);if(c.motion==='Pop')s*=.74+.26*ease;
g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);g.globalAlpha=val(c,'opacity')/100*(['Fade','Pop','Rise'].includes(c.motion)?ease:1);g.fillStyle=c.color;
if(c.kind==='shape'){g.beginPath();g.roundRect(-w/2,-h/2,w,h,30);g.fill()}
else if(['text','counter'].includes(c.kind)){let str=c.kind==='text'?c.text:Math.round(c.value*(1-(1-clamp((u+(c.phase||0))/3))**3)).toLocaleString('en-US')+' '+c.text;
g.font='bold '+c.size+'px "Segoe UI",Arial';g.textAlign='center';g.textBaseline='middle';g.direction=c.kind==='text'&&/[ء-ي]/.test(str)?'rtl':'ltr';g.shadowColor='#00101fad';g.shadowBlur=23;g.shadowOffsetY=6;w=Math.min(W*.94,g.measureText(str).width);h=c.size*1.3;g.fillText(str,0,0,W*.94)}
else if(v){w=v.videoWidth||v.naturalWidth||v.width;h=v.videoHeight||v.naturalHeight||v.height;let fit=(c.kind==='art'?Math.max:Math.min)(W/w,H/h);w*=fit;h*=fit;if(w&&h&&(!v.tagName||v.tagName!=='VIDEO'||v.readyState>=2))g.drawImage(v,-w/2,-h/2,w,h)}
g.restore();hits.push({c,x,y,w:w*s,h:h*s,a})}
$('clock').textContent=fmt(t)+'.'+String(Math.floor(t*30+.001)%30).padStart(2,'0');$('total').textContent='/ '+fmt(end());$('scrub').max=end();$('scrub').value=t;
if($('head'))$('head').style.left=105+px*t+'px';
for(let k of fields){let input=$('prop'+k);if(input&&selected()&&document.activeElement!==input)input.value=+val(selected(),k).toFixed(2)}
}
function pause(){playing=false;cancelAnimationFrame(raf);players.forEach(v=>v.pause());$('play').textContent='▶'}
function seek(x){pause();t=clamp(round(x),0,end());draw()}
function frame(){t=(performance.now()-origin)/1000;if(t>=end()){pause();t=end();if(!rendering)draw();return}draw();if(rendering)$('progress').value=t/end();else if(t*px>$('tracks').scrollLeft+$('tracks').clientWidth-115)$('tracks').scrollLeft=t*px-80;raf=requestAnimationFrame(frame)}
function play(){if(playing)return pause();audio();if(t>=end())t=0;playing=true;$('play').textContent='Ⅱ';origin=performance.now()-t*1000;frame()}
function inspect(){
let c=selected(),b=$('inspector');if(!c||track(c).lock){b.innerHTML='<h3>Inspector</h3><small>Select a clip to edit it.</small>';return}
let input=(k,label,type='number',attrs='')=>'<label>'+label+'<input id="prop'+k+'" data-k="'+k+'" type="'+type+'" '+attrs+' value="'+esc(c[k])+'" dir="auto"></label>',select=(k,list)=>'<select data-k="'+k+'">'+list.map(v=>'<option '+(c[k]===v?'selected':'')+'>'+v+'</option>').join('')+'</select>';
b.innerHTML='<h3>Inspector · '+esc(c.kind)+'</h3><div class=pair>'+input('start','Start (s)','number','step=".1" min="0"')+input('len','Duration','number','step=".1" min=".03"')+'</div>'+
(['text','counter'].includes(c.kind)?input('text',c.kind==='text'?'Text':'Suffix','text')+(c.kind==='counter'?input('value','Target'):'')+input('size','Font size'):'')+(['text','counter','shape'].includes(c.kind)?input('color','Fill','color'):'')+
(c.kind!=='audio'?'<h4>MOTION</h4>'+select('motion',['None','Rise','Fade','Pop','Push']):'')+'<div class=row><label class=grow><input type=checkbox data-k=auto '+(c.auto?'checked':'')+'> Auto key</label>'+select('ease',['Smooth','Linear','Hold'])+'</div>'+
fields.filter(k=>k==='volume'?['audio','video'].includes(c.kind):c.kind!=='audio').map(k=>'<div class=row><div class=grow>'+input(k,k==='angle'?'Rotation °':k+' %','number','step="any"')+'</div><button class=diamond data-key="'+k+'" title="Toggle key at playhead">'+(c.keys[k]?.length?'◆':'◇')+'</button></div>').join('');
b.onchange=e=>{let el=e.target,k=el.dataset.k;if(!k)return;remember();let v=el.type==='number'?+el.value:el.type==='checkbox'?el.checked:el.value;
if(k==='len')v=clamp(round(v),1/30,c.limit?c.limit-c.offset:86400);if(k==='start')v=Math.max(0,round(v));if(['opacity','volume'].includes(k))v=clamp(v,0,k==='volume'?200:100);if(['scale','size'].includes(k))v=clamp(v,1,2000);set(c,k,v);refresh()};
b.onclick=e=>{let k=e.target.dataset.key;if(!k)return;remember();let a=c.keys[k]||[],i=a.findIndex(p=>Math.abs(p[0]-t+c.start)<.016);if(i>=0)a.splice(i,1);else set(c,k,val(c,k),true);refresh()}
}

function timeline(){
px=2**($('zoom').value/10-1)*8;let step=[.25,.5,1,2,5,10,15,30,60,120,300].find(s=>s*px>=55)||300;
let width=Math.max($('tracks').clientWidth,125+px*(end()+2));$('inner').style.width=width+'px';
let start=Math.max(0,Math.floor($('tracks').scrollLeft/px/step)-1);
let html='<div id=head></div><div class=ruler><div class=name>TIME</div>';for(let j=start;j<start+Math.ceil($('tracks').clientWidth/(px*step))+3&&j*step*px<width-125;j++)html+='<span class=tick style="left:'+(105+j*step*px)+'px">'+(step<1?(j*step).toFixed(2):fmt(j*step))+'</span>';
html+='</div>';for(let r of P.tracks){html+='<div class=track data-r="'+r.id+'"><div class=name><b class=grow>'+r.name+'</b><button data-m="'+r.id+'" class="'+(r.mute?'on':'')+'" title="Mute / hide">M</button><button data-l="'+r.id+'" class="'+(r.lock?'on':'')+'" title="Lock">L</button></div>';
for(let c of P.clips.filter(c=>c.track===r.id))html+='<div data-id="'+c.id+'" class="clip '+c.kind+(id===c.id?' sel':'')+'" style="left:'+(105+c.start*px)+'px;width:'+Math.max(4,c.len*px)+'px"><i data-edge=left style="left:0"></i>'+esc(c.label||(c.kind==='text'?c.text:c.kind)) +Object.values(c.keys).flat().map(p=>'<span class=key data-time="'+p[0]+'" style="left:'+p[0]*px+'px">◆</span>').join('')+'<i data-edge=right style="right:0"></i></div>';html+='</div>'}
$('inner').innerHTML=html;$('head').style.left=105+px*t+'px';$('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
$('tracks').onscroll=()=>{if(!drag)timeline()};
$('inner').onpointerdown=e=>{let {m,l,edge,time}=e.target.dataset;if(m||l){remember();let a=P.tracks.find(r=>r.id===(m||l)),k=m?'mute':'lock';a[k]=!a[k];refresh();return}if(e.target.closest('.name'))return;
let el=e.target.closest('.clip');if(!el){seek((e.clientX-$('inner').getBoundingClientRect().left-105)/px);drag={scrub:true};return}
let c=P.clips.find(a=>a.id===el.dataset.id);if(track(c).lock)return;pause();id=c.id;if(time!==undefined)seek(c.start+Number(time));else if(!active(c))seek(c.start);drag={x:e.clientX,edge,c,o:structuredClone(c)};timeline();inspect();draw()
};
function point(e){let b=cv.getBoundingClientRect();return [(e.clientX-b.left)*cv.width/b.width,(e.clientY-b.top)*cv.height/b.height]}
cv.onpointerdown=e=>{pause();let [x,y]=point(e),hit=[...hits].reverse().find(a=>!track(a.c).lock&&Math.abs(x-a.x)<=a.w/2&&Math.abs(y-a.y)<=a.h/2);if(!hit)return;let c=hit.c;id=c.id;drag={c,pos:[x,y],x:val(c,'x'),y:val(c,'y')};inspect();timeline();draw()};
window.onpointermove=e=>{if(!drag)return;if(drag.scrub)return seek((e.clientX-$('inner').getBoundingClientRect().left-105)/px);let {c,o,edge,pos}=drag;if(!drag.changed){remember();drag.changed=true}
if(pos){let [x,y]=point(e);set(c,'x',drag.x+(x-pos[0])*100/cv.width);set(c,'y',drag.y+(y-pos[1])*100/cv.height)}
else{let d=round((e.clientX-drag.x)/px);if(edge==='right')c.len=clamp(o.len+d,1/30,c.limit?c.limit-c.offset:86400);
else if(edge==='left'){d=clamp(d,Math.max(-o.start,-o.offset),o.len-1/30);slice(c,o,d)}
else{let s=Math.max(0,o.start+d);if($('snap').checked){let v=[t,...P.clips.filter(a=>a!==c).flatMap(a=>[a.start,a.start+a.len,a.start-c.len,a.start+a.len-c.len])].find(x=>x>=0&&Math.abs(s-x)*px<7);s=v??s}c.start=s;let row=document.elementFromPoint(e.clientX,e.clientY)?.closest('.track');if(row&&!P.tracks.find(r=>r.id===row.dataset.r).lock)c.track=row.dataset.r}}
timeline();draw()};
window.onpointerup=()=>{if(drag?.changed)refresh();drag=null};
function slice(c,o,d){c.start=o.start+d;c.offset=o.offset+d;c.len=o.len-d;c.phase=(o.phase||0)+d;c.duration=o.duration||o.len;c.keys={};for(let [k,a] of Object.entries(o.keys))if(a.length)c.keys[k]=[[0,val(o,k,d)],...a.filter(p=>p[0]>d).map(([x,y])=>[x-d,y])]}
function newTrack(){let r={id:uid(),name:'T'+(P.tracks.length+1)};P.tracks.unshift(r);return r}
function add(c){remember();let free=P.tracks.filter(r=>!r.lock&&!r.mute&&!P.clips.some(a=>a.track===r.id&&a.start<c.start+c.len&&a.start+a.len>c.start));c.track=((['audio','video','art','image'].includes(c.kind)?free.at(-1):free[0])||newTrack()).id;P.clips.push(c);id=c.id;refresh()}
function edit(op){let c=selected();if(!c||track(c).lock)return;if(op==='split'&&(t<=c.start+.01||t>=c.start+c.len-.01))return;remember();pause();
if(op==='split'){let a=structuredClone(c);slice(a,c,t-c.start);a.id=uid();c.duration=c.duration||c.len;c.len=t-c.start;for(let [k,v] of Object.entries(c.keys))if(v.length)c.keys[k]=[...v.filter(p=>p[0]<c.len),[c.len,val(c,k,c.len)]];P.clips.push(a);id=a.id}
else if(op==='dup'){let a=structuredClone(c);a.id=uid();a.start+=a.len;P.clips.push(a);id=a.id;t=a.start}
else{P.clips=P.clips.filter(a=>a!==c);if(op==='ripple')for(let a of P.clips)if(a.track===c.track&&a.start>=c.start+c.len-.001)a.start-=c.len;id=null}refresh()}
for(let k of ['split','dup','del','ripple'])$(k).onclick=()=>edit(k);
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{let kind=b.dataset.add;add(clip(kind,0,t,4,{text:kind==='counter'?'MAD':'عنوان جديد',motion:['counter','text'].includes(kind)?'Rise':'None'}))});
$('layer').onclick=()=>{remember();newTrack();refresh()};$('project').onchange=e=>{remember();P.name=e.target.value;persist()};$('ratio').onchange=e=>{remember();P.ratio=e.target.value;refresh()};$('zoom').oninput=timeline;
$('play').onclick=play;$('home').onclick=()=>seek(0);$('next').onclick=()=>seek(t+1/30);$('prev').onclick=()=>seek(t-1/30);$('scrub').oninput=e=>seek(+e.target.value);$('undo').onclick=()=>historyStep(undo,redo);$('redo').onclick=()=>historyStep(redo,undo);
function replace(p){pause();if(dirty&&!confirm('Replace the current edit? Save a copy first if needed.'))return;remember();t=0;id=null;if(p)P=p;else example();refresh();missing()}
$('fresh').onclick=()=>replace(project());$('demo').onclick=()=>replace();
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$('save').onclick=()=>{download(new Blob([JSON.stringify(P,null,2)]),P.name+'.amadal');dirty=false;say('Keep original media')};
$('open').onclick=()=>$('fileopen').click();$('fileopen').onchange=async e=>{try{let p=JSON.parse(await e.target.files[0].text());validate(p);replace(p)}catch{say('Invalid project')}e.target.value=''};
function validate(p){if(p.version!==1||!Array.isArray(p.clips)||!p.tracks.length||!p.tracks.every(a=>/^[\w-]+$/.test(a.id)&&/^T\d+$/.test(a.name))||!p.clips.every(c=>/^[\w-]+$/.test(c.id)&&['text','counter','shape','video','audio','image','art'].includes(c.kind)&&p.tracks.some(r=>r.id===c.track)&&Number.isFinite(c.start+c.len)&&c.start>=0&&c.len>0&&Object.values(c.keys).every(a=>a.every(v=>v.every(Number.isFinite)))))throw Error('Invalid')}
function missing(){let n=new Set(P.clips.filter(c=>c.file&&!assets.has(c.file)).map(c=>c.file)).size;say(n?n+' missing • Relink':'Local project');return n}
async function ingest(files,only=false){for(let f of files){let k=f.type.split('/')[0];if(!['image','audio','video'].includes(k))continue;
let key=f.name+'|'+f.size,url=URL.createObjectURL(f),el=document.createElement(k==='image'?'img':k);
try{await new Promise((res,rej)=>{el.onerror=rej;el[k==='image'?'onload':'onloadedmetadata']=res;el.preload='metadata';el.src=url});let len=k==='image'?5:el.duration;if(!Number.isFinite(len))throw Error();
let insert=()=>add(clip(k,0,t,len,{file:key,label:f.name,limit:k==='image'?null:len}));if(!assets.has(key)){let b=document.createElement('button');b.innerHTML=(k==='image'?'<img src="'+url+'">':'＋')+'<span>'+esc(f.name)+'</span>';b.onclick=insert;$('assets').append(b);assets.set(key,{url,el})}else URL.revokeObjectURL(url);
if(!only)insert()}catch{say('Unsupported: '+f.name);return}}missing();draw()}
$('drop').onclick=()=>{mode=false;$('files').click()};$('relink').onclick=()=>{mode=true;$('files').click()};$('files').onchange=e=>{ingest([...e.target.files],mode);e.target.value=''};window.ondragover=e=>e.preventDefault();window.ondrop=e=>{e.preventDefault();if(!rendering)ingest([...e.dataTransfer.files])};
window.onkeydown=e=>{if(rendering||$('modal').open||['INPUT','SELECT'].includes(e.target.tagName))return;let key=(e.ctrlKey?'ctrl+':'')+e.key.toLowerCase(),cmd={' ':'play','ctrl+s':'save','ctrl+z':e.shiftKey?'redo':'undo','ctrl+k':'split','ctrl+d':'dup',delete:'del',arrowleft:'prev',arrowright:'next',home:'home'}[key];if(cmd){e.preventDefault();$(cmd).click()}};

const types=['video/mp4;codecs=avc1.420028,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'],mime=types.find(s=>window.MediaRecorder?.isTypeSupported(s)),ext=mime?.includes('mp4')?'mp4':'webm';
$('export').onclick=()=>{pause();if(!mime||!end()||missing())return say('Check media & browser');$('progress').value=0;$('message').textContent=ext.toUpperCase()+' • '+fmt(end())+' • Real time, keep this tab visible';$('modal').showModal()};
$('cancel').onclick=()=>{stopRender=true;if(!rendering)$('modal').close()};$('modal').oncancel=e=>{if(rendering){e.preventDefault();stopRender=true}};
async function render(sink){
let before=t,stream;try{
pause();rendering=true;stopRender=false;document.body.classList.add('busy');$('start').disabled=true;audio();await ac.resume();seek(0);
await Promise.all([...players.values()].filter(v=>v.readyState<2||v.seeking).map(v=>new Promise(resolve=>{v.addEventListener('canplay',resolve,{once:true});setTimeout(resolve,2000)})));
draw();stream=cv.captureStream(30);if(P.clips.some(c=>['audio','video'].includes(c.kind)))stream.addTrack(mix.stream.getAudioTracks()[0]);
let chunks=[],chain=Promise.resolve(),rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:7800000}),error;
rec.ondataavailable=e=>{if(e.data.size){if(sink)chain=chain.then(()=>sink.write(e.data)).catch(x=>{error=x;stopRender=true});else chunks.push(e.data)}};
let done=new Promise(resolve=>rec.onstop=resolve);rec.onerror=e=>{error=e.error;stopRender=true};rec.start(500);play();while(playing&&!stopRender)await new Promise(r=>setTimeout(r,25));pause();if(rec.state!=='inactive')rec.stop();await done;await chain;if(error)throw error;
if(stopRender){if(sink)await sink.abort();return}if(sink)await sink.close();else return new Blob(chunks,{type:mime})
}finally{pause();stream?.getVideoTracks().forEach(v=>v.stop());rendering=false;$('start').disabled=false;document.body.classList.remove('busy');$('modal').close();seek(before)}}
$('start').onclick=async()=>{let sink;try{let name=P.name.replace(/[^\p{L}\d _-]/gu,'')+'.'+ext;if(window.showSaveFilePicker)sink=await(await showSaveFilePicker({suggestedName:name})).createWritable();else if(end()>300&&!confirm('Memory export may fail on longer edits. Continue?'))return;let result=await render(sink);if(result)download(result,name);say(stopRender?'Cancelled':'Export complete')}catch(e){if(sink)await sink.abort().catch(()=>{});say(e.message);$('modal').close()}};
try{P=JSON.parse(localStorage.getItem(cacheKey));validate(P);id=P.clips[0]?.id}catch{example()}refresh();dirty=false;missing();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>$('status').textContent='Offline ready').catch(()=>{});
