const $=id=>document.getElementById(id);
const ROLES={student:{t:"Gifted student",f:"You are top of your law class. On the night of the last death (Tuesday) you studied at the Orchid Café from 8 to 10 pm, then walked home past the river. You ordered black tea. Your father works for the police. You are NOT the Lamplighter, but you once wrote an essay arguing corrupt officials deserve exposure."},officer:{t:"Task force officer",f:"You joined the task force five weeks ago. On Tuesday you left headquarters at 9 pm, bought noodles, and reached home at 10:30. You have read the sealed file: the posters are written in GREEN ink. The public does not know this. Never let the student learn it from you. You are NOT the Lamplighter, but one victim once got your brother fired."}};
let me;try{me=localStorage.getItem("cid")}catch(e){}
if(!me){me=Math.random().toString(36).slice(2);try{localStorage.setItem("cid",me)}catch(e){}}
let S={},doc,sample,dict,say=true,busy=false,spoken=-1;
const seat=()=>S.pa?.id===me?"pa":S.pb?.id===me?"pb":null;
async function save(p){ if(doc){S.on===undefined&&!S.pa&&!S.pb?await doc.set({...S,...p}):await doc.update(p)} else {S={...S,...p};render()} }
const fail=()=>$("status").textContent="That didn’t save. Check your connection and that your friend has access, then try again.";

function speak(t){ if(!say||!window.speechSynthesis)return; speechSynthesis.cancel();
 const u=new SpeechSynthesisUtterance(t);u.rate=.88;u.pitch=.8;u.onstart=()=>talking=true;u.onend=u.onerror=()=>talking=false;speechSynthesis.speak(u);}

function render(){
 const on=!!S.on,k=seat();$("lobby").hidden=on;$("game").hidden=!on;
 $("seats").textContent=["pa","pb"].map((x,i)=>`Chair ${i+1}: `+(S[x]?`${S[x].name}, ${ROLES[S[x].role].t.toLowerCase()} (${S["r"+x]?"ready":"not ready"})`:"waiting for a player")).join("\n");
 $("start").disabled=!k||!!S["r"+k];$("solo").disabled=!k||!!(S.pa&&S.pb);
 if(!on&&k==="pa"&&S.rpa&&S.rpb&&!starting){starting=true;begin()}
 if(!on){$("status").textContent=k?"You’re seated. Begin when ready.":$("inside").hidden?"Create a lobby, or type your friend’s code and join.":"Choose your chair.";spoken=-1;return}
 $("meters").replaceChildren(...["pa","pb"].filter(x=>S[x]).map(x=>{const d=document.createElement("div"),s=S["s"+x];d.textContent=`${S[x].name}: suspicion ${s}`;const b=document.createElement("div");b.className="bar";b.innerHTML="<i></i>";b.firstChild.style.width=s+"%";d.append(b);return d}));
 $("file2").textContent=k?ROLES[S[k].role].f:"You are watching.";
 $("log").replaceChildren(...S.log.map(m=>{const p=document.createElement("p");if(m.v)p.className="v";p.textContent=(m.v?"S: ":m.n+": ")+m.t;return p}));
 $("log").scrollTop=1e6;
 const mine=k===S.turn&&!S.over;$("answer").hidden=!!S.over;$("send").disabled=$("mic").disabled=!mine||busy;
 $("status").textContent=S.over||(busy?"S is thinking…":mine?"Your turn. Answer him.":`${S[S.turn]?.name} is being questioned.`);
 const last=S.log.length-1;if(S.log[last]?.v&&last!==spoken){spoken=last;speak(S.log[last].t)}
}

document.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{
 const k=seat()||(!S.pa?"pa":!S.pb?"pb":null);if(!k){$("status").textContent="Both chairs are taken. Restart to clear them.";return}
 save({["r"+k]:false,[k]:{id:me,role:b.dataset.r,name:$("name").value.trim()||(k==="pa"?"Player 1":"Player 2")}}).catch(fail)});
let starting=false;
const unlock=()=>window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
$("start").onclick=()=>{unlock();save({["r"+seat()]:true}).catch(fail)};
$("solo").onclick=()=>{unlock();begin()};
function begin(){const k=seat();
 save({on:true,over:"",turn:k,spa:40,spb:40,n:0,log:[{v:1,t:`Please sit, ${S[k].name}. I am S. Tell me where you were on Tuesday night, and leave nothing out. The small things interest me most.`}]}).catch(fail).finally(()=>starting=false)}

