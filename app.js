{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n||0);
const pd=s=>{const[y,m,d]=String(s||'').split('-').map(Number);return y?new Date(y,m-1,d):null};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const num=s=>{s=String(s??'').trim();if(!s)return'';const n=Math.round(parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'))*100)/100;return isNaN(n)?NaN:n};
const MON=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];

/* ---------- Status ----------
 gespeichert wird state: open | scanned | unscanned | unused
 angezeigt wird: up (anstehend), ask (zu klären), ok, warn, no */
const ST={
 open:{k:'up',l:'Anstehend',f:'Anstehend / noch offen'},
 scanned:{k:'ok',l:'Kontrolliert',f:'Gefahren und kontrolliert'},
 unscanned:{k:'warn',l:'Nicht kontrolliert',f:'Gefahren, nicht kontrolliert'},
 unused:{k:'no',l:'Nicht benutzt',f:'Nicht benutzt'}
};
const REF={'':'Erstattung prüfen',req:'Erstattung beantragt',got:'Erstattet',none:'Keine Erstattung'};
function stateOf(t){if(ST[t.state])return t.state;return t.used?(t.scanned?'scanned':'unscanned'):'open'}
function shown(t){const s=stateOf(t);if(s==='open'&&t.date<today())return{k:'ask',l:'Zu klären'};return ST[s]}
function withState(t,s){return{...t,state:s,used:s==='scanned'||s==='unscanned',scanned:s==='scanned',updated:Date.now()}}

let tickets=[],filter='up',editing=null,lastDel=null,store=null,loaded=false,openPick=null;

/* ---------- Speicher ----------
 Die Tickets liegen immer auch auf dem Gerät, damit die App offline funktioniert.
 Ist Supabase eingerichtet (config.js), werden Änderungen in einer Warteschlange
 gesammelt und hochgeladen, sobald Internet da ist. */
const CFG=window.ZT_CONFIG||{};
const sb=(CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase)?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey):null;
const K={list:'zt.tickets',queue:'zt.queue',owner:'zt.owner'};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let user=null,syncing=false,lastSync=0,syncErr='',queue=ls.get(K.queue,[]);
const opId=o=>o.op==='up'?o.t.id:o.id;
function persist(){ls.set(K.list,tickets);ls.set(K.queue,queue)}
function apply(o){tickets=tickets.filter(x=>x.id!==opId(o));if(o.op==='up')tickets.push(o.t)}
function change(o){apply(o);if(sb){queue=queue.filter(q=>opId(q)!==opId(o));queue.push(o)}persist();renderAll();sync();return Promise.resolve()}
store={save:t=>change({op:'up',t}),del:id=>change({op:'del',id})};

