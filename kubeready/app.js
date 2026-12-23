/* KubeReady static app: hash-routed SPA, progress in localStorage. No server, no CDN. */
(function(){
"use strict";
const D=window.KR_DATA,SIM=window.KR_SIM;
const $app=document.getElementById("app");
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const moduleBySlug={};D.modules.forEach(m=>moduleBySlug[m.slug]=m);
const labById={};D.labs.forEach(l=>labById[l.id]=l);

/* ---------- progress (localStorage) ---------- */
const LS_KEY="kubeready-static-v1";
function loadProgress(){try{return JSON.parse(localStorage.getItem(LS_KEY))||{};}catch(e){return{};}}
let P=loadProgress();
P.labs=P.labs||{};P.marks=P.marks||{};P.sessions=P.sessions||{};
function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(P));}catch(e){}}
function labState(id){return P.labs[id]||{};}
function completedCount(){return D.labs.filter(l=>labState(l.id).completed).length;}
function nextLab(){return D.labs.find(l=>!labState(l.id).completed);}

/* ---------- shared bits ---------- */
function setNav(name){document.querySelectorAll(".bottomnav a").forEach(a=>a.classList.toggle("active",a.dataset.nav===name));}
function render(html,nav){$app.innerHTML=html;setNav(nav);window.scrollTo(0,0);}
function labCard(l){const st=labState(l.id);
 return '<a class="card" href="#/lab/'+l.id+'"><span class="badge">'+esc(moduleBySlug[l.module_slug].title)+'</span>'+
 '<span class="badge grey">'+esc(l.difficulty)+'</span><span class="badge grey">'+l.minutes+' min</span>'+
 (st.completed?'<span class="badge green">Done</span>':(P.sessions[l.id]?'<span class="badge amber">In progress</span>':''))+
 '<h3>'+esc(l.title)+'</h3><p class="muted small" style="margin:0">'+esc(l.ticket.replace(/^Ticket:\s*/,""))+'</p></a>';}
function moduleCard(m){const guide=D.guides[m.slug];const labs=D.labs.filter(l=>l.module_slug===m.slug);
 const done=labs.filter(l=>labState(l.id).completed).length;
 return '<a class="card" href="#/module/'+m.slug+'"><span class="badge grey">Module '+m.num+'</span>'+
 (D.bigFour.includes(m.slug)?'<span class="badge">Core</span>':'')+
 '<h3>'+esc(m.title)+'</h3><p class="muted small" style="margin:0 0 8px">'+esc(m.desc)+'</p>'+
 '<p class="small muted" style="margin:0">'+(guide?guide.length+" study sections":"Study guide coming in a later phase")+
 (labs.length?" · "+labs.length+" labs ("+done+" done)":"")+'</p></a>';}

