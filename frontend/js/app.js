// ---------- Icons ----------
const P={
 home:'<path d="M3 11l9-8 9 8"/><path d="M5 9.5V21h14V9.5"/>',
 tasks:'<path d="M8 4h8l4 4v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M4 8v12a2 2 0 0 0 2 2h10"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.5 0 4 2 4 5"/>',
 power:'<path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 edit:'<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
 check:'<path d="M5 12l5 5 9-10"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 play:'<path d="M8 5l11 7-11 7z"/>',
 left:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
 right:'<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const ic=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
// ---------- Data (loaded from the API) ----------
const hues=["#4d7c0f","#475569","#4338ca","#78716c","#7c3aed","#0f766e"];
const STATUS=["To Do","In Progress","Completed"];
let members=[];      // member names (used for avatar colours)
let memberList=[];   // [{id, fullName, taskCount}]
let me=null;         // logged-in user {id, fullName, email}
const state={view:"tasks",q:"",page:1,per:6,tasks:[]};

// ---------- API ----------
const TOKEN_KEY="staypulse-token";
const getToken=()=>{try{return localStorage.getItem(TOKEN_KEY)}catch(e){return null}};
const setToken=v=>{try{v?localStorage.setItem(TOKEN_KEY,v):localStorage.removeItem(TOKEN_KEY)}catch(e){}};
async function api(path,{method="GET",body}={}){
  const headers={"Content-Type":"application/json"};
  if(getToken())headers.Authorization="Bearer "+getToken();
  let res;
  try{res=await fetch("/api"+path,{method,headers,body:body?JSON.stringify(body):undefined})}
  catch(e){throw new Error("Cannot reach the server. Is the backend running?")}
  const data=res.status===204?null:await res.json().catch(()=>({}));
  if(res.status===401&&!path.startsWith("/auth/login")&&!path.startsWith("/auth/register"))expireSession();
  if(!res.ok)throw new Error((data&&data.error)||"Something went wrong.");
  return data;
}
// API task -> the shape the existing views already use
const fromApi=t=>({id:t.id,who:t.assignedMember||"Unassigned",whoId:t.assignedTo,title:t.title,desc:t.description||"",pri:t.priority,due:t.dueDate||"",st:t.status==="Pending"?"To Do":t.status,by:t.createdBy});
async function loadData(){
  const [m,t]=await Promise.all([api("/members"),api("/tasks")]);
  memberList=m;members=m.map(x=>x.fullName);state.tasks=t.map(fromApi);
}
function expireSession(){setToken(null);me=null;state.tasks=[];lock(true);toast("Session expired. Please log in again.")}

// ---------- Helpers ----------
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmt=d=>new Date(d+"T00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
const init=n=>n.split(" ").map(w=>w[0]).join("");
const avatar=n=>`<span class="av" style="background:${hues[Math.max(0,members.indexOf(n))%hues.length]}">${init(n)}</span>`;
const sIcon={"Completed":"check","In Progress":"play","To Do":"clock"};
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),2200)}

// ---------- Static chrome ----------
document.querySelectorAll(".nav[data-view]").forEach(b=>{const v=b.dataset.view;b.innerHTML=ic(v==="home"?"home":v==="tasks"?"tasks":"users",24)+`<span>${v[0].toUpperCase()+v.slice(1)}</span>`;b.setAttribute("aria-label",v)});
$("#out").innerHTML=ic("power",24)+"<span>Sign Out</span>";$("#out").setAttribute("aria-label","Sign out");

// ---------- Views ----------
function filtered(){const q=state.q.toLowerCase();return state.tasks.filter(t=>(t.title+t.desc+t.who+t.pri+t.st).toLowerCase().includes(q))}