$("send").onclick=async()=>{
 const k=seat(),t=$("text").value.trim().slice(0,800);if(!t||busy||k!==S.turn)return;
 if(!sample){$("status").textContent="S can’t answer here. Open the published link while signed in to Claude.";return}
 busy=true;await dict?.stop?.();render();
 const players=["pa","pb"].filter(x=>S[x]),n=S.n+1,max=players.length*6;
 const log=[...S.log,{n:S[k].name,t}];
 const prompt=`You play Detective S, an original fictional sleuth in a deduction game: soft-spoken, eerily calm, blunt, dryly funny, fond of harmless-seeming questions that are traps. He fidgets with a pocket watch.
Case: the Lamplighter posts officials' secrets on lamp posts; each dies within a day. Last death Tuesday, posters appeared 11 pm near the river. SECRET fact only police and the culprit know: the ink is green.
Suspects: ${players.map(x=>`${x}=${S[x].name}, ${ROLES[S[x].role].t}. Their true background: ${ROLES[S[x].role].f}`).join(" | ")}
Use the backgrounds only to judge lies. Never reveal what you could not know from statements and public evidence. Catch contradictions between statements, including between the two suspects. A student mentioning green ink is very damning.
Transcript: ${JSON.stringify(log)}
${S[k].name} (${k}) just answered. Reply in under 60 words, reacting to anything they said, however odd, staying in character. Then ask one sharp follow-up to ${S[players.find(x=>x!==k)||k].name}, naming them. ${n>=max?"This was the last answer: do not ask anything, give your closing verdict.":""}
Return only JSON: {"reply":string,"delta":integer -12..18 change in ${k}'s suspicion (negative for consistent, logical answers; be hard to fool)}`;
 try{
  const r=await sample.json(prompt,{cache:false});
  const s=Math.max(0,Math.min(100,S["s"+k]+(Math.max(-12,Math.min(18,Math.round(r.delta)))||0)));
  const sc={spa:S.spa,spb:S.spb,["s"+k]:s};
  const end=s>=90||n>=max;
  const over=!end?"":"Case closed. "+players.map(x=>S[x].name+(sc["s"+x]<50?" walks free":" is detained")+` (${sc["s"+x]})`).join(", ")+".";
  await save({...sc,n,over,turn:players.find(x=>x!==k)||k,log:[...log,{v:1,t:String(r.reply)}]});
  $("text").value="";
 }catch(e){busy=false;render();$("status").textContent="S didn’t respond. Press Answer again in a moment.";return}
 busy=false;render();
};
$("again").onclick=()=>{const m=[...S.log].reverse().find(m=>m.v);if(m){say=true;speak(m.t)}};
$("voice").onclick=e=>{say=!say;e.target.textContent="Detective voice: "+(say?"on":"off");if(!say)speechSynthesis?.cancel()};
let sure=0;$("reset").onclick=e=>{if(Date.now()-sure>3000){sure=Date.now();e.target.textContent="Tap again to restart";setTimeout(()=>e.target.textContent="Restart game",3000);return}
 const p={on:false,over:"",pa:null,pb:null,rpa:false,rpb:false,log:[]};(doc?doc.set(p):Promise.resolve(S=p).then(render)).catch(fail)};

let listening=false;
$("mic").onclick=()=>{if(!dict){$("status").textContent="Built-in mic isn’t available here. Use your keyboard’s microphone key.";return}
 if(listening)dict.stop();else{speechSynthesis?.cancel();talking=false;dict.start().catch(()=>$("status").textContent="Mic didn’t start. You can type instead.")}};

/* original tense theme, synthesised */
let ac,timer,own,playing=false,step=0;
function note(f,len,v,type){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(v,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len)}
function music(on){playing=on;$("music").textContent="Music: "+(on?"on":"off");clearInterval(timer);own?.pause();if(!on)return;
 if(own){own.play();return}ac=ac||new AudioContext();ac.resume();
 timer=setInterval(()=>{const m=[293.7,0,349.2,0,329.6,0,277.2,0,293.7,440,0,415.3];if(m[step%12])note(m[step%12],1.4,.05,"triangle");if(step%4===0)note([73.4,73.4,58.3,55][(step/4|0)%4],2.2,.09,"sine");note(1200,.04,.012,"square");step++},450)}
$("music").onclick=()=>music(!playing);
$("file").onchange=e=>{const f=e.target.files[0];if(!f)return;music(false);own=new Audio(URL.createObjectURL(f));own.loop=true;music(true)};