/* ---------- views ---------- */
function viewHome(){
 const done=completedCount(),nl=nextLab();
 const know=Object.values(P.marks).filter(v=>v==="know").length;
 render(
 '<h1>Kubernetes, learned by doing.</h1>'+
 '<p class="lede">Study guides, a simulated kubectl terminal with 15 hands-on labs, a 90-command cheat sheet and 40 interview questions. No PC, no real cluster, nothing to break. Progress saves on this phone.</p>'+
 '<div class="stats"><div class="stat"><b>'+D.modules.length+'</b><span>Modules</span></div>'+
 '<div class="stat"><b>'+done+'/'+D.labs.length+'</b><span>Labs done</span></div>'+
 '<div class="stat"><b>'+D.commands.length+'</b><span>Commands</span></div>'+
 '<div class="stat"><b>'+know+'/'+D.questions.length+'</b><span>Questions known</span></div></div>'+
 (nl?'<div class="card"><span class="badge">Next lab</span><h3>'+esc(nl.title)+'</h3><p class="muted small">'+esc(nl.ticket.replace(/^Ticket:\s*/,""))+'</p><div class="btnrow"><a class="btn" href="#/lab/'+nl.id+'">'+(P.sessions[nl.id]?"Resume lab":"Start lab")+'</a></div></div>'
    :'<div class="teach"><h3>All 15 labs complete</h3><p style="margin:0">Strong work. Re-run any lab to stay sharp, or work through the interview questions.</p></div>')+
 '<h2>The big four</h2><div class="grid">'+D.bigFour.map(s=>moduleCard(moduleBySlug[s])).join("")+'</div>'+
 '<p class="footer-note">Simulator teaches commands and thinking. Real exam or job work still deserves hours on a real cluster.</p>',
 "home");
}
function viewModules(){
 render('<h1>Modules</h1><p class="lede">The 18-section CKA outline. The big four have full study guides, labs, commands and questions now; the rest arrive in later phases.</p>'+
 '<div class="grid">'+D.modules.map(moduleCard).join("")+'</div>',"modules");
}
function viewModule(slug){
 const m=moduleBySlug[slug];if(!m)return viewModules();
 const guide=D.guides[slug],labs=D.labs.filter(l=>l.module_slug===slug),
 cmds=D.commands.filter(c=>c.module_slug===slug),qs=D.questions.filter(q=>q.module_slug===slug);
 let h='<span class="badge grey">Module '+m.num+'</span>'+(D.bigFour.includes(slug)?'<span class="badge">Core</span>':'')+
 '<h1>'+esc(m.title)+'</h1><p class="lede">'+esc(m.desc)+'</p>';
 if(guide){h+='<h2>Study guide</h2>'+guide.map((s,i)=>'<div class="card"><span class="badge grey">'+(i+1)+' / '+guide.length+'</span><h3>'+esc(s.title)+'</h3><p>'+esc(s.explanation)+'</p><ul class="tight">'+s.key_points.map(k=>'<li>'+esc(k)+'</li>').join("")+'</ul>'+(s.common_mistake?'<div class="mistake"><b>Common mistake:</b> '+esc(s.common_mistake)+'</div>':'')+'</div>').join("");}
 else h+='<div class="card"><h3>Study guide coming later</h3><p class="muted" style="margin:0">This module is on the map so you can see the full CKA outline. Its guide, labs and questions arrive in a later phase. Start with the big four.</p></div>';
 if(labs.length)h+='<h2>Labs</h2>'+labs.map(labCard).join("");
 if(cmds.length)h+='<h2>Key commands</h2><div class="card">'+cmds.slice(0,12).map(c=>'<code class="cmdline">'+esc(c.command)+'</code><p class="small muted" style="margin:0 0 10px">'+esc(c.what_it_does)+'</p>').join("")+'<div class="btnrow"><a class="btn ghost" href="#/commands">Full cheat sheet</a></div></div>';
 if(qs.length)h+='<h2>Interview questions</h2><div class="card"><p style="margin:0">'+qs.length+' questions for this module, with 30-second and deep answers.</p><div class="btnrow"><a class="btn ghost" href="#/interview">Practice questions</a></div></div>';
 render(h,"modules");
}
let cmdFilter="all",cmdQuery="";
function viewCommands(){
 const mods=["all"].concat(D.bigFour);
 render('<h1>Cheat sheet</h1><p class="lede">'+D.commands.length+' kubectl commands across the big four. Search or filter, tap a command to copy it.</p>'+
 '<input type="search" id="cmdSearch" placeholder="Search commands, e.g. scale" value="'+esc(cmdQuery)+'" autocomplete="off">'+
 '<div class="chips">'+mods.map(s=>'<button class="chip'+(cmdFilter===s?" active":"")+'" data-filter="'+s+'">'+(s==="all"?"All":esc(moduleBySlug[s].title))+'</button>').join("")+'</div>'+
 '<div id="cmdList"></div>',"commands");
 const draw=()=>{
  const q=cmdQuery.trim().toLowerCase();
  const list=D.commands.filter(c=>(cmdFilter==="all"||c.module_slug===cmdFilter)&&(!q||c.command.toLowerCase().includes(q)||c.what_it_does.toLowerCase().includes(q)));
  document.getElementById("cmdList").innerHTML=list.length?list.map(c=>'<div class="card"><span class="badge">'+esc(moduleBySlug[c.module_slug].title)+'</span><code class="cmdline" data-copy="'+esc(c.command)+'" title="Tap to copy">'+esc(c.command)+'</code><p class="small muted" style="margin:0">'+esc(c.what_it_does)+'</p></div>').join("")
   :'<div class="empty">No commands match. Try a shorter search.</div>';
  document.querySelectorAll("[data-copy]").forEach(el=>el.addEventListener("click",()=>{
   if(navigator.clipboard)navigator.clipboard.writeText(el.dataset.copy);
   const old=el.textContent;el.textContent="Copied";setTimeout(()=>el.textContent=old,900);}));
 };
 draw();
 document.getElementById("cmdSearch").addEventListener("input",e=>{cmdQuery=e.target.value;draw();});
 document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{cmdFilter=b.dataset.filter;viewCommands();}));
}
function viewLabs(){
 render('<h1>Labs</h1><p class="lede">15 hands-on labs in a simulated cluster. Type real kubectl commands; checking is by cluster state, so any correct route passes. Wrong tries teach, never fail.</p>'+
 D.labs.map(labCard).join(""),"labs");
}