async function sync(){
 if(!sb||!user||user.offline||syncing||!navigator.onLine){showSync();return}
 syncing=true;showSync();
 try{
  while(queue.length){
   const o=queue[0];
   const r=o.op==='up'
    ?await sb.from('tickets').upsert({user_id:user.id,id:o.t.id,data:o.t,updated_at:new Date().toISOString()},{onConflict:'user_id,id'})
    :await sb.from('tickets').delete().eq('id',o.id);
   if(r.error)throw r.error;
   if(queue[0]===o)queue.shift();persist();
  }
  const{data,error}=await sb.from('tickets').select('data');
  if(error)throw error;
  tickets=data.map(r=>r.data);queue.forEach(apply);persist();
  lastSync=Date.now();syncErr='';renderAll();
 }catch(e){syncErr=(e&&e.message)||String(e)}
 syncing=false;showSync();
 if(queue.length&&!syncErr&&navigator.onLine)sync();
}
function showSync(){
 const ind=$('#syncInd'),w=$('#where');
 let s='';
 if(!navigator.onLine)s='Offline';
 else if(syncErr)s='Sync-Fehler';
 else if(queue.length)s='Sync…';
 ind.textContent=s;ind.hidden=!s||!sb;
 if(!sb){w.textContent='Nur auf diesem Gerät gespeichert. (Online-Speicher ist noch nicht eingerichtet.)';$('#acct').hidden=true;return}
 $('#acct').hidden=!user;
 if(!user){w.textContent='Nicht angemeldet.';return}
 $('#acctMail').textContent=user.email||'';
 const parts=['Deine Tickets werden mit deinem Konto abgeglichen und sind auf jedem Gerät verfügbar, auf dem du angemeldet bist.'];
 if(queue.length)parts.push(queue.length+(queue.length===1?' Änderung wartet':' Änderungen warten')+' auf Internet.');
 if(lastSync)parts.push('Zuletzt abgeglichen: '+new Date(lastSync).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr.');
 if(syncErr)parts.push('Fehler: '+syncErr);
 w.textContent=parts.join(' ');
}

/* ---------- Anmeldung ---------- */
function setUser(u){
 const prev=user&&user.id;user=u;
 if(!u){$('#login').hidden=false;showSync();return}
 $('#login').hidden=true;
 if(ls.get(K.owner,null)!==u.id){tickets=[];queue=[];ls.set(K.owner,u.id);persist()}
 else tickets=ls.get(K.list,[]);
 loaded=true;renderAll();
 if(prev!==u.id||!u.offline)sync();
}
async function initAuth(){
 if(!sb){tickets=ls.get(K.list,[]);loaded=true;renderAll();showSync();return}
 let session=null;
 try{session=(await sb.auth.getSession()).data.session}catch(e){}
 const owner=ls.get(K.owner,null);
 if(session)setUser(session.user);
 else if(owner&&!navigator.onLine)setUser({id:owner,offline:true}); // offline: mit gespeicherten Daten weiterarbeiten
 else setUser(null);
 sb.auth.onAuthStateChange((ev,s)=>{if(s)setUser(s.user);else if(ev==='SIGNED_OUT')setUser(null)});
}
$('#loginFrm').addEventListener('submit',async e=>{
 e.preventDefault();
 const mode=e.submitter&&e.submitter.dataset.mode||'in',m=$('#loginMsg');
 const email=$('#l-mail').value.trim(),password=$('#l-pass').value;
 if(!email||password.length<6){m.textContent='Bitte E-Mail und ein Passwort mit mindestens 6 Zeichen eingeben.';return}
 m.textContent=mode==='up'?'Konto wird erstellt…':'Anmelden…';
 const r=mode==='up'?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
 if(r.error){m.textContent=r.error.message==='Invalid login credentials'?'E-Mail oder Passwort stimmt nicht.':'Fehler: '+r.error.message;return}
 if(mode==='up'&&!r.data.session){m.textContent='Fast geschafft: Bestätige den Link in der E-Mail, die du gerade bekommen hast. Danach hier anmelden.';return}
 m.textContent='';$('#l-pass').value='';
});
let outArmed=0;
$('#logout').addEventListener('click',async()=>{
 const b=$('#logout');
 if(Date.now()-outArmed>4000){outArmed=Date.now();b.textContent=queue.length?'Achtung: '+queue.length+' Änderungen nicht hochgeladen. Trotzdem abmelden?':'Wirklich abmelden? Nochmal tippen';return}
 outArmed=0;b.textContent='Abmelden';
 [K.list,K.queue,K.owner].forEach(ls.del);tickets=[];queue=[];
 try{await sb.auth.signOut({scope:'local'})}catch(e){}
 setUser(null);renderAll();
});
window.addEventListener('online',async()=>{
 if(sb&&user&&user.offline){try{const s=(await sb.auth.getSession()).data.session;setUser(s?s.user:null)}catch(e){}}
 sync();
});
window.addEventListener('offline',showSync);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sync()});
setInterval(()=>{if(document.visibilityState==='visible')sync()},60000);