function tasksView(){
  const list=filtered(),pages=Math.max(1,Math.ceil(list.length/state.per));
  state.page=Math.min(state.page,pages);
  const slice=list.slice((state.page-1)*state.per,state.page*state.per);
  $("#main").innerHTML=`<h1>Tasks</h1>
  <div class="top"><label class="search">${ic("search")}<input id="q" type="search" placeholder="Search tasks..." value="${esc(state.q)}" aria-label="Search tasks"></label>
  <button class="create" id="new">Create Task ${ic("plus")}</button></div>
  <div class="card"><div class="grid head"><span>Assigned<br>Member</span><span>Title</span><span>Priority</span><span>Due Date</span><span>Status</span><span></span></div>
  <div class="rows">${slice.map(t=>{const k=t.st.replace(" ","");return `<div class="grid row">
   <div class="who">${avatar(t.who)}${esc(t.who)}</div>
   <div class="t"><b>${esc(t.title)}</b><small>${esc(t.desc)}</small></div>
   <div><span class="pill p-${t.pri}">${t.pri}</span></div>
   <div><span class="pill date">${fmt(t.due)}</span></div>
   <div><button class="pill s-${k}" data-cycle="${t.id}" title="Click to change status">${t.st} ${ic(sIcon[t.st],14)}</button></div>
   <div class="acts"><button class="ib" data-edit="${t.id}" aria-label="Edit ${esc(t.title)}">${ic("edit")}</button><button class="ib del" data-del="${t.id}" aria-label="Delete ${esc(t.title)}">${ic("trash")}</button></div></div>`}).join("")||`<div class="empty">No tasks match "${esc(state.q)}". Try a different search or create a new task.</div>`}</div></div>
  <div class="pager"><button data-page="${state.page-1}" ${state.page===1?"disabled":""} aria-label="Previous page">${ic("left")}</button>
  ${Array.from({length:pages},(_,i)=>`<button data-page="${i+1}" class="${state.page===i+1?"on":""}">${i+1}</button>`).join("")}
  <button data-page="${state.page+1}" ${state.page===pages?"disabled":""} aria-label="Next page">${ic("right")}</button></div>`;
  const q=$("#q");if(document.activeElement===document.body&&state.q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}
}
function homeView(){
  const c=s=>state.tasks.filter(t=>t.st===s).length;
  $("#main").innerHTML=`<h1>Home</h1><div class="stats"><div class="stat"><b>${state.tasks.length}</b><span>Total tasks</span></div><div class="stat"><b>${c("To Do")}</b><span>To do</span></div><div class="stat"><b>${c("In Progress")}</b><span>In progress</span></div><div class="stat"><b>${c("Completed")}</b><span>Completed</span></div></div>`;
}
function membersView(){
  $("#main").innerHTML=`<h1>Members</h1>`+memberList.map(m=>`<div class="mem">${avatar(m.fullName)}${esc(m.fullName)}<span>${state.tasks.filter(t=>t.whoId===m.id).length} tasks</span></div>`).join("");
}
function render(){
  document.querySelectorAll(".nav[data-view]").forEach(b=>b.classList.toggle("on",b.dataset.view===state.view));
  ({tasks:tasksView,home:homeView,members:membersView})[state.view]();
}

// ---------- Create / edit dialog ----------
function taskDialog(id){
  const t=id?state.tasks.find(x=>x.id===id):{whoId:me.id,title:"",desc:"",pri:"Medium",due:new Date(Date.now()+7*864e5).toISOString().slice(0,10),st:"To Do"};
  const opt=(arr,v)=>arr.map(a=>`<option ${a===v?"selected":""}>${a}</option>`).join("");
  const memberOpt=memberList.map(m=>`<option value="${m.id}" ${m.id===t.whoId?"selected":""}>${esc(m.fullName)}</option>`).join("");
  const d=$("#dlg");
  d.innerHTML=`<h2>${id?"Edit Task":"Create Task"}</h2>
  <label for="f-title">Title</label><input id="f-title" value="${esc(t.title)}">
  <label for="f-desc">Description</label><input id="f-desc" value="${esc(t.desc)}">
  <label for="f-who">Assigned member</label><select id="f-who">${memberOpt}</select>
  <div class="two"><div><label for="f-pri">Priority</label><select id="f-pri">${opt(["Critical","High","Medium","Low"],t.pri)}</select></div>
  <div><label for="f-st">Status</label><select id="f-st">${opt(STATUS,t.st)}</select></div></div>
  <label for="f-due">Due date</label><input id="f-due" type="date" value="${t.due}">
  <p id="err" style="color:var(--red);font-size:.85rem;margin-top:10px"></p>
  <div class="foot"><button class="ghost" value="x">Cancel</button><button class="create" id="save">${id?"Save changes":"Create task"}</button></div>`;
  d.showModal();
  d.onclick=async e=>{
    if(e.target.value==="x")d.close();
    if(e.target.id==="save"){
      const title=$("#f-title").value.trim(),due=$("#f-due").value;
      if(!title)return $("#err").textContent="Enter a title for the task.";
      if(!due)return $("#err").textContent="Pick a due date.";
      const selectedStatus=$("#f-st").value;
      const body={title,description:$("#f-desc").value.trim(),assignedTo:+$("#f-who").value,priority:$("#f-pri").value,status:selectedStatus==="To Do"?"Pending":selectedStatus,dueDate:due};
      const btn=e.target;btn.disabled=true;
      try{
        const saved=fromApi(await api(id?`/tasks/${id}`:"/tasks",{method:id?"PUT":"POST",body}));
        if(id)state.tasks=state.tasks.map(x=>x.id===id?saved:x);else state.tasks.unshift(saved);
        d.close();toast(id?"Task updated":"Task created");render();
      }catch(err){$("#err").textContent=err.message;btn.disabled=false}
    }
  };
}