/* ---------- lab player ---------- */
function newSession(lab){return{cluster:SIM.newCluster(),step:0,misses:0,history:[],log:[{t:"KubeReady simulated cluster ready. Type kubectl commands below.",cls:"ok"}]};}
function viewLab(id){
 const lab=labById[id];if(!lab)return viewLabs();
 let sess=P.sessions[id];
 if(!sess){sess=newSession(lab);P.sessions[id]=sess;save();}
 const st=P.labs[id]=P.labs[id]||{attempts:0,misses:0,completed:false};
 let hintLevel=0;
 render(
 '<span class="badge">'+esc(moduleBySlug[lab.module_slug].title)+'</span><span class="badge grey">'+esc(lab.difficulty)+'</span><span class="badge grey">'+lab.minutes+' min</span>'+
 '<h1>'+esc(lab.title)+'</h1><div class="card"><h3>Ticket</h3><p style="margin:0">'+esc(lab.ticket.replace(/^Ticket:\s*/,""))+'</p></div>'+
 '<div id="stepBox"></div><div id="feedback"></div>'+
 '<div class="term" id="term" aria-live="polite"></div>'+
 '<div class="quickchips">'+["kubectl get pods","kubectl get pods -A","kubectl get deployments","kubectl get svc","kubectl get nodes","kubectl describe pod ","kubectl logs "].map(c=>'<button data-chip="'+esc(c)+'">'+esc(c.trim())+'</button>').join("")+'</div>'+
 '<form class="cmdbox" id="cmdForm"><input type="text" id="cmdInput" placeholder="kubectl ..." autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"><button class="btn" type="submit">Run</button></form>'+
 '<div class="btnrow"><button class="btn secondary" id="hintBtn" type="button">Hint</button><button class="btn secondary" id="resetBtn" type="button">Reset lab</button></div>'+
 '<p class="footer-note">Progress and this half-finished lab save on this phone automatically.</p>',"labs");

 const term=document.getElementById("term"),input=document.getElementById("cmdInput");
 function drawLog(){term.innerHTML=sess.log.map(l=>'<div class="'+(l.cls||"")+'">'+esc(l.t)+'</div>').join("");term.scrollTop=term.scrollHeight;}
 function drawStep(){
  const box=document.getElementById("stepBox");
  if(sess.step>=lab.steps.length){
   box.innerHTML='<div class="teach"><h3>Lab complete</h3><p style="margin:0">You finished "'+esc(lab.title)+'". '+(nextLab()?'Next up: <b>'+esc(nextLab().title)+'</b>.':'That was the last open lab.')+'</p><div class="btnrow">'+(nextLab()?'<a class="btn" href="#/lab/'+nextLab().id+'">Next lab</a>':'')+'<a class="btn secondary" href="#/labs">All labs</a></div></div>';
   return;}
  const s=lab.steps[sess.step];
  box.innerHTML='<div class="card"><span class="badge">Step '+(sess.step+1)+' of '+lab.steps.length+'</span>'+
   '<div class="stepdots">'+lab.steps.map((_,i)=>'<i class="'+(i<sess.step?"done":i===sess.step?"now":"")+'"></i>').join("")+'</div>'+
   '<h3>'+esc(s.instruction)+'</h3>'+
   (s.yaml?'<div class="yaml">'+esc(s.yaml)+'</div><div class="btnrow"><button class="btn" id="yamlBtn" type="button">Insert YAML and apply</button></div>':'')+
   '<div id="hintBox"></div></div>';
  const yb=document.getElementById("yamlBtn");
  if(yb)yb.addEventListener("click",()=>submit("kubectl apply -f lab.yaml",s.yaml));
 }
 function feedback(html){document.getElementById("feedback").innerHTML=html;}
 function submit(command,yaml){
  command=(command||"").trim();if(!command)return;
  sess.log.push({t:"$ "+command,cls:"prompt"});
  sess.history.push(command);
  const res=SIM.runCommand(sess.cluster,command,yaml||null);
  if(res.out)sess.log.push({t:res.out});
  if(sess.step<lab.steps.length){
   const step=lab.steps[sess.step];
   const[passed,why]=SIM.evaluate(sess.cluster,sess.history,step.check);
   if(passed){
    sess.step++;sess.misses=0;hintLevel=0;
    feedback('<div class="teach"><h3>Step complete</h3><p style="margin:0">'+esc(step.teach_point)+'</p></div>');
    if(sess.step>=lab.steps.length){st.completed=true;delete P.sessions[id];}
   }else{
    sess.misses++;st.misses=(st.misses||0)+1;
    let h='<div class="correction"><h3>Not yet - here is the idea</h3>'+
     '<p><b>What you did:</b> '+esc(SIM.plainDescription(command))+'</p>'+
     '<p><b>Why it did not complete the step:</b> '+esc(why)+'</p>'+
     '<p><b>Right idea:</b> '+esc(step.right_idea)+'</p>'+
     '<p style="margin-bottom:0"><b>Try this:</b> '+esc(step.try_this)+'</p>';
    if(sess.misses>=2)h+='<p style="margin-bottom:0"><b>Worked example:</b></p><code class="cmdline">'+esc(step.worked_example)+'</code><p class="small" style="margin:0">Now redo the step yourself - retries are unlimited.</p>';
    feedback(h+'</div>');
   }
  }
  st.attempts=(st.attempts||0)+1;
  if(sess.step<lab.steps.length)P.sessions[id]=sess;
  save();drawLog();drawStep();
 }
 drawLog();drawStep();
 document.getElementById("cmdForm").addEventListener("submit",e=>{e.preventDefault();const v=input.value;input.value="";submit(v);input.focus();});
 document.querySelectorAll("[data-chip]").forEach(b=>b.addEventListener("click",()=>{input.value=b.dataset.chip;input.focus();}));
 document.getElementById("hintBtn").addEventListener("click",()=>{
  if(sess.step>=lab.steps.length)return;
  const hints=lab.steps[sess.step].hints;hintLevel=Math.min(hintLevel+1,hints.length);
  document.getElementById("hintBox").innerHTML='<div class="mistake"><b>Hint '+hintLevel+'/'+hints.length+':</b> '+esc(hints[hintLevel-1])+'</div>';});
 document.getElementById("resetBtn").addEventListener("click",()=>{
  sess=newSession(lab);P.sessions[id]=sess;save();hintLevel=0;feedback("");drawLog();drawStep();});
}