/* room */
let talking=false;
try{
 const el=$("room"),R=new THREE.WebGLRenderer({antialias:true}),sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,1,.1,50);
 sc.background=new THREE.Color(0x0c1115);R.setPixelRatio(Math.min(devicePixelRatio,2));el.append(R.domElement);
 const box=(w,h,d,c,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c}));m.position.set(x,y,z);sc.add(m);return m};
 box(12,.1,10,0x26323a,0,-1.1,0);box(12,6,.1,0x33444d,0,1,-3);box(3.2,.12,1.6,0x6b5646,0,0,0);
 [-1.4,1.4].forEach(x=>[-.6,.6].forEach(z=>box(.1,1.1,.1,0x222222,x,-.55,z)));
 [-1,1].forEach(x=>{box(.7,.1,.7,0x55656d,x,-.4,1.35);box(.7,.9,.08,0x55656d,x,.05,1.7)});
 box(.9,.6,.3,0x151a1e,0,.36,-.3);
 const orb=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,12,48),new THREE.MeshBasicMaterial({color:0xe8c268}));orb.position.set(0,.36,-.13);sc.add(orb);
 const lamp=new THREE.PointLight(0xffdf9a,1.4,9);sc.add(lamp,new THREE.AmbientLight(0x6b8595,.45));
 const shade=new THREE.Mesh(new THREE.ConeGeometry(.35,.3,24,1,true),new THREE.MeshBasicMaterial({color:0xe8c268,side:2}));sc.add(shade);
 const size=()=>{R.setSize(el.clientWidth,el.clientHeight);cam.aspect=el.clientWidth/el.clientHeight;cam.updateProjectionMatrix()};size();addEventListener("resize",size);
 cam.position.set(0,1.5,3.8);cam.lookAt(0,.3,0);
 const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
 (function loop(t){const x=still?0:Math.sin((t||0)/1400)*.25;lamp.position.set(x,1.5,.2);shade.position.set(x,1.65,.2);orb.scale.setScalar(talking?1+Math.abs(Math.sin(t/90))*.5:1);R.render(sc,cam);requestAnimationFrame(loop)})();
}catch(e){$("room").hidden=true}

const msg=t=>$("msg").textContent=t;
$("make").onclick=$("join").onclick=()=>msg(window.claude?"Still waiting for multiplayer. Keep this open for a minute, then tap again. If it never connects, open the link in Chrome or Safari and sign in to Claude.":"This is a downloaded copy or preview, which can’t create lobbies. Open the claude.ai link instead.");

(async()=>{
 render();
 const c=window.claude;if(!c){$("status").textContent="Open the published link to play.";return}
 c.use("sample").then(x=>sample=x);
 c.use("dictation").then(d=>{dict=d;if(!d)return;
  d.onFinal(({text})=>$("text").value=($("text").value+" "+text).trim());
  d.onState(({state})=>{listening=state==="listening";$("mic").textContent=listening?"Stop speaking":"Start speaking"})});
 const db=await c.use("db");
 if(!db){msg("Lobbies aren’t available in this view. Open the published link while signed in to Claude.");$("status").textContent="Multiplayer is unavailable here (are you signed in?). Solo practice only.";$("inside").hidden=false;return}
 msg("Multiplayer connected. Create or join a lobby.");
 let stop;
 async function enter(code,create){
  try{msg(create?"Creating lobby…":"Joining…");const d=db.doc("rooms/"+code);
   if(create)await d.set({on:false,over:"",log:[],pa:null,pb:null,rpa:false,rpb:false});
   else if(!(await d.get()).exists){msg("No lobby has that code. Check it with your friend.");return}
   stop?.();doc=d;S={};spoken=-1;msg("");$("inside").hidden=false;$("room-code").textContent="Lobby code: "+code;
   stop=d.onSnapshot(s=>{S=s.exists?{...s.data()}:{};render()},()=>$("status").textContent="Lost the connection to the lobby. Reload the page.");
  }catch(e){msg("Couldn’t open the lobby ("+(e.code||e.message||"unknown error")+"). Reload and try again.")}
 }
 $("make").onclick=()=>enter(Array.from({length:4},()=>"ABCDEFGHJKMNPQRSTUVWXYZ"[Math.random()*23|0]).join(""),true);
 $("join").onclick=()=>{const c=$("code").value.trim().toUpperCase();if(/^[A-Z]{4}$/.test(c))enter(c,false);else $("status").textContent="Enter the four-letter lobby code."};
})();