/* ---------- Navigation ---------- */
const VIEWS={tickets:'Tickets',neu:'Neues Ticket',statistik:'Statistik',einstellungen:'Einstellungen'};
function route(){
 let v=location.hash.slice(1);if(!VIEWS[v])v='tickets';
 if(v==='neu'&&!editing)fillForm(null);
 if(v!=='neu')editing=null;
 document.querySelectorAll('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));
 document.querySelectorAll('nav.tabs a').forEach(a=>{if(a.dataset.v===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 $('#title').textContent=v==='neu'&&editing?'Ticket bearbeiten':VIEWS[v];
 $('#tbBtn').hidden=v!=='neu';
 $('#main').scrollTop=0;
}
function go(v){if(location.hash==='#'+v)route();else location.hash=v}
window.addEventListener('hashchange',route);
$('#tbBtn').addEventListener('click',()=>{editing=null;go('tickets')});
function edit(t){editing=t;fillForm(t);go('neu')}

/* ---------- Tickets-Ansicht ---------- */
const asc=(a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''));
const subline=t=>[t.train,t.time,t.tarif,t.cls==='1'?'1. Kl.':'2. Kl.',t.seat].filter(Boolean).join(' · ');
function item(t){
 const d=pd(t.date),s=shown(t),st=stateOf(t);
 const pick=openPick===t.id?`<div class="pick">${Object.entries(ST).map(([k,v])=>`<button type="button" class="s-${v.k}" data-a="set" data-s="${k}" aria-pressed="${st===k}"><i></i>${v.f}</button>`).join('')}</div>`:'';
 const ref=st==='unused'?`<span class="pill ref s-${t.refund==='got'?'ok':t.refund==='none'?'no':'warn'}">${esc(REF[t.refund||''])}${t.refund==='got'&&t.refAmt?' · '+esc(eur(t.refAmt)):''}</span>`:'';
 return `<article class="tk s-${s.k}" data-id="${esc(t.id)}">
  <div class="date"><b>${d?d.getDate():'?'}</b><span>${d?MON[d.getMonth()]+' '+String(d.getFullYear()).slice(2):''}</span></div>
  <div class="mid" data-a="edit"><h3>${esc(t.from)} → ${esc(t.to)}</h3><div class="sub">${esc(subline(t))}</div></div>
  <div class="pr">${t.price!==''&&t.price!=null?esc(eur(t.price)):'–'}</div>
  <div class="row2"><button type="button" class="pill" data-a="pick" aria-expanded="${openPick===t.id}"><i></i>${s.l} ▾</button>${ref}</div>
  ${pick}</article>`;
}
function renderTickets(){
 const td=today();
 const by=k=>tickets.filter(t=>shown(t).k===k);
 const up=by('up'),ask=by('ask').sort(asc),warn=by('warn'),no=by('no');
 const noVal=no.reduce((s,t)=>s+(+t.price||0),0);

 // Badge
 $('#badge').hidden=!ask.length;$('#badge').textContent=ask.length;

 // Nächste Fahrt
 const nx=up.filter(t=>t.date>=td).sort(asc)[0],n=$('#next');
 if(loaded&&nx){
  const d=pd(nx.date),days=Math.round((d-pd(td))/864e5);
  const when=days===0?'Heute':days===1?'Morgen':'In '+days+' Tagen';
  n.className='next';n.dataset.id=nx.id;
  n.innerHTML=`<span class="lab">Nächste Fahrt · ${esc(when)}</span>
   <div class="rt"><h2>${esc(nx.from)}</h2><div class="arrow"></div><h2 class="r">${esc(nx.to)}</h2></div>
   <div class="info"><span><b>${esc(d.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'}))}</b></span>${nx.time?`<span>ab <b>${esc(nx.time)}</b></span>`:''}${nx.train?`<span><b>${esc(nx.train)}</b></span>`:''}${nx.seat?`<span>Platz <b>${esc(nx.seat)}</b></span>`:''}</div>`;
 }else if(loaded){n.className='next none';n.dataset.id='';n.innerHTML='<span class="lab">Keine anstehende Fahrt.</span>'}

 // Übersicht
 $('#mini').innerHTML=loaded?`
  <button type="button" class="s-up" data-go="up"><b>${up.length}</b><span>anstehend</span></button>
  <button type="button" class="s-ask" data-go="ask"><b>${ask.length}</b><span>zu klären</span></button>
  <button type="button" class="s-warn" data-go="done"><b>${warn.length}</b><span>nicht kontrolliert</span></button>
  <button type="button" class="s-no" data-go="no"><b>${no.length}</b><span>nicht benutzt${no.length?' · '+esc(eur(noVal)):''}</span></button>`:'';

 // Zu klären
 $('#ask').innerHTML=ask.length?`<section class="ask" id="askbox"><h3>Zu klären (${ask.length})</h3><p>Diese Fahrten liegen in der Vergangenheit. Wie war es?</p>
  ${ask.map(t=>`<div class="aq" data-id="${esc(t.id)}"><h4>${esc(t.from)} → ${esc(t.to)}</h4><div class="sub">${esc(pd(t.date).toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'}))}${t.train?' · '+esc(t.train):''}${t.price!==''&&t.price!=null?' · '+esc(eur(t.price)):''}</div>
   <div class="q">Bist du gefahren?</div>
   <div class="ans"><button type="button" class="s-ok" data-s="scanned"><i></i>Ja, kontrolliert</button><button type="button" class="s-warn" data-s="unscanned"><i></i>Ja, ohne Kontrolle</button><button type="button" class="s-no" data-s="unused"><i></i>Nein, nicht benutzt</button></div></div>`).join('')}</section>`:'';

 // Liste
 const q=$('#q').value.trim().toLowerCase();
 const match=t=>!q||[t.from,t.to,t.train,t.book,t.note,t.seat,t.tarif].join(' ').toLowerCase().includes(q);
 let arr=tickets.filter(match);
 if(filter==='up')arr=arr.filter(t=>shown(t).k==='up').sort(asc);
 else if(filter==='done')arr=arr.filter(t=>['ok','warn'].includes(shown(t).k)).sort((a,b)=>asc(b,a));
 else if(filter==='no')arr=arr.filter(t=>shown(t).k==='no').sort((a,b)=>asc(b,a));
 else arr=arr.sort((a,b)=>asc(b,a));
 const msg={up:'Keine anstehenden Fahrten.',done:'Noch keine gefahrenen Tickets.',no:'Keine ungenutzten Tickets – sehr gut.',all:'Kein Ticket passt.'};
 let html='';
 if(!loaded)html='';
 else if(!tickets.length)html=`<div class="empty"><h3>Noch keine Tickets</h3><p>Tippe unten auf <b>Neu</b>, um deine erste Fahrkarte einzutragen.</p></div>`;
 else if(!arr.length)html=`<div class="empty"><p>${q?'Kein Ticket passt zur Suche.':msg[filter]}</p></div>`;
 else{let last='';arr.forEach(t=>{const d=pd(t.date),g=d?d.toLocaleDateString('de-DE',{month:'long',year:'numeric'}):'';if(g!==last){html+=`<div class="gh">${esc(g)}</div>`;last=g}html+=item(t)})}
 $('#list').innerHTML=html;
}
function setFilter(f){filter=f;document.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===f));renderTickets()}
$('#list').addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b||!store)return;
 const t=tickets.find(x=>x.id===b.closest('.tk').dataset.id);if(!t)return;
 const a=b.dataset.a;
 if(a==='edit')edit(t);
 if(a==='pick'){openPick=openPick===t.id?null:t.id;renderTickets()}
 if(a==='set'){openPick=null;const s=b.dataset.s;store.save(withState(t,s));if(s==='unused')toast('Als nicht benutzt markiert. Tippe aufs Ticket, um die Erstattung einzutragen.')}
});
$('#ask').addEventListener('click',e=>{
 const b=e.target.closest('[data-s]');if(!b||!store)return;
 const t=tickets.find(x=>x.id===b.closest('.aq').dataset.id);if(!t)return;
 store.save(withState(t,b.dataset.s));
 toast(t.from+' → '+t.to+': '+ST[b.dataset.s].f+'.');
});
$('#mini').addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b)return;
 if(b.dataset.go==='ask'){const a=$('#askbox');if(a)a.scrollIntoView({behavior:'smooth',block:'start'});return}
 setFilter(b.dataset.go);$('.seg').scrollIntoView({behavior:'smooth',block:'start'});
});
$('#next').addEventListener('click',()=>{const t=tickets.find(x=>x.id===$('#next').dataset.id);if(t)edit(t)});
document.querySelectorAll('.seg button').forEach(b=>b.addEventListener('click',()=>setFilter(b.dataset.f)));
$('#q').addEventListener('input',renderTickets);