/* ---------- interview ---------- */
let qFilter="all";const revealed={};
function viewInterview(){
 const mods=["all"].concat(D.bigFour);
 const know=Object.values(P.marks).filter(v=>v==="know").length;
 render('<h1>Interview practice</h1><p class="lede">'+D.questions.length+' questions. Say your answer out loud first, then reveal and mark yourself honestly. Known: '+know+'/'+D.questions.length+'.</p>'+
 '<div class="chips">'+mods.map(s=>'<button class="chip'+(qFilter===s?" active":"")+'" data-qfilter="'+s+'">'+(s==="all"?"All":esc(moduleBySlug[s].title))+'</button>').join("")+'</div>'+
 '<div id="qList"></div>',"interview");
 const draw=()=>{
  const list=D.questions.filter(q=>qFilter==="all"||q.module_slug===qFilter);
  document.getElementById("qList").innerHTML=list.map(q=>{
   const mark=P.marks[q.id],open=revealed[q.id];
   return '<div class="card"><span class="badge">'+esc(moduleBySlug[q.module_slug].title)+'</span><span class="badge grey">'+esc(q.type)+'</span>'+
   (mark==="know"?'<span class="badge green">Known</span>':mark==="review"?'<span class="badge amber">Review again</span>':'')+
   '<h3>'+esc(q.question)+'</h3>'+
   (open?'<div class="answer"><p><b>30-second answer:</b> '+esc(q.answer_short)+'</p><p><b>Deep answer:</b> '+esc(q.answer_deep)+'</p>'+
     (q.follow_ups&&q.follow_ups.length?'<p class="small muted" style="margin-bottom:0"><b>Likely follow-ups:</b> '+q.follow_ups.map(esc).join(" · ")+'</p>':'')+
     '<div class="markrow"><button data-mark="know" data-q="'+q.id+'" class="'+(mark==="know"?"sel-know":"")+'">I know this</button>'+
     '<button data-mark="review" data-q="'+q.id+'" class="'+(mark==="review"?"sel-review":"")+'">Review again</button></div></div>'
    :'<div class="btnrow"><button class="btn ghost" data-reveal="'+q.id+'">Reveal answer</button></div>')+
   '</div>';}).join("");
  document.querySelectorAll("[data-reveal]").forEach(b=>b.addEventListener("click",()=>{revealed[b.dataset.reveal]=true;draw();}));
  document.querySelectorAll("[data-mark]").forEach(b=>b.addEventListener("click",()=>{P.marks[b.dataset.q]=b.dataset.mark;save();viewInterview();}));
 };
 draw();
 document.querySelectorAll("[data-qfilter]").forEach(b=>b.addEventListener("click",()=>{qFilter=b.dataset.qfilter;viewInterview();}));
}

