const fs=require('fs'),vm=require('vm');
function run(name,drive,expect){const calls=[];let A;
 const mk=()=>({listeners:{},style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},dataset:{},value:'1',max:'1',setAttribute(){},addEventListener(e,f){this.listeners[e]=f}});
 const el=mk();el.dataset={episode:'5',api:'/v1',key:'k'};el.querySelector=()=>mk();
 class Audio{constructor(){A=this;this.l={};this.currentTime=0;this.paused=true;this.src=''}addEventListener(e,f){(this.l[e]??=[]).push(f)}fire(e){(this.l[e]||[]).forEach(f=>f())}}
 const store=new Proxy({},{get(){throw Error('storage touched')}});
 vm.runInNewContext(fs.readFileSync('js/player.js','utf8'),{Audio,document:{querySelectorAll:()=>[el],get cookie(){throw Error('cookie')}},localStorage:store,sessionStorage:store,fetch:(u,o)=>{calls.push([u,o]);return Promise.reject(Error('down'))},console});
 const play=(n)=>{for(let i=0;i<n*4;i++){A.currentTime+=.25;A.fire('timeupdate')}};
 drive(A,play);const ok=calls.length===expect;console.log(ok?'ok  ':'FAIL',name,calls.length,calls[0]?JSON.stringify(calls[0]):'');if(!ok)process.exitCode=1}
run('59 s: none',(a,p)=>p(59),0);
run('61 s: one',(a,p)=>p(61),1);
run('skip to 20 min, 10 s heard: none',(a,p)=>{p(5);a.currentTime=1200;a.fire('timeupdate');p(5)},0);
run('30 s, seek back, 31 s: one',(a,p)=>{p(30);a.currentTime=0;a.fire('timeupdate');p(31)},1);
run('10 min, end, replay: one',(a,p)=>{p(600);a.fire('ended');a.currentTime=0;p(600)},1);
run('45 s recording to the end: one',(a,p)=>{p(45);a.fire('ended')},1);