/* ---------- Formular ---------- */
$('#f-state').innerHTML=Object.entries(ST).map(([k,v])=>`<label class="s-${v.k}"><input type="radio" name="state" value="${k}"><i></i>${v.f}</label>`).join('');
const F=['from','to','date','time','train','price','tarif','cls','seat','book','note','refund','refAmt'];
const curState=()=>(document.querySelector('input[name=state]:checked')||{}).value||'open';
const syncRef=()=>{$('#refbox').hidden=curState()!=='unused'};
$('#f-state').addEventListener('change',syncRef);
function fillForm(t){
 F.forEach(k=>{let v=t?(t[k]??''):'';if((k==='price'||k==='refAmt')&&v!=='')v=String(v).replace('.',',');$('#f-'+k).value=v});
 if(!t){$('#f-date').value=today();$('#f-cls').value='2'}
 const s=t?stateOf(t):'open';document.querySelectorAll('input[name=state]').forEach(r=>r.checked=r.value===s);syncRef();
 $('#ferr').textContent='';$('#delBtn').hidden=!t;
 $('#saveBtn').textContent=t?'Änderungen speichern':'Ticket speichern';
}
$('#frm').addEventListener('submit',async e=>{
 e.preventDefault();if(!store)return;
 const v={};F.forEach(k=>v[k]=$('#f-'+k).value.trim());
 if(!v.from||!v.to||!v.date){$('#ferr').textContent='Bitte mindestens Von, Nach und Datum ausfüllen.';return}
 v.price=num(v.price);v.refAmt=num(v.refAmt);
 if(Number.isNaN(v.price)||Number.isNaN(v.refAmt)){$('#ferr').textContent='Ein Betrag ist keine Zahl.';return}
 const t=withState({...(editing||{}),...v,id:editing?editing.id:uid(),created:editing?.created||Date.now()},curState());
 try{await store.save(t);const wasEdit=!!editing;editing=null;go('tickets');toast(wasEdit?'Änderungen gespeichert.':'Ticket gespeichert.')}
 catch(err){$('#ferr').textContent='Speichern fehlgeschlagen: '+(err&&err.message||err)}
});
$('#delBtn').addEventListener('click',()=>{
 if(!editing)return;const t=editing;lastDel=[t];store.del(t.id);editing=null;go('tickets');
 toast('Ticket '+t.from+' → '+t.to+' gelöscht.',true);
});