/* ---------- progress ---------- */
function viewProgress(){
 const done=completedCount();
 const attempts=D.labs.reduce((a,l)=>a+(labState(l.id).attempts||0),0);
 const misses=D.labs.reduce((a,l)=>a+(labState(l.id).misses||0),0);
 const know=Object.values(P.marks).filter(v=>v==="know").length;
 const review=Object.values(P.marks).filter(v=>v==="review").length;
 let h='<h1>Progress</h1><p class="lede">Saved on this phone only, in your browser. Clearing browser data clears this progress.</p>'+
 '<div class="stats"><div class="stat"><b>'+done+'/'+D.labs.length+'</b><span>Labs done</span></div>'+
 '<div class="stat"><b>'+attempts+'</b><span>Commands run</span></div>'+
 '<div class="stat"><b>'+misses+'</b><span>Corrections</span></div>'+
 '<div class="stat"><b>'+know+'</b><span>Questions known</span></div></div>'+
 '<div class="card"><h3>Labs</h3><div class="progressbar"><i style="width:'+Math.round(done/D.labs.length*100)+'%"></i></div>'+
 '<p class="small muted" style="margin:0">'+done+' of '+D.labs.length+' complete</p></div>'+
 '<div class="card"><h3>Interview questions</h3><div class="progressbar"><i style="width:'+Math.round(know/D.questions.length*100)+'%"></i></div>'+
 '<p class="small muted" style="margin:0">'+know+' known · '+review+' to review · '+(D.questions.length-know-review)+' not marked yet</p></div><h2>By module</h2>';
 h+=D.bigFour.map(slug=>{const labs=D.labs.filter(l=>l.module_slug===slug);
  const d=labs.filter(l=>labState(l.id).completed).length;
  return '<div class="card"><h3>'+esc(moduleBySlug[slug].title)+'</h3><div class="progressbar"><i style="width:'+(labs.length?Math.round(d/labs.length*100):0)+'%"></i></div><p class="small muted" style="margin:0">'+d+' of '+labs.length+' labs complete</p></div>';}).join("");
 h+='<div class="btnrow"><button class="btn secondary" id="resetAll" type="button">Reset all progress</button></div>';
 render(h,"progress");
 document.getElementById("resetAll").addEventListener("click",()=>{
  if(confirm("Reset all KubeReady progress on this phone?")){P={labs:{},marks:{},sessions:{}};save();viewProgress();}});
}

/* ---------- router ---------- */
function route(){
 const hash=location.hash.replace(/^#\/?/,"");
 const[page,arg]=hash.split("/");
 if(page===""||page===undefined)viewHome();
 else if(page==="modules")viewModules();
 else if(page==="module")viewModule(arg);
 else if(page==="commands")viewCommands();
 else if(page==="labs")viewLabs();
 else if(page==="lab")viewLab(arg);
 else if(page==="interview")viewInterview();
 else if(page==="progress")viewProgress();
 else viewHome();
}
window.addEventListener("hashchange",route);
route();
if("serviceWorker" in navigator&&location.protocol.startsWith("http")){
 navigator.serviceWorker.register("sw.js").catch(function(){});
}
})();