// ---------- Delete confirmation (in-page, so it works in sandboxed previews) ----------
function askDelete(id){
  const t=state.tasks.find(x=>x.id===id),d=$("#dlg");
  d.innerHTML=`<h2>Delete task?</h2><p>"${esc(t.title)}" will be removed from the list.</p><div class="foot"><button class="ghost" value="x">Cancel</button><button class="create" id="confirm-del">Delete task</button></div>`;
  d.showModal();
  d.onclick=async e=>{
    if(e.target.value==="x")d.close();
    if(e.target.id==="confirm-del"){
      try{await api(`/tasks/${id}`,{method:"DELETE"});state.tasks=state.tasks.filter(x=>x.id!==id);d.close();toast("Task deleted");render()}
      catch(err){d.close();toast(err.message)}
    }
  };
}

// ---------- Click the status pill to move To Do -> In Progress -> Completed ----------
async function cycleStatus(id){
  const t=state.tasks.find(x=>x.id===id);if(!t)return;
  const next=STATUS[(STATUS.indexOf(t.st)+1)%3];
  try{
    const saved=fromApi(await api(`/tasks/${id}/status`,{method:"PATCH",body:{status:next==="To Do"?"Pending":next}}));
    state.tasks=state.tasks.map(x=>x.id===id?saved:x);toast(`Marked ${next.toLowerCase()}`);render();
  }catch(err){toast(err.message)}
}

// ---------- Events ----------
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const d=b.dataset;
  if(d.view){state.view=d.view;render()}
  else if(d.page){state.page=+d.page;render()}
  else if(d.edit)taskDialog(+d.edit);
  else if(d.del)askDelete(+d.del);
   else if(d.cycle)cycleStatus(+d.cycle);
  else if(b.id==="new")taskDialog();
  else if(b.id==="out")signOut();
});
document.addEventListener("input",e=>{if(e.target.id==="q"){state.q=e.target.value;state.page=1;const pos=e.target.selectionStart;tasksView();const q=$("#q");q.focus();q.setSelectionRange(pos,pos)}});
render();