/* ---------- Statistik ---------- */
function renderStats(){
 const el=$('#stats');
 if(!tickets.length){el.innerHTML=`<div class="empty"><h3>Noch keine Daten</h3><p>Sobald du Tickets einträgst, siehst du hier deine Ausgaben.</p></div>`;return}
 const sum=tickets.reduce((s,t)=>s+(+t.price||0),0);
 const yr=String(new Date().getFullYear()),yrSum=tickets.filter(t=>(t.date||'').startsWith(yr)).reduce((s,t)=>s+(+t.price||0),0);
 // Status-Verteilung
 const groups=[['up','Anstehend'],['ask','Zu klären'],['ok','Gefahren, kontrolliert'],['warn','Gefahren, nicht kontrolliert'],['no','Nicht benutzt']].map(([k,l])=>({k,l,n:tickets.filter(t=>shown(t).k===k).length}));
 const g=k=>groups.find(x=>x.k===k).n,driven=g('ok')+g('warn');
 // Ungenutzt / Erstattung
 const no=tickets.filter(t=>stateOf(t)==='unused');
 const noVal=no.reduce((s,t)=>s+(+t.price||0),0);
 const got=no.filter(t=>t.refund==='got').reduce((s,t)=>s+(+t.refAmt||0),0);
 const req=no.filter(t=>t.refund==='req'),open=no.filter(t=>!t.refund);
 const lost=no.filter(t=>t.refund==='none').reduce((s,t)=>s+(+t.price||0),0)+no.filter(t=>t.refund==='got').reduce((s,t)=>s+Math.max(0,(+t.price||0)-(+t.refAmt||0)),0);
 // Monate
 const now=new Date(),months=[];
 for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  months.push({l:MON[d.getMonth()]+' '+String(d.getFullYear()).slice(2),v:tickets.filter(t=>(t.date||'').startsWith(k)).reduce((s,t)=>s+(+t.price||0),0)})}
 const mMax=Math.max(1,...months.map(m=>m.v));
 const rm={};tickets.forEach(t=>{const k=t.from+' → '+t.to;rm[k]=rm[k]||{n:0,s:0};rm[k].n++;rm[k].s+=(+t.price||0)});
 const routes=Object.entries(rm).sort((a,b)=>b[1].n-a[1].n||b[1].s-a[1].s).slice(0,5),rMax=routes[0][1].n;
 el.innerHTML=`
  <div class="big"><span>Insgesamt ausgegeben</span><b>${esc(eur(sum))}</b><p>${tickets.length} Tickets · davon ${esc(yr)}: ${esc(eur(yrSum))}</p></div>
  <h3 class="sec">Status deiner Tickets</h3>
  <div class="stbar">${groups.filter(x=>x.n).map(x=>`<span class="s-${x.k}" style="width:${x.n/tickets.length*100}%"></span>`).join('')}</div>
  <div class="legend">${groups.map(x=>`<div class="s-${x.k}"><i></i>${x.l}<b>${x.n}</b></div>`).join('')}</div>
  ${driven?`<p style="margin:12px 0 0;font-size:15px">Bei <b>${Math.round(g('ok')/driven*100)} %</b> deiner Fahrten wurdest du kontrolliert (${g('ok')} von ${driven}).</p>`:''}
  <h3 class="sec">Ungenutzte Tickets</h3>
  ${no.length?`<div class="money"><span style="color:var(--mut);font-size:14px">Wert ungenutzter Tickets</span><div class="tot" style="color:var(--c-no)">${esc(eur(noVal))}</div>
   <div class="rows">
    <div><span>Erstattet</span><b style="color:var(--c-ok)">${esc(eur(got))}</b></div>
    <div><span>Beantragt (${req.length})</span><b>${esc(eur(req.reduce((s,t)=>s+(+t.price||0),0)))}</b></div>
    <div><span>Noch nicht geprüft (${open.length})</span><b>${esc(eur(open.reduce((s,t)=>s+(+t.price||0),0)))}</b></div>
    <div><span>Verloren</span><b style="color:var(--c-no)">${esc(eur(lost))}</b></div>
   </div></div>`:`<p style="color:var(--mut);margin:0">Keine ungenutzten Tickets.</p>`}
  <h3 class="sec">Ausgaben pro Monat</h3>
  <div class="bars">${months.map(m=>`<div class="row"><span class="lab">${esc(m.l)}</span><div class="track"><div class="fill" style="width:${m.v/mMax*100}%"></div></div><span class="v">${esc(eur(m.v))}</span></div>`).join('')}</div>
  <h3 class="sec">Häufigste Strecken</h3>
  <div class="bars">${routes.map(([k,r])=>`<div class="row wide"><span class="name">${esc(k)}</span><div class="track"><div class="fill" style="width:${r.n/rMax*100}%"></div></div><span class="v">${r.n}× · ${esc(eur(r.s))}</span></div>`).join('')}</div>`;
}