// ---------- Auth: your login page; first visit lands here after the splash ----------
// Frontend-only placeholder. Replace the checks in the submit handlers with real API calls.
const KEY="staypulse-user";
const getUser=()=>{try{return localStorage.getItem(KEY)}catch(e){return null}};
const setUser=v=>{try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}};
const authCard=$("#authCard"),tabs=document.querySelectorAll("#authCard [data-mode]");
function setMode(isSignup){
  authCard.classList.toggle("signup",isSignup);authCard.classList.toggle("signin",!isSignup);
  tabs.forEach(b=>b.classList.toggle("active",(b.dataset.mode==="signup")===isSignup));
  document.querySelectorAll(".card-hero-content").forEach((h,i)=>h.classList.toggle("active",i===(isSignup?1:0)));
}
tabs.forEach(t=>t.addEventListener("click",()=>setMode(t.dataset.mode==="signup")));
function lock(on){document.body.classList.toggle("locked",on);if(on)setTimeout(()=>$("#si-email").focus(),50)}
function signOut(){
  setToken(null);me=null;state.tasks=[];memberList=[];members=[];
  playSplash(()=>toast("You have been signed out"));
  // swap to the login page only once the splash fully covers the screen
  setTimeout(()=>{
    state.view="home";
    document.querySelectorAll("#login input").forEach(i=>i.value="");
    document.querySelectorAll(".auth-err").forEach(p=>p.textContent="");
    setMode(false);lock(true);
  },750);
}
async function enter(auth,msg){
  setToken(auth.token);me=auth.user;
  await loadData();
  state.view="home";lock(false);render();toast(msg);
}
async function submitAuth(btn,errEl,path,body,msg){
  if(btn.disabled)return;
  btn.disabled=true;errEl.textContent="";
  try{const auth=await api(path,{method:"POST",body});await enter(auth,msg(auth.user))}
  catch(e){errEl.textContent=e.message;setToken(null)}
  finally{btn.disabled=false}
}
async function submitRegistration(btn,errEl,body){
  if(btn.disabled)return;
  btn.disabled=true;errEl.textContent="";
  try{
    await api("/auth/register",{method:"POST",body});
    $("#si-email").value=body.email;
    $("#si-pass").value="";
    $("#su-pass").value="";
    setMode(false);
    $("#si-err").textContent="Account created. Please log in.";
  }catch(e){errEl.textContent=e.message}
  finally{btn.disabled=false}
}
function doSignin(){
  const email=$("#si-email").value.trim(),pass=$("#si-pass").value,err=$("#si-err");
  if(!email)return err.textContent="Enter your email.";
  if(!pass)return err.textContent="Enter your password.";
  submitAuth($("#signin-btn"),err,"/auth/login",{email,password:pass},u=>"Logged in as "+u.email);
}
function doSignup(){
  const name=$("#su-name").value.trim(),email=$("#su-email").value.trim(),pass=$("#su-pass").value,err=$("#su-err");
  if(!name)return err.textContent="Enter your full name.";
  if(!email)return err.textContent="Enter your email.";
  if(pass.length<8)return err.textContent="Password must be at least 8 characters.";
  submitRegistration($("#signup-btn"),err,{fullName:name,email,password:pass});
}
// click + Enter (not form "submit", which some previews block)
$("#signin-btn").addEventListener("click",doSignin);
$("#signup-btn").addEventListener("click",doSignup);
$("#signin-form").addEventListener("keydown",e=>{if(e.key==="Enter")doSignin()});
$("#signup-form").addEventListener("keydown",e=>{if(e.key==="Enter")doSignup()});
// ---------- Forgot password (demo: shows a confirmation, sends nothing) ----------
function forgotDialog(prefill){
  const d=$("#dlg");
  d.innerHTML=`<h2>Reset password</h2><p style="font-size:.9rem;margin-bottom:6px">Enter your email and we will send you a link to reset your password.</p>
  <label for="fp-email">Email</label><input id="fp-email" value="${esc(prefill)}" autocomplete="email">
  <p id="fp-err" style="font-size:.85rem;font-weight:700;min-height:1.2em;margin-top:10px"></p>
  <div class="foot"><button class="ghost" value="x">Cancel</button><button class="create" id="fp-send">Send reset link</button></div>`;
  d.showModal();
  d.onclick=e=>{
    if(e.target.value==="x")d.close();
    if(e.target.id==="fp-send"){
      const em=$("#fp-email").value.trim();
      if(!em)return $("#fp-err").textContent="Enter the email you signed up with.";
      d.close();toast("If "+em+" has an account, a reset link is on its way");
    }
  };
  d.onkeydown=e=>{if(e.key==="Enter"&&e.target.id==="fp-email")$("#fp-send").click()};
}
document.querySelectorAll("[data-forgot]").forEach(b=>b.addEventListener("click",()=>forgotDialog($("#"+b.dataset.forgot).value.trim())));

// On page load: if a saved token is still valid, skip the login page.
async function boot(){
  if(!getToken())return lock(true);
  try{const r=await api("/auth/me");me=r.user;await loadData();lock(false);render()}
  catch(e){setToken(null);lock(true)}
}
boot();

// ---------- Splash: shows on every load/refresh ----------
const splash=$("#splash"),cv=$("#flow"),cx=cv.getContext("2d");
const reduceMotion=matchMedia("(prefers-reduced-motion:reduce)").matches;
const SPLASH_MS=5800;                       // total time the splash stays up
// strands: same layout every play (seeded), they fly in from scattered positions and settle into a ring
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const strands=Array.from({length:150},(_,i)=>({a:i/150*Math.PI*2+(rnd()-.5)*.03,len:.8+rnd()*.5,w:.8+rnd()*.9,sx:(rnd()-.5)*2.2,sy:(rnd()-.5)*1.6,sa:(rnd()-.5)*3.2,d:rnd()*.35}));
const glow=document.createElement("canvas");glow.width=glow.height=48;
{const g=glow.getContext("2d"),r=g.createRadialGradient(24,24,0,24,24,24);r.addColorStop(0,"rgba(254,202,202,1)");r.addColorStop(.3,"rgba(248,113,113,.55)");r.addColorStop(1,"rgba(220,38,38,0)");g.fillStyle=r;g.fillRect(0,0,48,48)}
let W=0,H=0,DPR=1,raf=0,t0=0,running=false,tHide,tStop,tCanvas,tType;
function sizeCanvas(){DPR=Math.min(window.devicePixelRatio||1,2);W=cv.width=Math.round(innerWidth*DPR);H=cv.height=Math.round(innerHeight*DPR)}
function frame(now){
  const t=(now-t0)/1000,p=1-Math.pow(1-Math.min(t/2.3,1),3);
  const mx=W*.5,my=H*.46,R=Math.min(W,H)*.17;
  cx.clearRect(0,0,W,H);
  // soft shadow under and inside the ring
  cx.save();cx.translate(mx,my+R*1.9);cx.scale(1,.28);
  let g=cx.createRadialGradient(0,0,0,0,0,R*2.1);g.addColorStop(0,`rgba(0,0,0,${.16*p})`);g.addColorStop(1,"rgba(0,0,0,0)");
  cx.fillStyle=g;cx.beginPath();cx.arc(0,0,R*2.1,0,7);cx.fill();cx.restore();
  g=cx.createRadialGradient(mx,my,0,mx,my,R*1.05);g.addColorStop(0,`rgba(0,0,0,${.2*p})`);g.addColorStop(1,"rgba(0,0,0,0)");
  cx.fillStyle=g;cx.beginPath();cx.arc(mx,my,R*1.05,0,7);cx.fill();
  // thin light spokes around the ring
  const ta=Math.max(0,Math.min(1,(p-.55)/.45));
  if(ta>0){cx.strokeStyle=`rgba(255,255,255,${.9*ta})`;cx.lineWidth=1.2*DPR;cx.beginPath();
    for(let i=0;i<72;i++){const a=i/72*Math.PI*2-t*.04,r0=R*1.85,r1=R*(i%3?1.98:2.1);cx.moveTo(mx+Math.cos(a)*r0,my+Math.sin(a)*r0);cx.lineTo(mx+Math.cos(a)*r1,my+Math.sin(a)*r1)}cx.stroke()}
  // strands
  cx.lineCap="round";
  for(const s of strands){
    const q=Math.max(0,Math.min(1,p*1.3-s.d)),e=1-Math.pow(1-q,3);
    const ang=s.a+t*.06+s.sa*(1-e),r0=R*(1+.04*Math.sin(t*1.5+s.a*3)*e),len=R*.55*s.len*(.55+.45*e);
    const ox=s.sx*(1-e)*W*.35,oy=s.sy*(1-e)*H*.3,bend=(1-e)*1.2+.08*Math.sin(t*2+s.a*5);
    const x0=mx+Math.cos(ang)*r0+ox,y0=my+Math.sin(ang)*r0+oy;
    const x1=mx+Math.cos(ang+bend*.15)*(r0+len)+ox,y1=my+Math.sin(ang+bend*.15)*(r0+len)+oy;
    const cxp=mx+Math.cos(ang+bend*.08)*(r0+len*.5)+ox,cyp=my+Math.sin(ang+bend*.08)*(r0+len*.5)+oy;
    const gr=cx.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,"#450a0a");gr.addColorStop(.5,"#dc2626");gr.addColorStop(1,"#f87171");
    cx.globalAlpha=.4+.6*e;cx.strokeStyle=gr;cx.lineWidth=(1.2+s.w)*DPR;
    cx.beginPath();cx.moveTo(x0,y0);cx.quadraticCurveTo(cxp,cyp,x1,y1);cx.stroke();
    const gs=(9+7*s.w)*DPR;cx.globalAlpha=.9*(.5+.5*e);cx.drawImage(glow,x1-gs,y1-gs,gs*2,gs*2);
  }
  cx.globalAlpha=1;
  if(!reduceMotion&&running)raf=requestAnimationFrame(frame);
}
// Plays the splash. Used on every page load and every time the user returns to the login page.
function playSplash(after){
  clearTimeout(tHide);clearTimeout(tStop);clearTimeout(tCanvas);clearTimeout(tType);
  splash.classList.remove("hide");
  sizeCanvas();cancelAnimationFrame(raf);running=true;t0=performance.now();
  reduceMotion?frame(t0+SPLASH_MS):raf=requestAnimationFrame(frame);
  const type=$("#sp-type");type.className="";cv.classList.remove("gone");
  if(reduceMotion){cv.classList.add("gone");type.classList.add("on")}
  else{
    tCanvas=setTimeout(()=>cv.classList.add("gone"),2400);
    tType=setTimeout(()=>type.classList.add("on"),3300);
  }
  tHide=setTimeout(()=>{splash.classList.add("hide");if(after)after();tStop=setTimeout(()=>{running=false;cancelAnimationFrame(raf)},800)},SPLASH_MS);
}
addEventListener("resize",()=>{if(running)sizeCanvas()});
playSplash();