/* ---------- Einstellungen ---------- */
$('#exp').addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(JSON.stringify(tickets,null,1));$('#expMsg').textContent=tickets.length+' Tickets kopiert.'}
 catch(e){$('#expMsg').textContent='Kopieren wurde vom Browser blockiert.'}
});
$('#imp').addEventListener('click',async()=>{
 const m=$('#impMsg');m.style.color='';
 let a;try{a=JSON.parse($('#impTxt').value)}catch(e){m.textContent='Der Text ist kein gültiger Export.';return}
 if(!Array.isArray(a)){m.textContent='Der Text ist kein gültiger Export.';return}
 const ok=a.filter(t=>t&&typeof t==='object'&&t.from&&t.to&&t.date).map(t=>({...t,id:String(t.id||uid())}));
 for(const t of ok)await store.save(t);
 m.style.color='var(--ok)';m.textContent=ok.length+' Tickets importiert.';$('#impTxt').value='';
});
let wipeArmed=0;
$('#wipe').addEventListener('click',()=>{
 const b=$('#wipe');
 if(Date.now()-wipeArmed>4000){wipeArmed=Date.now();b.textContent='Wirklich alle löschen? Nochmal tippen';return}
 wipeArmed=0;b.textContent='Alle löschen…';
 lastDel=tickets.slice();lastDel.forEach(t=>store.del(t.id));toast(lastDel.length+' Tickets gelöscht.',true);
});

/* ---------- Toast ---------- */
let tt;
function toast(msg,canUndo){$('#tmsg').textContent=msg;$('#undo').hidden=!canUndo;$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('on'),5000)}
$('#undo').addEventListener('click',()=>{if(lastDel){lastDel.forEach(t=>store.save(t));lastDel=null}$('#toast').classList.remove('on')});

function renderAll(){renderTickets();renderStats()}
renderAll();route();initAuth();

/* ---------- Offline-Fähigkeit ---------- */
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
