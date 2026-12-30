{
const MFA_AN=false; // Zwei-Faktor-Anmeldung in den Einstellungen anzeigen (true) oder ausblenden (false)
/* Sicherheitsnetz: Gehört die Seite zu einer älteren Version als dieses Programm, einmal frisch neu laden. */
if(!document.getElementById('detail')){
 try{if(!sessionStorage.getItem('zt.reload')){sessionStorage.setItem('zt.reload','1');location.reload()}}catch(e){}
 throw new Error('Seite und Programm passen nicht zusammen – bitte neu laden.');
}
try{sessionStorage.removeItem('zt.reload')}catch(e){}
const $=s=>document.querySelector(s);
/* ---------- Rückmeldung: Ladebalken oben, Knöpfe zeigen „läuft …“ ---------- */
// Jede Anfrage ans Internet und jede länger dauernde Aktion nach einem Tippen wird sichtbar:
// oben läuft ein dünner Balken, der gedrückte Knopf bekommt einen Dreh-Kreis und lässt sich nicht doppelt drücken.
let busyN=0,busyT=null;const busyB=new Map();
function busyOn(b){
 if(++busyN===1){clearTimeout(busyT);busyT=setTimeout(()=>document.documentElement.classList.add('loading'),250)}
 if(b){const x=busyB.get(b)||{n:0,t:null};x.n++;clearTimeout(x.t);if(x.n===1)x.t=setTimeout(()=>{b.classList.add('isbusy');b.setAttribute('aria-busy','true')},120);busyB.set(b,x)}
}
function busyOff(b){
 if(busyN>0&&--busyN===0){clearTimeout(busyT);document.documentElement.classList.remove('loading')}
 const x=b&&busyB.get(b);if(x&&--x.n<=0){clearTimeout(x.t);busyB.delete(b);b.classList.remove('isbusy');b.removeAttribute('aria-busy')}
}
function busy(p,b){busyOn(b);return Promise.resolve(p).finally(()=>busyOff(b))}
if(window.fetch){const f0=window.fetch.bind(window);window.fetch=(...a)=>{busyOn(null);let r;try{r=f0(...a)}catch(e){busyOff(null);throw e}r.then(()=>busyOff(null),()=>busyOff(null));return r}}
function evBtn(e){
 const t=e.target;if(!t||!t.closest)return null;
 if(e.type==='submit')return e.submitter||t.querySelector('button[type=submit],button:not([type])');
 if(e.type==='change')return t.closest('label')||(t.id&&document.querySelector('label[for="'+t.id+'"]'))||null;
 return t.closest('button,.btn,[role=button]');
}
{const add0=EventTarget.prototype.addEventListener,rem0=EventTarget.prototype.removeEventListener,W=new WeakMap();
 EventTarget.prototype.addEventListener=function(type,fn,opt){
  if(typeof fn==='function'&&(type==='click'||type==='submit'||type==='change')){
   let w=W.get(fn);
   if(!w){w=function(e){const r=fn.apply(this,arguments);if(r&&typeof r.then==='function'){const b=evBtn(e);busyOn(b);r.then(()=>busyOff(b),()=>busyOff(b))}return r};W.set(fn,w)}
   return add0.call(this,type,w,opt)}
  return add0.call(this,type,fn,opt)};
 EventTarget.prototype.removeEventListener=function(type,fn,opt){return rem0.call(this,type,(fn&&W.get(fn))||fn,opt)};
}
// Sofortige Bestätigung beim Tippen: Knopf „federt“ kurz
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('button,.btn,[role=button]');if(!b)return;b.classList.remove('tap');void b.offsetWidth;b.classList.add('tap');setTimeout(()=>b.classList.remove('tap'),300)},{capture:true,passive:true});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n||0);
const pd=s=>{const[y,m,d]=String(s||'').split('-').map(Number);return y?new Date(y,m-1,d):null};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const num=s=>{s=String(s??'').trim();if(!s)return'';const n=Math.round(parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'))*100)/100;return isNaN(n)?NaN:n};
const MON=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];

/* ---------- Status ----------
 gespeichert wird state: open | scanned (= gefahren) | unused; ältere Tickets mit 'unscanned' gelten als gefahren
 angezeigt wird: up (anstehend), ask (zu klären), ok, warn, no */
const ST={
 open:{k:'up',l:'Anstehend',f:'Anstehend / noch offen'},
 scanned:{k:'ok',l:'Gefahren',f:'Gefahren'},
 unused:{k:'no',l:'Nicht benutzt',f:'Nicht benutzt'}
};
const REF={'':'Erstattung prüfen',req:'Erstattung beantragt',got:'Erstattet',none:'Keine Erstattung',keep:'Für andere Fahrt nutzbar',reused:'Für andere Fahrt genutzt'};
/* Nicht benutztes Ticket für eine andere Fahrt aufheben (refund 'keep' bis keepUntil, danach 'reused' mit reusedFor) */
const addYear=d=>{const x=pd(d);if(!x)return'';x.setFullYear(x.getFullYear()+1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const keepDays=t=>{const u=pd(t.keepUntil);if(!u)return null;const n=new Date();n.setHours(0,0,0,0);return Math.round((u-n)/864e5)};
const keepable=t=>stateOf(t)==='unused'&&t.refund==='keep';
const fmtD=d=>{const x=pd(d);return x?x.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}):''};
function refPill(t){
 if(t.refund==='keep'){const d=keepDays(t);if(d!=null&&d<0)return`<span class="pill ref s-no">Nicht mehr nutzbar (seit ${esc(fmtD(t.keepUntil))})</span>`;
  return`<span class="pill ref s-${d!=null&&d<=30?'warn':'up'}">Nutzbar${t.keepUntil?' bis '+esc(fmtD(t.keepUntil)):''}${d!=null&&d<=30?' · noch '+d+' Tag'+(d===1?'':'e'):''}</span>`}
 if(t.refund==='reused')return`<span class="pill ref s-ok">Für andere Fahrt genutzt${t.reusedFor?' · '+esc(t.reusedFor):''}</span>`;
 return`<span class="pill ref s-${t.refund==='got'?'ok':t.refund==='none'?'no':'warn'}">${esc(REF[t.refund||''])}${t.refund==='got'&&t.refAmt?' · '+esc(eur(t.refAmt)):''}</span>`}
/* Verspätung: ab 60 Min. am Ziel 25 %, ab 120 Min. 50 % des Fahrpreises; unter 4 € wird nichts ausgezahlt. */
const COMP={'':'Entschädigung beantragen',req:'Entschädigung beantragt',got:'Entschädigt',none:'Keine Entschädigung'};
const compRate=m=>m>=120?.5:m>=60?.25:0;
function compDue(t){const r=compRate(+t.delay||0),v=Math.round((+t.price||0)*r*100)/100;return v>=4?v:0}
const rode=t=>stateOf(t)==='scanned';
const delayed=t=>rode(t)&&(+t.delay||0)>0;
function stateOf(t){if(t.state==='unscanned')return'scanned';if(ST[t.state])return t.state;return t.used?'scanned':'open'}
function shown(t){const s=stateOf(t);if(s==='open'&&t.date<today())return{k:'ask',l:'Zu klären'};return ST[s]}
function withState(t,s){return{...t,state:s,used:s==='scanned',updated:Date.now()}}

let detailId=null,tickets=[],filter='up',editing=null,lastDel=null,store=null,loaded=false,openPick=null;

/* ---------- Speicher ----------
 Tickets und Dokumente liegen immer auch auf dem Gerät, damit die App offline funktioniert.
 Ist Supabase eingerichtet (config.js), werden Änderungen in einer Warteschlange
 gesammelt und hochgeladen, sobald Internet da ist. Dateien selbst liegen auf dem Gerät
 in IndexedDB und online im privaten Supabase-Speicher "files". */
const CFG=window.ZT_CONFIG||{};
const sb=(CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase)?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey):null;
const K={list:'zt.tickets',docs:'zt.docs',queue:'zt.queue',owner:'zt.owner',up:'zt.uploads',fdel:'zt.fdel'};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let docs=[],vouchers=[],allT=[],allD=[],user=null,syncing=false,lastSync=0,syncErr='',docErr='';
let queue=ls.get(K.queue,[]),uploads=ls.get(K.up,[]),fdel=ls.get(K.fdel,[]);
const TB={tickets:{get:()=>allT,set:a=>{allT=a;derive()}},documents:{get:()=>allD,set:a=>{allD=a;derive()}}};
function derive(){tickets=allT.filter(t=>!t.deleted);docs=allD.filter(d=>!d.deleted&&d.kind!=='voucher');vouchers=allD.filter(d=>!d.deleted&&d.kind==='voucher')}
function setAll(t,d){allT=t;allD=d;derive()}
const tbOf=o=>o.tb||'tickets';
const opId=o=>o.op==='up'?o.t.id:o.id;
const same=(a,b)=>tbOf(a)===tbOf(b)&&opId(a)===opId(b);
const pending=()=>queue.length+uploads.length+fdel.length;
function persist(){ls.set(K.list,allT);ls.set(K.docs,allD);ls.set(K.queue,queue);ls.set(K.up,uploads);ls.set(K.fdel,fdel)}
function apply(o){const T=TB[tbOf(o)],a=T.get().filter(x=>x.id!==opId(o));if(o.op==='up')a.push(o.t);T.set(a)}
function change(o){apply(o);if(sb){queue=queue.filter(q=>!same(q,o));queue.push(o)}persist();renderAll();sync();return Promise.resolve()}
store={save:t=>change({op:'up',t}),del:id=>change({op:'del',id})};
const docStore={save:d=>change({tb:'documents',op:'up',t:d}),del:id=>change({tb:'documents',op:'del',id})};

/* Gerätespeicher für Dateien (IndexedDB) */
const idb=(()=>{let dbp;
 const open=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('zugtickets',1);r.onupgradeneeded=()=>r.result.createObjectStore('blobs');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('blobs',mode),q=fn(t.objectStore('blobs'));t.oncomplete=()=>res(q.result);t.onerror=()=>rej(t.error)}));
 return{get:k=>tx('readonly',s=>s.get(k)).catch(()=>null),put:(k,v)=>tx('readwrite',s=>s.put(v,k)),del:k=>tx('readwrite',s=>s.delete(k)).catch(()=>{}),clear:()=>tx('readwrite',s=>s.clear()).catch(()=>{})};
})();

/* ---------- Ende-zu-Ende-Verschlüsselung ----------
 Ist sie eingerichtet, werden Tickets, Dokumente und Dateien auf dem Gerät mit AES-256-GCM verschlüsselt,
 bevor sie zu Supabase gehen. Der Datenschlüssel liegt im Klartext nur auf deinen Geräten (IndexedDB).
 Online liegt er nur verschlüsselt in einer besonderen Zeile (id "zt-keys"): einmal mit deinem
 Verschlüsselungs-Passwort, einmal mit dem Wiederherstellungs-Schlüssel (beides über PBKDF2-SHA-256).
 Auf dem Gerät selbst bleiben die Daten unverschlüsselt, damit die App offline schnell funktioniert. */
const KEYROW='zt-keys',DEKID='__zt_dek',ENC_IT=600000,MAGIC=new TextEncoder().encode('ZTE1');
const te=new TextEncoder(),td=new TextDecoder();
const b64=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const canEnc=!!(window.crypto&&crypto.subtle);
let encInfo=ls.get('zt.enc',null),dek=null,encMig=ls.get('zt.encMig',[]),encMigBusy=false;
const encOn=()=>!!encInfo;
const encLocked=()=>!!encInfo&&!dek;
const dekReady=idb.get(DEKID).then(k=>{if(k&&k.type==='secret')dek=k}).catch(()=>{});
async function kekFrom(secret,salt,it){
 const base=await crypto.subtle.importKey('raw',te.encode(secret),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:it,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['wrapKey','unwrapKey']);
}
async function wrapWith(secret,key){const salt=rnd(16),iv=rnd(12),k=await kekFrom(secret,salt,ENC_IT);return{salt:b64(salt),it:ENC_IT,iv:b64(iv),ct:b64(await crypto.subtle.wrapKey('raw',key,k,{name:'AES-GCM',iv}))}}
async function unwrapWith(secret,w){const k=await kekFrom(secret,unb64(w.salt),w.it);return crypto.subtle.unwrapKey('raw',unb64(w.ct),k,{name:'AES-GCM',iv:unb64(w.iv)},{name:'AES-GCM',length:256},true,['encrypt','decrypt'])}
// Wiederherstellungs-Schlüssel: 32 Zeichen ohne verwechselbare Zeichen (kein 0/O, 1/I/L), in 8 Vierergruppen
const RCA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newRecCode(){const r=rnd(32);let c='';for(const x of r)c+=RCA[x%31];return c.match(/.{4}/g).join('-')}
const normCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
async function encObj(o){const iv=rnd(12);return{enc:1,iv:b64(iv),ct:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},dek,te.encode(JSON.stringify(o))))}}
async function decObj(d){return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(d.iv)},dek,unb64(d.ct))))}
async function encBlob(b){
 const mt=te.encode(b.type||''),body=new Uint8Array(await b.arrayBuffer()),pt=new Uint8Array(2+mt.length+body.length);
 pt[0]=mt.length>>8;pt[1]=mt.length&255;pt.set(mt,2);pt.set(body,2+mt.length);
 const iv=rnd(12);return new Blob([MAGIC,iv,await crypto.subtle.encrypt({name:'AES-GCM',iv},dek,pt)],{type:'application/octet-stream'});
}
async function isEncBlob(b){if(!b||b.size<20)return false;const h=new Uint8Array(await b.slice(0,4).arrayBuffer());return h.every((x,i)=>x===MAGIC[i])}
async function decBlob(b){
 const u=new Uint8Array(await b.arrayBuffer());
 const pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(4,16)},dek,u.subarray(16)));
 const n=(pt[0]<<8)|pt[1];return new Blob([pt.subarray(2+n)],{type:td.decode(pt.subarray(2,2+n))});
}
async function saveKeyRow(info){
 const r=await sb.from('tickets').upsert({user_id:user.id,id:KEYROW,data:info,updated_at:new Date().toISOString()},{onConflict:'user_id,id'});
 if(r.error)throw r.error;
}
async function keepDek(key){dek=key;await idb.put(DEKID,key)}
function setEncInfo(info){encInfo=info;if(info)ls.set('zt.enc',info);else ls.del('zt.enc')}
function encForget(){encInfo=null;dek=null;encMig=[];ls.del('zt.enc');ls.del('zt.encMig')}
// Alle vorhandenen Dateipfade (auch im Papierkorb)
const allPaths=()=>[...new Set([...allT.flatMap(t=>(t.files||[]).map(f=>f.path)),...allD.map(d=>d.file&&d.file.path)].filter(Boolean))];
// Nach dem Einrichten: alles einmal verschlüsselt neu hochladen
async function encMigrate(){
 if(encMigBusy||!dek||!sb||!user||user.offline)return;
 encMigBusy=true;renderEnc();
 try{
  for(const p of encMig.slice()){
   if(!navigator.onLine)break;
   let b=await idb.get(p);
   if(!b){const r=await sb.storage.from('files').download(p);
    if(!r.error&&r.data){if(await isEncBlob(r.data))b=null;else{b=r.data;await idb.put(p,b)}}}
   if(b&&!uploads.includes(p))uploads.push(p);
   encMig=encMig.filter(x=>x!==p);ls.set('zt.encMig',encMig);persist();renderEnc();
  }
 }catch(e){console.error(e)}
 encMigBusy=false;renderEnc();sync();
}
async function syncFiles(){
 for(const p of fdel.slice()){const r=await sb.storage.from('files').remove([p]);if(r.error)throw r.error;fdel=fdel.filter(x=>x!==p);persist()}
 for(const p of uploads.slice()){
  const b=await idb.get(p);
  if(b){const up=dek?await encBlob(b):b;const r=await sb.storage.from('files').upload(p,up,{contentType:dek?'application/octet-stream':(b.type||'application/octet-stream'),upsert:true});if(r.error)throw r.error}
  uploads=uploads.filter(x=>x!==p);persist();
 }
}
async function sync(){
 if(!sb||!user||user.offline||syncing||!navigator.onLine){showSync();return}
 syncing=true;showSync();
 try{
  await dekReady;
  // Ist die Verschlüsselung (vielleicht auf einem anderen Gerät) eingerichtet? Dann nie unverschlüsselt hochladen.
  const rk=await sb.from('tickets').select('data').eq('id',KEYROW);
  if(rk.error)throw rk.error;
  const kr=rk.data&&rk.data[0]&&rk.data[0].data;
  if(kr&&kr.kind===KEYROW){if(JSON.stringify(kr)!==JSON.stringify(encInfo))setEncInfo(kr)}
  else if(encInfo)await saveKeyRow(encInfo); // Zeile fehlt online: wiederherstellen
  if(encLocked()){syncing=false;showSync();renderEnc();return}
  await syncFiles();
  while(queue.length){
   const o=queue[0],tb=tbOf(o);
   const r=o.op==='up'
    ?await sb.from(tb).upsert({user_id:user.id,id:o.t.id,data:dek?await encObj(o.t):o.t,updated_at:new Date().toISOString()},{onConflict:'user_id,id'})
    :await sb.from(tb).delete().eq('id',o.id);
   if(r.error)throw r.error;
   if(queue[0]===o)queue.shift();persist();
  }
  const r1=await sb.from('tickets').select('data');
  if(r1.error)throw r1.error;
  const r2=await sb.from('documents').select('data');
  const heal=[]; // unverschlüsselte Zeilen (z. B. von einer alten App-Version) später verschlüsselt neu hochladen
  const open=async(rows,tb)=>{const out=[];
   for(const{data:d}of rows){if(!d||d.kind===KEYROW)continue;
    if(d.enc){if(!dek)continue;try{out.push(await decObj(d))}catch(e){throw new Error('Ein Eintrag ließ sich nicht entschlüsseln.')}}
    else{out.push(d);if(dek)heal.push({tb,op:'up',t:d})}}
   return out};
  allT=await open(r1.data,'tickets');
  if(!r2.error)allD=await open(r2.data,'documents');
  heal.forEach(h=>{if(!queue.some(q=>same(q,h)))queue.push(h)});
  derive();
  docErr=r2.error?r2.error.message:'';
  queue.forEach(apply);persist();
  lastSync=Date.now();syncErr='';
 }catch(e){syncErr=(e&&e.message)||String(e)}
 try{renderAll()}catch(e){console.error(e)}try{tlxAutoDelay()}catch(e){} // Anzeigefehler sind kein Abgleichfehler
 syncing=false;showSync();
 if(!syncErr){purgeOld();if(typeof tlxImpRun==='function')setTimeout(tlxImpRun,1500)}
 if(pending()&&!syncErr&&navigator.onLine)setTimeout(sync,500);
}
$('#syncInd').addEventListener('click',()=>{
 if(encLocked()){showEncLock(true);return}
 if(!navigator.onLine){toast('Kein Internet. Deine Änderungen werden hochgeladen, sobald du wieder online bist.');return}
 if(syncErr)toast('Abgleich fehlgeschlagen: '+syncErr+' – ich versuche es erneut.');
 syncErr='';sync();
});
function showSync(){
 renderEnc();
 const ind=$('#syncInd'),w=$('#where');
 const n=pending();let k='ok',s='Gespeichert';
 if(!navigator.onLine||(user&&user.offline)){k='off';s='Offline'+(n?' · '+n+' warten':'')}
 else if(encLocked()){k='lock';s='Gesperrt'}
 else if(syncErr){k='err';s='Fehler'}
 else if(syncing||n){k='busy';s=n?'Speichert'+(n>1?' ('+n+')':'')+'…':'Gleicht ab…'}
 ind.className='st-'+k;ind.innerHTML='<i></i><span>'+s+'</span>';if(curView==='einstellungen'&&!mGrp)renderMehr();
 ind.title={ok:'Alles gespeichert und abgeglichen'+(lastSync?' ('+new Date(lastSync).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr)':'')+'. Antippen zum Aktualisieren.',off:'Kein Internet. Änderungen werden hochgeladen, sobald du wieder online bist.',err:'Abgleich fehlgeschlagen: '+syncErr+'. Antippen, um es erneut zu versuchen.',busy:'Änderungen werden hochgeladen …',lock:'Deine Daten sind verschlüsselt. Gib dein Verschlüsselungs-Passwort ein, um sie zu entsperren.'}[k];
 ind.setAttribute('aria-label',ind.title);
 ind.hidden=!sb||!user;
 if(!sb){w.textContent='Nur auf diesem Gerät gespeichert. (Online-Speicher ist noch nicht eingerichtet.)';$('#acct').hidden=true;return}
 $('#acct').hidden=!user;
 if(!user){w.textContent='Nicht angemeldet.';return}
 $('#acctMail').textContent=user.email||'';
 const parts=['Deine Tickets und Dokumente werden mit deinem Konto abgeglichen und sind auf jedem Gerät verfügbar, auf dem du angemeldet bist.'];
 if(n)parts.push(n+(n===1?' Änderung wartet':' Änderungen warten')+' auf Internet.');
 if(encOn())parts.push('Online liegen sie nur verschlüsselt.');
 if(lastSync)parts.push('Zuletzt abgeglichen: '+new Date(lastSync).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr.');
 const err=syncErr||docErr;
 if(err)parts.push('Fehler: '+err+(/documents|bucket|policy|row-level/i.test(err)?' – Bitte die Datei supabase.sql in Supabase im SQL Editor erneut ausführen.':''));
 w.textContent=parts.join(' ');
}

/* ---------- Anmeldung ---------- */
function setUser(u){
 const prev=user&&user.id;user=u;
 $('#mfa').hidden=true;
 if(!u){$('#login').hidden=false;showSync();return}
 $('#login').hidden=true;
 if(ls.get(K.owner,null)!==u.id){setAll([],[]);queue=[];uploads=[];fdel=[];idb.clear();encForget();ls.set(K.owner,u.id);persist()}
 else setAll(ls.get(K.list,[]),ls.get(K.docs,[]));
 loaded=true;renderAll();purgeOld();setTimeout(takeShare,500);setTimeout(()=>{try{tlxAutoDelay()}catch(e){}},800);
 if(prev!==u.id||!u.offline)sync();
 dekReady.then(()=>{if(encMig.length)encMigrate()});
}
async function initAuth(){
 if(!sb){setAll(ls.get(K.list,[]),ls.get(K.docs,[]));loaded=true;renderAll();purgeOld();showSync();return}
 let session=null;
 try{session=(await sb.auth.getSession()).data.session}catch(e){}
 const owner=ls.get(K.owner,null);
 if(session)await handleSession(session);
 else if(owner&&!navigator.onLine)setUser({id:owner,offline:true}); // offline: mit gespeicherten Daten weiterarbeiten
 else setUser(null);
 // Supabase-Aufrufe nicht direkt im Callback ausführen (kann sonst hängen)
 sb.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_OUT')setUser(null);else if(s&&ev!=='INITIAL_SESSION')setTimeout(()=>handleSession(s),0)});
}

/* ---------- Zwei-Faktor-Anmeldung (Codes aus einer Authenticator-App) ---------- */
async function needsCode(){
 try{const{data}=await sb.auth.mfa.getAuthenticatorAssuranceLevel();return!!data&&data.nextLevel==='aal2'&&data.currentLevel!=='aal2'}catch(e){return false}
}
async function handleSession(s){
 if(!s){setUser(null);return}
 if(await needsCode()){ // Passwort stimmt, aber der Code fehlt noch
  user=null;$('#login').hidden=true;$('#mfa').hidden=false;
  $('#mfaMsg').textContent=navigator.onLine?'':'Für die Bestätigung brauchst du Internet.';
  setTimeout(()=>$('#m-code').focus(),50);return;
 }
 setUser(s.user);renderMfaBox();
}
const cleanCode=v=>v.replace(/\D/g,'').slice(0,6);
$('#mfaFrm').addEventListener('submit',async e=>{
 e.preventDefault();
 const m=$('#mfaMsg'),code=cleanCode($('#m-code').value);
 if(code.length!==6){m.textContent='Bitte den 6-stelligen Code aus deiner Authenticator-App eingeben.';return}
 m.textContent='Wird geprüft…';
 try{
  const{data,error}=await sb.auth.mfa.listFactors();if(error)throw error;
  const f=(data.totp||[]).find(x=>x.status==='verified');if(!f)throw new Error('Kein Authenticator eingerichtet.');
  const r=await sb.auth.mfa.challengeAndVerify({factorId:f.id,code});
  if(r.error){m.textContent=/invalid|expired/i.test(r.error.message)?'Der Code stimmt nicht oder ist abgelaufen. Nimm den aktuellen Code.':'Fehler: '+r.error.message;$('#m-code').select();return}
  m.textContent='';$('#m-code').value='';
  await handleSession((await sb.auth.getSession()).data.session);
 }catch(err){m.textContent='Fehler: '+(err.message||err)}
});
$('#mfaOut').addEventListener('click',async()=>{try{await sb.auth.signOut({scope:'local'})}catch(e){}setUser(null)});

let mfaPending=null,mfaOffArmed=0;
async function renderMfaBox(){
 const box=$('#mfaBox');box.hidden=!MFA_AN||!sb||!user||!!user.offline;if(box.hidden)return;
 $('#mfaSetup').hidden=true;
 const st=$('#mfaState'),on=$('#mfaOn'),off=$('#mfaOff');
 try{
  const{data,error}=await sb.auth.mfa.listFactors();if(error)throw error;
  const v=(data.totp||[]).find(x=>x.status==='verified');
  st.textContent=v?'Eingeschaltet. Bei jeder neuen Anmeldung fragt die App nach einem Code aus deiner Authenticator-App.':'Ausgeschaltet. Zum Anmelden reicht E-Mail und Passwort.';
  on.hidden=!!v;off.hidden=!v;off.dataset.id=v?v.id:'';off.textContent='Zwei-Faktor-Anmeldung ausschalten';mfaOffArmed=0;
 }catch(e){st.textContent=navigator.onLine?'Status konnte nicht geladen werden: '+(e.message||e):'Nur mit Internet verfügbar.';on.hidden=off.hidden=true}
}
$('#mfaOn').addEventListener('click',async()=>{
 const st=$('#mfaState');st.textContent='Wird vorbereitet…';
 try{
  const l=await sb.auth.mfa.listFactors();
  for(const f of((l.data&&l.data.all)||[]).filter(f=>f.factor_type==='totp'&&f.status!=='verified'))await sb.auth.mfa.unenroll({factorId:f.id});
  const{data,error}=await sb.auth.mfa.enroll({factorType:'totp',friendlyName:'Zugtickets '+new Date().toLocaleDateString('de-DE')});
  if(error)throw error;
  mfaPending=data.id;
  $('#mfaQr').src=data.totp.qr_code;$('#mfaSecret').textContent=data.totp.secret;
  $('#mfaOn').hidden=true;$('#mfaSetup').hidden=false;$('#s-code').value='';$('#mfaSetMsg').textContent='';
  st.textContent='Einrichtung läuft.';
 }catch(e){st.textContent='Fehler: '+(e.message||e)}
});
$('#mfaCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#mfaSecret').textContent);toast('Schlüssel kopiert.')}catch(e){toast('Kopieren nicht möglich, bitte abtippen.')}});
$('#mfaConfirm').addEventListener('click',async()=>{
 const m=$('#mfaSetMsg'),code=cleanCode($('#s-code').value);
 if(code.length!==6){m.textContent='Bitte den 6-stelligen Code aus der App eingeben.';return}
 m.textContent='Wird geprüft…';
 const r=await sb.auth.mfa.challengeAndVerify({factorId:mfaPending,code});
 if(r.error){m.textContent=/invalid|expired/i.test(r.error.message)?'Der Code stimmt nicht. Nimm den aktuellen Code aus der App.':'Fehler: '+r.error.message;return}
 mfaPending=null;toast('Zwei-Faktor-Anmeldung ist eingeschaltet.');renderMfaBox();
});
$('#mfaCancel').addEventListener('click',async()=>{
 if(mfaPending){try{await sb.auth.mfa.unenroll({factorId:mfaPending})}catch(e){}mfaPending=null}
 renderMfaBox();
});
$('#mfaOff').addEventListener('click',async()=>{
 const b=$('#mfaOff');
 if(!await confirmDlg('Zwei-Faktor-Anmeldung ausschalten?','Danach reicht wieder dein Passwort zum Anmelden.','Ja, ausschalten'))return;
 const r=await sb.auth.mfa.unenroll({factorId:b.dataset.id});
 if(r.error){$('#mfaState').textContent='Fehler: '+r.error.message;return}
 try{await sb.auth.refreshSession()}catch(e){}
 toast('Zwei-Faktor-Anmeldung ist ausgeschaltet.');renderMfaBox();
});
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
 const b=$('#logout'),n=pending();
 if(!await confirmDlg('Wirklich abmelden?',(n?'Achtung: '+n+' Änderungen sind noch nicht hochgeladen und gehen verloren. ':'')+'Alle Daten werden von diesem Gerät gelöscht.'+(encOn()?' Zum Entsperren brauchst du danach dein Verschlüsselungs-Passwort.':'')+' Was online gespeichert ist, ist nach dem nächsten Anmelden wieder da.','Ja, abmelden'))return;
 Object.values(K).forEach(ls.del);tlxForget();encForget();setAll([],[]);queue=[];uploads=[];fdel=[];idb.clear();
 try{await sb.auth.signOut({scope:'local'})}catch(e){}
 setUser(null);renderAll();
});
window.addEventListener('online',async()=>{
 if(sb&&user&&user.offline){try{await handleSession((await sb.auth.getSession()).data.session)}catch(e){}}
 sync();
});
window.addEventListener('offline',showSync);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sync()});
setInterval(()=>{if(document.visibilityState==='visible')sync()},60000);

/* ---------- Dateien ---------- */
const MAXF=50*1024*1024;
const fmtSize=n=>n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
const ICON={pdf:'PDF',doc:'DOC',docx:'DOC',xls:'XLS',xlsx:'XLS',pkpass:'PASS',txt:'TXT',zip:'ZIP'};
const fileTag=f=>ICON[(f.name.split('.').pop()||'').toLowerCase()]||(/^image\//.test(f.type)?'BILD':'DATEI');
const thumbHtml=f=>f.thumb?`<img src="${esc(f.thumb)}" alt="">`:`<span class="ftag">${esc(fileTag(f))}</span>`;
function loadImg(blob){return new Promise((res,rej)=>{const u=URL.createObjectURL(blob),i=new Image();i.onload=()=>{res(i);setTimeout(()=>URL.revokeObjectURL(u),1000)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Bild nicht lesbar'))};i.src=u})}
function scaled(img,max){const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c}
/* Bildqualität (pro Gerät): klein = sparsam, mittel, original */
const IMGQ={klein:{max:1600,q:.72,from:300*1024},mittel:{max:2400,q:.85,from:1048576},original:null};
const imgQ=()=>{const v=localStorage.getItem('zt.imgq');return v in IMGQ?v:'klein'};
async function addFile(file){
 if(file.size>MAXF)throw new Error(file.name+' ist größer als 50 MB.');
 let blob=file,thumb='';
 if(/^image\//.test(file.type)&&file.type!=='image/gif'&&file.type!=='image/svg+xml'){
  try{
   const img=await loadImg(file);
   const q=IMGQ[imgQ()];if(q&&file.size>q.from){const b=await new Promise(r=>scaled(img,q.max).toBlob(r,'image/jpeg',q.q));if(b&&b.size<file.size)blob=b}
   thumb=scaled(img,320).toDataURL('image/jpeg',0.7);
  }catch(e){}
 }
 const id=uid(),safe=(file.name.replace(/[^\w.\-]+/g,'_').slice(-80))||'datei';
 const path=((user&&user.id)||'local')+'/'+id+'-'+safe;
 await idb.put(path,blob);
 if(sb){uploads.push(path);persist();sync()}
 const nm=(file.name||'Datei').replace(/\.(png|heic|heif|webp|jpe?g)$/i,'')+(blob!==file&&blob.type==='image/jpeg'?'.jpg':(file.name||'').match(/\.[^.]+$/)?.[0]||'');
 return{id,name:blob===file?(file.name||'Datei'):nm,type:blob.type||file.type||'',size:blob.size,path,thumb,created:Date.now()};
}
function removeFiles(list){
 if(!list||!list.length)return;
 list.forEach(f=>{idb.del(f.path);if(uploads.includes(f.path))uploads=uploads.filter(p=>p!==f.path);else if(sb)fdel.push(f.path)});
 persist();sync();
}
async function getBlob(f){
 const b=await idb.get(f.path);if(b)return b;
 if(!sb)throw new Error('Datei nicht gefunden.');
 if(!navigator.onLine)throw new Error('Ohne Internet nicht verfügbar: Diese Datei wurde auf diesem Gerät noch nie geöffnet.');
 const r=await sb.storage.from('files').download(f.path);
 if(r.error)throw new Error(/not.?found/i.test(r.error.message||'')?'Die Datei ist noch nicht hochgeladen. Vermutlich wartet ein anderes Gerät noch auf Internet.':r.error.message);
 let b2=r.data;
 if(await isEncBlob(b2)){
  await dekReady;
  if(!dek)throw new Error('Diese Datei ist verschlüsselt. Entsperre die App zuerst mit deinem Verschlüsselungs-Passwort.');
  try{b2=await decBlob(b2)}catch(e){throw new Error('Die Datei ließ sich nicht entschlüsseln.')}
 }else if(dek&&!uploads.includes(f.path)){uploads.push(f.path);persist();setTimeout(sync,500)} // alte, unverschlüsselte Datei: verschlüsselt neu hochladen
 await idb.put(f.path,b2);return b2;
}
async function pickFiles(input,onEach){
 const files=[...input.files];input.value='';
 let ok=0;
 for(const file of files){try{await onEach(await addFile(file));ok++}catch(e){toast(e.message||String(e))}}
 return ok;
}

/* Betrachter für Fotos und Dateien */
let vList=[],vIdx=0,vUrl=null,vDoc=null,vDelArmed=0,vTicket=null,wake=null,vPdf=null;
// PDF-Anzeige mit pdf.js (liegt in vendor/pdfjs, funktioniert auch offline)
let pdfLib=null;
const isPdf=(b,f)=>/pdf/i.test(b.type||f.type||'')||/\.pdf$/i.test(f.name||'');
async function loadPdf(){
 if(!pdfLib){const lib=await import('./vendor/pdfjs/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdfjs/pdf.worker.min.mjs',location.href).href;pdfLib=lib}
 return pdfLib}
function dropPdf(){if(vPdf){try{vPdf.destroy()}catch(e){}vPdf=null}}
const PDFZOOM=2.5;
// Antippen einer Seite: vergrößern bzw. wieder ganz anzeigen, die angetippte Stelle bleibt im Blick
$('#vBody').addEventListener('click',e=>{
 const c=e.target.closest('.vbody.pdf canvas');if(!c)return;
 const body=$('#vBody'),r=c.getBoundingClientRect(),fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height;
 const zoom=!body.classList.contains('zoom');body.classList.toggle('zoom',zoom);
 body.querySelectorAll('canvas').forEach(x=>{x.style.width=(+x.dataset.w*(zoom?PDFZOOM:1))+'px'});
 const br=body.getBoundingClientRect(),r2=c.getBoundingClientRect();
 body.scrollLeft+=r2.left+fx*r2.width-br.left-br.width/2;body.scrollTop+=r2.top+fy*r2.height-br.top-br.height/2;
});
async function renderPdf(b,body,f){
 const lib=await loadPdf();
 const doc=await lib.getDocument({data:new Uint8Array(await b.arrayBuffer()),isEvalSupported:false,
  standardFontDataUrl:new URL('vendor/pdfjs/standard_fonts/',location.href).href}).promise;
 if(vList[vIdx]!==f){doc.destroy();return}
 dropPdf();vPdf=doc;
 body.innerHTML='';body.classList.add('pdf');body.scrollTop=body.scrollLeft=0;body.insertAdjacentHTML('beforeend','<p class="vpdfhint">Seite antippen zum Vergrößern</p>');
 const cssW=Math.min(900,Math.max(240,body.clientWidth-16));
 const dpr=Math.min(3,Math.max(2,window.devicePixelRatio||1));
 for(let i=1;i<=doc.numPages;i++){
  const page=await doc.getPage(i);if(vPdf!==doc)return;
  const base=page.getViewport({scale:1});
  // scharf genug, um beim Zoomen (2,5-fach) den Code gut scannen zu können
  let scale=cssW*PDFZOOM/base.width*dpr;if(base.width*scale>2400)scale=2400/base.width;
  const vp=page.getViewport({scale});
  const c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);
  c.dataset.w=cssW;c.style.width=cssW+'px';c.setAttribute('aria-label','Seite '+i+' von '+doc.numPages);
  body.append(c);
  await page.render({canvas:c,canvasContext:c.getContext('2d'),viewport:vp}).promise;
  if(vPdf!==doc)return;
 }
}
/* Ticket-Modus für die Kontrolle: Bildschirm bleibt an, Vollbild, Fahrtdaten groß darüber */
async function keepAwake(){try{if('wakeLock' in navigator&&!wake){wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null;showAwake()})}}catch(e){}showAwake()}
function letSleep(){if(wake){wake.release().catch(()=>{});wake=null}}
function showAwake(){$('#viAwake').hidden=!wake}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&vTicket&&!$('#viewer').hidden)keepAwake()});
function openViewer(list,idx,doc,ticket){
 vList=list;vIdx=idx||0;vDoc=doc||null;vTicket=ticket||null;
 const v=$('#viewer');v.classList.toggle('ctrl',!!vTicket);v.hidden=false;$('#vInfo').hidden=!vTicket;
 if(vTicket){
  const t=vTicket,d=pd(t.date);
  $('#viRoute').textContent=dSt(t.from)+' → '+dSt(t.to);
  $('#viShort').textContent=[d?d.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'}):'',times(t),'Details anzeigen'].filter(Boolean).join(' · ');
  $('#vInfo').classList.remove('open');$('#vInfo').setAttribute('aria-expanded','false');
  $('#viMeta').textContent=[d?d.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'}):'',times(t),t.time&&t.arr?fmtDur(spanMin(t.time,t.arr)):'',t.train,t.seat,t.cls==='1'?'1. Klasse':'2. Klasse',t.bc,t.zb?'Zugbindung aufgehoben':'',whoLabel(t),paxLabel(t)].filter(Boolean).join(' · ');
  $('#viBook').textContent=t.book?'Buchung '+t.book:'';
  $('#viLegs').innerHTML=legsHtml(t,'vlegs');
  keepAwake();
  try{const el=document.documentElement;if(el.requestFullscreen&&!document.fullscreenElement)el.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch(e){}
 }
 showV();
}
function viToggle(){const e=$('#vInfo'),on=!e.classList.contains('open');e.classList.toggle('open',on);e.setAttribute('aria-expanded',on)}
$('#vInfo').addEventListener('click',viToggle);
$('#vInfo').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();viToggle()}});
function closeViewer(){
 $('#viewer').hidden=true;if(vUrl){URL.revokeObjectURL(vUrl);vUrl=null}dropPdf();
 if(vTicket){letSleep();try{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}catch(e){}}
 vList=[];vDoc=null;vTicket=null;
}
async function showV(){
 const f=vList[vIdx];if(!f)return closeViewer();
 if(vUrl){URL.revokeObjectURL(vUrl);vUrl=null}
 $('#vName').textContent=vDoc?vDoc.title||f.name:f.name;
 $('#vCount').textContent=vList.length>1?(vIdx+1)+' / '+vList.length:'';
 $('#vPrev').hidden=$('#vNext').hidden=vList.length<2;
 $('#vEdit').hidden=!vDoc;
 if(vDoc){$('#v-title').value=vDoc.title||'';$('#v-note').value=vDoc.note||'';$('#vDel').textContent='Dokument löschen';vDelArmed=0}
 ['#vOpen','#vDl'].forEach(s=>$(s).classList.add('off'));
 dropPdf();const body=$('#vBody');body.classList.remove('pdf','zoom');body.innerHTML='<p class="vmsg">Lädt…</p>';
 try{
  const b=await getBlob(f);if(vList[vIdx]!==f)return;
  vUrl=URL.createObjectURL(b);
  const card=`<div class="vfile">${thumbHtml(f)}<b>${esc(f.name)}</b><span>${esc(fmtSize(f.size))}</span></div>`;
  let shown=false;
  if(/^image\//.test(b.type||f.type)){body.innerHTML='';const img=new Image();img.src=vUrl;img.alt=f.name;body.append(img);shown=true}
  else if(isPdf(b,f)){
   try{await renderPdf(b,body,f);if(vList[vIdx]!==f)return;shown=true}
   catch(e){console.warn('PDF',e);body.classList.remove('pdf','zoom');body.innerHTML=card+'<p class="vmsg">Das PDF kann hier nicht angezeigt werden – tippe auf „Öffnen“.</p>'}
  }
  else body.innerHTML=card;
  $('#vOpen').href=vUrl;$('#vDl').href=vUrl;$('#vDl').download=f.name;
  ['#vOpen','#vDl'].forEach(s=>$(s).classList.remove('off'));
  ['#vOpen','#vDl'].forEach(s=>{$(s).hidden=!!vTicket&&shown});
 }catch(e){body.innerHTML=`<p class="vmsg">${esc(e.message||e)}</p>`}
}
$('#vClose').addEventListener('click',closeViewer);
$('#vPrev').addEventListener('click',()=>{vIdx=(vIdx-1+vList.length)%vList.length;showV()});
$('#vNext').addEventListener('click',()=>{vIdx=(vIdx+1)%vList.length;showV()});
document.addEventListener('keydown',e=>{if($('#viewer').hidden)return;if(e.key==='Escape')closeViewer();if(vList.length>1&&e.key==='ArrowLeft')$('#vPrev').click();if(vList.length>1&&e.key==='ArrowRight')$('#vNext').click()});
$('#vSave').addEventListener('click',()=>{if(!vDoc)return;vDoc={...vDoc,title:$('#v-title').value.trim()||vDoc.file.name,note:$('#v-note').value.trim(),updated:Date.now()};docStore.save(vDoc);$('#vName').textContent=vDoc.title;toast('Dokument gespeichert.')});
$('#vDel').addEventListener('click',async()=>{
 if(!vDoc)return;
 if(!await confirmDlg('Dokument löschen?','„'+(vDoc.title||vDoc.file.name)+'“ wandert in den Papierkorb.','Ja, löschen'))return;
 const d=vDoc;closeViewer();toTrash('documents',[d]);
 toast('„'+(d.title||d.file.name)+'“ liegt jetzt im Papierkorb.',true);
});

/* ---------- Navigation ---------- */
const VIEWS={ticket:'Ticket',tickets:'Tickets',travelynx:'Travelynx',dokumente:'Dokumente',gutscheine:'Gutscheine',gutschein:'Gutschein',neu:'Neues Ticket',statistik:'Statistik',einstellungen:'Mehr'};
let curView='',leaveOk=false,asking=false,mGrp='';
const MGRP={konto:'Konto & Abgleich',sicherheit:'Sicherheit',daten:'Daten & Sicherung',darstellung:'Darstellung'};
// „Mehr“: Übersicht oder eine Unterseite (Konto, Sicherheit, Daten, Darstellung)
function showGrp(){
 document.querySelectorAll('#v-einstellungen [data-grp]').forEach(x=>x.classList.toggle('grpoff',x.dataset.grp!==mGrp));
 $('#mOver').classList.toggle('grpoff',!!mGrp);
 if(!mGrp)renderMehr();
}
function renderMehr(){
 const enc=typeof encOn==='function'?encOn():null,lb=ls.get('zt.lastBackup',0),age=lb?Math.floor((Date.now()-lb)/864e5):null;
 const tr=allT.filter(t=>t.deleted).length+allD.filter(d=>d.deleted).length;
 const set=(id,t)=>{const e=$('#'+id);if(e)e.textContent=t};
 set('mgKonto',user?'Angemeldet · '+(syncErr?'Abgleich-Fehler':lastSync?'zuletzt '+new Date(lastSync).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr':'wird abgeglichen'):sb?'Nicht angemeldet':'Nur auf diesem Gerät');
 set('mgSich',enc==null?'Verschlüsselung':enc?'Verschlüsselung an':'Verschlüsselung aus');
 set('mgDaten',(age==null?'Noch keine Sicherung':age===0?'Heute gesichert':'Gesichert vor '+age+(age===1?' Tag':' Tagen'))+(tr?' · Papierkorb: '+tr:''));
 set('mgDarst','Farbschema, Bildqualität');
 {const a=vouchers.filter(vActive),sum=a.reduce((x,v)=>x+vVal(v),0),soon=a.filter(v=>{const d=vDays(v);return d!=null&&d<=30}).length;
  set('mgGut',a.length?a.length+(a.length===1?' Gutschein':' Gutscheine')+' · '+eur(sum)+(soon?' · '+soon+' läuft bald ab':''):'Noch keine Gutscheine');}
}
function route(){
 let v=location.hash.slice(1);if(v.startsWith('t/')){detailId=decodeURIComponent(v.slice(2));v='ticket'}
 let gid=null;if(v.startsWith('gutschein/')){gid=decodeURIComponent(v.slice(10));v='gutschein'}
 let g='';if(v.startsWith('einstellungen/')){g=v.slice(14);v='einstellungen';if(!MGRP[g])g=''}
 if(!VIEWS[v])v='tickets';
 // Formular mit ungespeicherten Eingaben verlassen? Erst nachfragen.
 if(((curView==='neu'&&v!=='neu'&&formDirty())||(curView==='gutschein'&&gDirty()&&location.hash!==gHash))&&!leaveOk){
  const target=location.hash,back=curView==='neu'?'#neu':gHash;history.replaceState(null,'',back);
  if(!asking){asking=true;(curView==='neu'?askLeave():askLeaveG()).then(ok=>{asking=false;if(ok){leaveOk=true;location.hash=target}})}
  return}
 leaveOk=false;curView=v;mGrp=v==='einstellungen'?g:'';showGrp();
 if(v==='gutscheine')renderVouchers();if(v==='gutschein')openVoucher(gid);
 if(v!=='neu'||!editing)dropUnsaved();
 if(v==='neu'&&!editing)fillForm(null);
 if(v!=='neu')editing=null;
 document.querySelectorAll('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));
 document.querySelectorAll('nav.tabs a').forEach(a=>{if(a.dataset.v===(v==='ticket'?(detailT()&&detailT().deleted?'einstellungen':'tickets'):v==='dokumente'||v==='gutscheine'||v==='gutschein'?'einstellungen':v))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 $('#title').textContent=v==='einstellungen'&&mGrp?MGRP[mGrp]:v==='gutschein'?(gEdit?'Gutschein':'Neuer Gutschein'):v==='neu'&&editing?'Ticket bearbeiten':v==='ticket'&&detailT()&&detailT().deleted?'Papierkorb':VIEWS[v];
 $('#subT').hidden=v!=='tickets';if(v==='tickets')requestAnimationFrame(placeNotch);$('#tbBtn').hidden=v!=='neu'&&v!=='ticket'&&v!=='dokumente'&&v!=='gutscheine'&&v!=='gutschein'&&!(v==='einstellungen'&&mGrp);$('#tbBtn').textContent=v==='ticket'?'‹ Zurück':v==='dokumente'||v==='einstellungen'||v==='gutscheine'?'‹ Mehr':'Abbrechen';
 $('#editBtn').hidden=!(v==='ticket'&&detailT()&&!detailT().deleted);
 document.querySelector('.app').classList.toggle('tight',!$('#tbBtn').hidden);if(v==='travelynx'&&typeof renderTlxView==='function')renderTlxView();
 if(v==='ticket')renderDetail();
 document.querySelector('.app').classList.toggle('adding',v==='neu');
 $('#main').scrollTop=0;
 if(v==='einstellungen'&&sb&&user)renderMfaBox();
}
function go(v){if(location.hash==='#'+v)route();else location.hash=v}
window.addEventListener('hashchange',route);
$('#tbBtn').addEventListener('click',async()=>{
 if(location.hash==='#dokumente'||location.hash==='#gutscheine'||location.hash.startsWith('#einstellungen/'))return go('einstellungen');
 if(location.hash.startsWith('#gutschein/'))return go('gutscheine');
 if(location.hash==='#neu'&&formDirty()){if(!await askLeave())return;leaveOk=true}
 if(!editing&&location.hash.startsWith('#t/')){const t=detailT();if(t&&t.deleted)return goTrash()}
 const back=editing&&location.hash==='#neu'?'t/'+encodeURIComponent(editing.id):'tickets';editing=null;go(back)});
$('#editBtn').addEventListener('click',()=>{const t=detailT();if(t&&!t.deleted)edit(t)});
function goTrash(){go('einstellungen/daten');setTimeout(()=>$('#trashTitle').scrollIntoView({block:'start'}),50)}
const showTicket=t=>go('t/'+encodeURIComponent(t.id));
function edit(t){editing=t;fillForm(t);go('neu')}

/* ---------- Tickets-Ansicht ---------- */
const asc=(a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''));
const bcShort=v=>v?v.replace('BahnCard ','BC '):'';
/* Reisende: who 'me' (Standard) oder 'other' mit whoName; pax = Namen der Mitreisenden */
const forOther=t=>t.who==='other';
const whoLabel=t=>forOther(t)?'Für '+(t.whoName||'andere Person'):'';
const paxList=t=>Array.isArray(t.pax)?t.pax.filter(Boolean):[];
const paxLabel=t=>{const p=paxList(t);return p.length?'mit '+p.join(', '):''};
/* Zeiten: Abfahrt time, geplante Ankunft arr, tatsächliche Ankunft actArr (HH:MM) */
const toMin=x=>{const m=/^(\d{1,2}):(\d{2})/.exec(x||'');return m?+m[1]*60+ +m[2]:null};
function spanMin(a,b){const x=toMin(a),y=toMin(b);if(x==null||y==null)return null;let d=y-x;if(d<0)d+=1440;return d} // über Mitternacht
const fmtDur=m=>m==null?'':(m>=60?Math.floor(m/60)+' h'+(m%60?' '+(m%60)+' min':''):m+' min');
const nextDay=t=>t.time&&t.arr&&toMin(t.arr)<toMin(t.time);
const times=t=>t.time&&t.arr?t.time+' → '+t.arr+(nextDay(t)?' (+1)':''):t.time?'ab '+t.time:t.arr?'an '+t.arr:'';
/* Umstiege: via=[{st,arr,dep,train}] – Ankunft am Umstiegsbahnhof, Weiterfahrt und Zug der nächsten Teilstrecke */
// Bahnhofsnamen schöner anzeigen (gespeichert bleibt der Originalname): „Münster(Westf)Hbf“ → „Münster (Westf) Hbf“
const dSt=x=>String(x||'').replace(/(\S)\(/g,'$1 (').replace(/\)(?=[A-Za-zÄÖÜäöü])/g,') ');
const eSt=x=>esc(dSt(x));
const viaList=t=>Array.isArray(t.via)?t.via.filter(v=>v&&v.st):[];
function legs(t){const v=viaList(t),st=[{st:t.from,dep:t.time,train:t.train,free:!!t.free0},...v,{st:t.to,arr:t.arr}];
 return st.slice(0,-1).map((a,i)=>({from:a.st,to:st[i+1].st,dep:a.dep||'',arr:st[i+1].arr||'',train:a.train||'',free:!!(v.length&&a.free)}))}
// Teilstrecken, die nur mitgebucht sind (z. B. Regionalzug mit Deutschlandticket), gehören nicht zum Ticket.
// paidRoute: für welche Strecke das Ticket gilt – nur wenn es nicht die ganze Fahrt ist.
function paidRoute(t){const L=legs(t),P=L.filter(l=>!l.free);if(!P.length||P.length===L.length)return null;
 return{from:P[0].from,to:P[P.length-1].to,trains:P.map(l=>l.train).filter(Boolean)}}
const xferMin=v=>spanMin(v.arr,v.dep);
const SHORT=10; // knapper Umstieg unter 10 Minuten
const shortXfer=t=>viaList(t).filter(v=>{const m=xferMin(v);return m!=null&&m<SHORT});
const viaText=t=>{const v=viaList(t);return v.length?'über '+v.map(x=>x.st).join(', '):''};
// Kurzfassung der Umstiege für die „Nächste Fahrt“-Karte: ICE 845 › Hannover Hbf (11 Min.) › ICE 557
function viaLine(t){const v=viaList(t);if(!v.length)return'';const L=legs(t);
 return`<div class="nvia">${L.map((l,i)=>`<b${l.free?' class="free"':''}>${esc(l.train||'Zug')}</b>${i<v.length?(()=>{const m=xferMin(v[i]);return`<span class="xs${m!=null&&m<SHORT?' short':''}">${eSt(v[i].st)}${m!=null?' · '+esc(fmtDur(m)):''}</span>`})():''}`).join('')}</div>`}
function legsHtml(t,cls){const v=viaList(t);if(!v.length)return'';
 return `<ol class="${cls}">${legs(t).map((l,i)=>`<li${l.free?' class="free"':''}><b>${esc(l.train||'Zug')}</b> <span>${eSt(l.from)}${l.dep?' '+esc(l.dep):''} → ${eSt(l.to)}${l.arr?' '+esc(l.arr):''}</span>${l.free?' <em>nicht im Ticket</em>':''}</li>${i<v.length?(()=>{const m=xferMin(v[i]);return `<li class="xf${m!=null&&m<SHORT?' short':''}">Umstieg in ${eSt(v[i].st)}${m!=null?' · '+esc(fmtDur(m)):''}${m!=null&&m<SHORT?' – knapp!':''}</li>`})():''}`).join('')}</ol>`}
const subline=t=>[t.train,viaText(t),times(t),t.tarif,t.cls==='1'?'1. Kl.':'2. Kl.',t.seat].filter(Boolean).join(' · ');
const CLIP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/></svg>';
function item(t){
 const d=pd(t.date),s=shown(t),st=stateOf(t);
 const ref=st==='unused'?refPill(t):'';
 let dl='';if(delayed(t)){const m=+t.delay,due=compDue(t);
  if(compRate(m)){const k=t.comp==='got'?'ok':t.comp==='none'?'no':t.comp==='req'?'warn':'ask';
   dl=`<span class="pill ref s-${k}">+${m} Min · ${esc(COMP[t.comp||''])}${t.comp==='got'&&t.compAmt?' · '+esc(eur(t.compAmt)):!t.comp&&due?' · ca. '+esc(eur(due)):''}</span>`}
  else dl=`<span class="pill tag">+${m} Min</span>`}
 return `<article class="tk s-${s.k}" data-id="${esc(t.id)}">
  <div class="date"><b>${d?d.getDate():'?'}</b><span>${d?MON[d.getMonth()]+' '+String(d.getFullYear()).slice(2):''}</span></div>
  <div class="mid" data-a="edit"><h3>${esc(t.from)} → ${esc(t.to)}</h3><div class="sub">${esc(subline(t))}</div></div>
  <div class="pr">${t.price!==''&&t.price!=null?esc(eur(t.price)):'–'}</div>
  <div class="row2"><span class="pill stat"><i></i>${s.l}</span>${t.bc?`<span class="pill bc">${esc(bcShort(t.bc))}</span>`:''}${ref}${dl}${paidRoute(t)?`<span class="pill tag">Ticket: ${esc(paidRoute(t).from)} → ${esc(paidRoute(t).to)}</span>`:''}${shortXfer(t).length?`<span class="pill tag xshort">Knapper Umstieg (${esc(fmtDur(xferMin(shortXfer(t)[0])))})</span>`:''}${forOther(t)?`<span class="pill tag who">${esc(whoLabel(t))}</span>`:''}${paxList(t).length?`<span class="pill tag who" title="${esc(paxList(t).join(', '))}">+${paxList(t).length} Mitreisende${paxList(t).length>1?'':'r'}</span>`:''}${t.zb?'<span class="pill tag">Zugbindung aufgehoben</span>':''}${t.files&&t.files.length?`<button type="button" class="pill clip" data-a="files" aria-label="Dateien ansehen">${CLIP}${t.files.length}</button>`:''}</div>
  </article>`;
}
// Countdown für die Karte „Nächste Fahrt“
function countdown(t,d,days){
 if(days>1)return'In '+days+' Tagen';if(days===1)return'Morgen'+(t.time?' · '+t.time+' Uhr':'');
 if(!t.time)return'Heute';
 const now=new Date(),at=hm=>{const[h,m]=hm.split(':').map(Number);const x=new Date(d);x.setHours(h,m,0,0);return x};
 const m=Math.round((at(t.time)-now)/6e4);
 if(m>0)return'Heute · in '+(m<60?m+' Min.':Math.floor(m/60)+' Std.'+(m%60?' '+m%60+' Min.':''));
 if(t.arr&&(nextDay(t)||at(t.arr)>now))return'Heute · unterwegs';
 return'Heute';
}
// Kerben der Ticketkarte genau auf die gestrichelte Linie setzen
// Bahnhofsnamen auf eine Zeile bringen: Schrift (für beide Seiten gleich) verkleinern, bis sie passt
function fitRoute(box){
 const rt=box&&box.querySelector('.rt');if(!rt||!rt.offsetParent)return;
 const hs=[...rt.querySelectorAll('h2')];hs.forEach(h=>{h.style.fontSize='';h.style.whiteSpace='nowrap'});
 let fs=parseFloat(getComputedStyle(hs[0]).fontSize);
 const over=()=>hs.some(h=>h.scrollWidth>h.clientWidth+1);
 while(over()&&fs>14){fs-=1;hs.forEach(h=>h.style.fontSize=fs+'px')}
 if(over())hs.forEach(h=>{h.style.whiteSpace='';h.style.fontSize=''});// sehr lange Namen: normale Größe, dürfen umbrechen
}
function placeNotch(){const n=$('#next'),i=n.querySelector('.info');fitRoute(n);if(i&&n.offsetParent)n.style.setProperty('--notch',i.offsetTop+'px')}
window.addEventListener('resize',()=>{placeNotch();fitRoute($('#detail .dhero'))});
const tile=(cls,go,num,label,sub)=>`<button type="button" class="${cls}${num?'':' zero'}" data-go="${go}"><b>${num}</b><span>${label}</span><small>${sub?esc(sub):'&nbsp;'}</small></button>`;
// Einklappbarer Hinweis (Noch nutzbar / Zu klären)
const openBox={};
const fold=(key,cls,title,sub,inner)=>{const o=!!openBox[key];return`<section class="fold ${cls}${o?' open':''}" id="${key}box"><button type="button" class="fhead" data-fold="${key}" aria-expanded="${o}"><i></i><span class="ft"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="chev">›</span></button>${o?`<div class="fbody">${inner}</div>`:''}</section>`};
['#keep','#ask'].forEach(id=>$(id).addEventListener('click',e=>{const b=e.target.closest('[data-fold]');if(!b)return;e.stopImmediatePropagation();openBox[b.dataset.fold]=!openBox[b.dataset.fold];renderTickets()},true));
// Countdown jede Minute auffrischen
setInterval(()=>{if($('#v-tickets').classList.contains('on')&&!document.hidden)renderTickets()},60000);
function renderTickets(){
 try{renderRemind()}catch(e){console.error(e)}
 const td=today();
 const by=k=>tickets.filter(t=>shown(t).k===k);
 const up=by('up'),ask=by('ask').sort(asc),no=by('no');
 const noVal=no.reduce((s,t)=>s+(+t.price||0),0);

 // Badge
 $('#badge').hidden=!ask.length;$('#badge').textContent=ask.length;

 // Nächste Fahrt
 const nx=up.filter(t=>t.date>=td).sort(asc)[0],n=$('#next');
 if(loaded&&nx){
  const d=pd(nx.date),days=Math.round((d-pd(td))/864e5);
  const when=countdown(nx,d,days);
  n.className='next';n.dataset.id=nx.id;
  n.innerHTML=`<span class="lab">Nächste Fahrt</span><div class="cd">${esc(when)}</div>
   <div class="rt"><h2>${eSt(nx.from)}</h2><div class="arrow"></div><h2 class="r">${eSt(nx.to)}</h2></div>
   <div class="info"><span><b>${esc(d.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'}))}</b></span>${nx.time&&nx.arr?`<span><b>${esc(nx.time)}</b> → <b>${esc(nx.arr)}</b>${nextDay(nx)?' (+1)':''} · ${esc(fmtDur(spanMin(nx.time,nx.arr)))}</span>`:nx.time?`<span>ab <b>${esc(nx.time)}</b></span>`:nx.arr?`<span>an <b>${esc(nx.arr)}</b></span>`:''}${nx.train&&!viaList(nx).length?`<span><b>${esc(nx.train)}</b></span>`:''}${nx.seat?`<span>Platz <b>${esc(nx.seat)}</b></span>`:''}${nx.bc?`<span class="bcchip">${esc(bcShort(nx.bc))}</span>`:''}${nx.zb?'<span><b>Zugbindung aufgehoben</b></span>':''}${forOther(nx)?`<span><b>${esc(whoLabel(nx))}</b></span>`:''}${paxList(nx).length?`<span>${esc(paxLabel(nx))}</span>`:''}</div>${viaLine(nx)}${typeof tlxLive==='function'?tlxLive(nx):''}${nx.files&&nx.files.length?`<button type="button" class="show" data-files>${CLIP}Ticket zeigen${nx.files.length>1?' ('+nx.files.length+')':''}</button>`:''}`;
  placeNotch();
 }else if(loaded){n.className='next none';n.dataset.id='';n.innerHTML='<span class="lab">Keine anstehende Fahrt.</span>'}

 // Übersicht
 $('#mini').innerHTML=loaded?`
  ${tile('s-up','up',up.length,'anstehend',up.length?eur(up.reduce((s,t)=>s+(+t.price||0),0)):'')}
  ${tile('s-ask','ask',ask.length,'zu klären',ask.length?'Status fehlt':'')}
  ${tile('s-no','no',no.length,'ungenutzt',no.length?eur(noVal):'')}`:'';

 // Untertitel oben
 const mon=d=>d.toLocaleDateString('de-DE',{month:'long'}),now=pd(td),thisM=td.slice(0,7);
 const nThis=up.filter(t=>t.date>=td&&t.date.slice(0,7)===thisM).length;
 $('#subT').textContent=!loaded?'':nThis?nThis+(nThis===1?' Fahrt':' Fahrten')+' im '+mon(now)+' geplant':nx?'Nächste Fahrt im '+mon(pd(nx.date))+(nx.date.slice(0,4)!==td.slice(0,4)?' '+nx.date.slice(0,4):''):'Keine Fahrt geplant';

 // Zu klären
 const keep=tickets.filter(keepable).filter(t=>(keepDays(t)??0)>=0).sort((a,b)=>(a.keepUntil||'9').localeCompare(b.keepUntil||'9'));
 $('#keep').innerHTML=keep.length?fold('keep','s-ok',keep.length+(keep.length===1?' Ticket':' Tickets')+' noch nutzbar','für eine andere Fahrt'+(keep[0].keepUntil?' · bis '+fmtD(keep[0].keepUntil):''),`<p>Nicht benutzte Tickets, die du für eine andere Fahrt verwenden kannst.</p>${keep.map(t=>`<button type="button" class="kq" data-id="${esc(t.id)}"><span><b>${esc(t.from)} → ${esc(t.to)}</b><small>${esc([t.price!==''&&t.price!=null?eur(t.price):'',t.tarif,fmtD(t.date)?'gekauft für '+fmtD(t.date):''].filter(Boolean).join(' · '))}</small></span>${refPill(t)}</button>`).join('')}`):'';
 {const n=typeof tlxMatches==='function'&&tlxTok?tlxMatches().length:0;
  const f=typeof impFailed==='function'?impFailed().length:0;
  $('#tlxHint').innerHTML=(n?`<button type="button" class="tlxrow" data-go-tlx><span class="tlxlogo">T</span><span class="ft"><b>Travelynx: ${n===1?'1 Fahrt':n+' Fahrten'} zum Übernehmen</b><small>Echte Ankunft und Verspätung eintragen</small></span><span class="chev">›</span></button>`:'')+
   (f?`<button type="button" class="tlxrow warn" data-go-tlx><span class="tlxlogo">T</span><span class="ft"><b>Travelynx: ${f===1?'1 Fahrt':f+' Fahrten'} nicht eingetragen</b><small>Antippen, um es nochmal zu versuchen</small></span><span class="chev">›</span></button>`:'');
  $('#tlxBadge').hidden=!(n+f);$('#tlxBadge').textContent=n+f;}
 $('#ask').innerHTML=ask.length?fold('ask','s-ask',ask.length+(ask.length===1?' Fahrt':' Fahrten')+' zu klären','Bist du gefahren? Status eintragen',`<p>Diese Fahrten liegen in der Vergangenheit. Trag ein, ob du gefahren bist.</p>
  ${ask.map(t=>`<div class="aq" data-id="${esc(t.id)}"><h4>${esc(t.from)} → ${esc(t.to)}</h4><div class="sub">${esc(pd(t.date).toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'}))}${t.train?' · '+esc(t.train):''}${t.price!==''&&t.price!=null?' · '+esc(eur(t.price)):''}</div>
   <button type="button" class="btn askedit" data-ae>Status eintragen</button></div>`).join('')}`):'';

 // Liste
 const q=$('#q').value.trim().toLowerCase();
 const match=t=>!q||[t.from,t.to,t.train,t.book,t.note,t.seat,t.tarif,t.bc,t.zb?'Zugbindung aufgehoben':'',delayed(t)?'Verspätung':'',t.whoName,paxList(t).join(' '),viaList(t).map(v=>v.st+' '+(v.train||'')).join(' ')].join(' ').toLowerCase().includes(q);
 let arr=tickets.filter(match),pastFrom=null;
 if(filter==='up')arr=arr.filter(t=>shown(t).k==='up').sort(asc);
 else if(filter==='done')arr=arr.filter(t=>shown(t).k==='ok').sort((a,b)=>asc(b,a));
 else if(filter==='no')arr=arr.filter(t=>shown(t).k==='no').sort((a,b)=>asc(b,a));
 else{// Alle: zuerst kommende Fahrten (nächste oben), danach vergangene (neueste oben)
  const fut=arr.filter(t=>(t.date||'')>=td).sort(asc),past=arr.filter(t=>(t.date||'')<td).sort((a,b)=>asc(b,a));
  arr=fut.concat(past);if(fut.length&&past.length)pastFrom=past[0];}
 const msg={up:'Keine anstehenden Fahrten.',done:'Noch keine gefahrenen Tickets.',no:'Keine ungenutzten Tickets – sehr gut.',all:'Kein Ticket passt.'};
 let html='';
 if(!loaded)html='';
 else if(!tickets.length)html=`<div class="empty"><h3>Noch keine Tickets</h3><p>Tippe auf <b>Neu</b>, um deine erste Fahrkarte einzutragen.</p></div>`;
 else if(!arr.length)html=`<div class="empty"><p>${q?'Kein Ticket passt zur Suche.':msg[filter]}</p></div>`;
 else{let last='';arr.forEach(t=>{if(t===pastFrom){html+=`<div class="gsep">Vergangene Fahrten</div>`;last=''}const d=pd(t.date),g=d?d.toLocaleDateString('de-DE',{month:'long',year:'numeric'}):'';if(g!==last){html+=`<div class="gh">${esc(g)}</div>`;last=g}html+=item(t)})}
 $('#list').innerHTML=html;
}
function setFilter(f){filter=f;document.querySelectorAll('#fSeg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===f));renderTickets()}
$('#list').addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b||!store)return;
 const t=tickets.find(x=>x.id===b.closest('.tk').dataset.id);if(!t)return;
 const a=b.dataset.a;
 if(a==='edit')showTicket(t);
 if(a==='files')openViewer(t.files||[],0,null,t);
});
$('#keep').addEventListener('click',e=>{const b=e.target.closest('.kq');if(!b)return;const t=tickets.find(x=>x.id===b.dataset.id);if(t)showTicket(t)});
$('#ask').addEventListener('click',e=>{
 const a=e.target.closest('.aq');if(!a||!store)return;
 const t=tickets.find(x=>x.id===a.dataset.id);if(!t)return;
 if(e.target.closest('[data-ae]'))edit(t);else showTicket(t);
});
$('#mini').addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b)return;
 if(b.dataset.go==='ask'){openBox.ask=true;renderTickets();const a=$('#askbox');if(a)a.scrollIntoView({behavior:'smooth',block:'start'});return}
 setFilter(b.dataset.go);$('#fSeg').scrollIntoView({behavior:'smooth',block:'start'});
});
$('#next').addEventListener('click',e=>{const t=tickets.find(x=>x.id===$('#next').dataset.id);if(!t)return;if(e.target.closest('[data-files]'))openViewer(t.files,0,null,t);else showTicket(t)});
document.querySelectorAll('#fSeg button').forEach(b=>b.addEventListener('click',()=>setFilter(b.dataset.f)));
$('#q').addEventListener('input',renderTickets);

/* ---------- Ticket-Details ---------- */
function renderDetail(){
 const t=detailT(),el=$('#detail');
 if(!t){el.innerHTML=`<div class="empty"><h3>Ticket nicht gefunden</h3><p>Vielleicht wurde es gelöscht.</p></div>`;return}
 const d=pd(t.date),s=shown(t),st=stateOf(t),row=(k,v)=>v?`<div><dt>${k}</dt><dd>${v}</dd></div>`:'',grp=(h,r)=>r?`<section class="dbox"><h3>${h}</h3><dl class="kv">${r}</dl></section>`:'';
 const dur=t.time&&t.arr?fmtDur(spanMin(t.time,t.arr)):'';
 let late='';
 if(delayed(t)){const m=+t.delay,due=compDue(t),r=compRate(m);
  late=`<section class="dbox s-warn"><h3>Verspätung</h3><dl class="kv">${row('Verspätung am Ziel',`<b>+${m} Min</b>`)}${row('Angekommen um',t.actArr?esc(t.actArr)+' Uhr':'')}
  ${r?row('Entschädigung',{'':'noch nicht beantragt',req:'beantragt',got:'erhalten',none:'abgelehnt'}[t.comp||''])+row(t.comp==='got'?'Erhalten':'Dir stehen zu',t.comp==='got'&&t.compAmt!==''?esc(eur(t.compAmt)):due?'ca. '+esc(eur(due))+` (${r*100} %)`:'unter 4 € – keine Auszahlung'):row('Entschädigung','keine (unter 60 Minuten)')}</dl></section>`}
 const ref=st==='unused'?`<section class="dbox s-no"><h3>Nicht benutzt</h3><dl class="kv">${row('Stand',esc(REF[t.refund||'']))}${t.refund==='got'?row('Erstattet',esc(eur(t.refAmt))):''}${t.refund==='keep'||t.refund==='reused'?row('Nutzbar bis',esc(fmtD(t.keepUntil))+(t.refund==='keep'&&keepDays(t)!=null?(keepDays(t)<0?' (abgelaufen)':` (noch ${keepDays(t)} Tage)`):'')):''}${t.refund==='reused'?row('Genutzt für',esc(t.reusedFor||'')):''}</dl></section>`:'';
 const files=t.files&&t.files.length?`<section class="dbox"><h3>Dateien (${t.files.length})</h3><div class="flist">${t.files.map((f,i)=>`<div class="fitem"><button type="button" class="fopen" data-df="${i}"><span class="th">${thumbHtml(f)}</span><span class="fn"><b>${esc(f.name)}</b><small>${esc(fmtSize(f.size))}</small></span></button></div>`).join('')}</div></section>`:'';
 el.innerHTML=`
  <div class="next dhero">
   <span class="lab">${esc(s.l)}${d?' · '+esc(d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})):''}</span>
   <div class="rt"><h2>${eSt(t.from)}</h2><div class="arrow"></div><h2 class="r">${eSt(t.to)}</h2></div>
   <div class="info">${t.time||t.arr?`<span>${t.time?`<b>${esc(t.time)}</b>`:'?'} → ${t.arr?`<b>${esc(t.arr)}</b>`:'?'}${nextDay(t)?' (+1)':''}${dur?' · '+esc(dur):''}</span>`:''}${t.train&&!viaList(t).length?`<span><b>${esc(t.train)}</b></span>`:''}${t.seat?`<span>Platz <b>${esc(t.seat)}</b></span>`:''}${t.bc?`<span class="bcchip">${esc(t.bc)}</span>`:''}</div>
   ${legsHtml(t,'nlegs')}
   ${t.files&&t.files.length?`<button type="button" class="show" data-dshow>${CLIP}Ticket zeigen</button>`:''}
  </div>
  ${grp('Fahrt',row('Zug',viaList(t).length?esc(legs(t).map(l=>l.train).filter(Boolean).join(' → ')):'')+row('Wagen / Platz',esc(t.seat||''))+row('Umstiege',viaList(t).length?esc(viaList(t).map(v=>dSt(v.st)).join(', ')):'')
    +row('Ticket gilt für',(pr=>pr?`<b>${eSt(pr.from)} → ${eSt(pr.to)}</b>${pr.trains.length?' ('+esc(pr.trains.join(', '))+')':''}<br><small>Die anderen Teilstrecken sind nur mitgebucht (z. B. mit Deutschlandticket).</small>`:'')(paidRoute(t)))
    +row('Reisende Person',forOther(t)?esc(t.whoName||'Andere Person'):'Ich')+row('Mitreisende',esc(paxList(t).join(', '))))}
  ${grp('Preis',row('Preis',t.price!==''&&t.price!=null?`<b>${esc(eur(t.price))}</b>`:'')+row('Tarif',esc(t.tarif||''))+row('Klasse',t.cls==='1'?'1. Klasse':'2. Klasse')+row('BahnCard',t.bc?`<span class="pill bc">${esc(t.bc)}</span>`:'')
    +row('Auftragsnummer',t.book?`<span class="mono">${esc(t.book)}</span> <button type="button" class="copy" data-copy="${esc(t.book)}">Kopieren</button>`:''))}
  ${grp('Status',row('Status',esc(s.l))+row('Zugbindung',t.zb?'<b>aufgehoben</b>'+(paidRoute(t)?' – gilt für '+eSt(paidRoute(t).from)+' → '+eSt(paidRoute(t).to):''):'')+row('Travelynx',tlxImpLabel(t)))}
  ${late}${ref}${files}
  ${t.note?`<section class="dbox"><h3>Notiz</h3><p class="dnote">${esc(t.note)}</p></section>`:''}
  ${t.deleted?`<div class="stack dact"><button type="button" class="btn pri" data-drest>Ticket wiederherstellen</button><button type="button" class="btn danger" data-dkill>Endgültig löschen</button></div>`
   :`<div class="stack dact"><button type="button" class="btn danger" data-ddel>Ticket löschen</button></div>`}`;
 fitRoute(el.querySelector('.dhero'));
 if(t.deleted){const left=trashLeft(t);el.insertAdjacentHTML('afterbegin',`<div class="dtrash"><b>Im Papierkorb</b><span>Wird in ${left} ${left===1?'Tag':'Tagen'} endgültig gelöscht. Hol es zurück, wenn du es noch brauchst.</span></div>`)}
}
// Ticket der Detailansicht – auch eines, das im Papierkorb liegt
const detailT=()=>allT.find(x=>x.id===detailId);
const trashLeft=x=>Math.max(0,TRASH_DAYS-Math.floor((Date.now()-x.deleted)/864e5));
let killArmed=0;
$('#detail').addEventListener('click',async e=>{
 const t=detailT();if(!t||!store)return;const b=e.target.closest('button');if(!b)return;
 if(b.dataset.drest!==undefined){restore('tickets',t);toast('Ticket '+t.from+' → '+t.to+' ist zurück.');renderDetail();route()}
 else if(b.dataset.dkill!==undefined){
  if(!await confirmDlg('Ticket endgültig löschen?','„'+t.from+' → '+t.to+'“ wird samt Dateien endgültig gelöscht. Das lässt sich nicht rückgängig machen.','Ja, endgültig löschen'))return;
  hardDelete('tickets',t);toast('Endgültig gelöscht.');goTrash()}
 else if(t.deleted&&b.dataset.df===undefined&&b.dataset.dshow===undefined&&!b.dataset.copy)return;
 else if(b.dataset.dedit!==undefined)edit(t);
 else if(b.dataset.dshow!==undefined)openViewer(t.files,0,null,t);
 else if(b.dataset.df!==undefined)openViewer(t.files,+b.dataset.df,null,t);
 else if(b.dataset.copy){try{await navigator.clipboard.writeText(b.dataset.copy);toast('Auftragsnummer kopiert.')}catch(err){toast('Kopieren wurde vom Browser blockiert.')}}
 else if(b.dataset.ddel!==undefined){toTrash('tickets',[t]);go('tickets');toast('Ticket '+t.from+' → '+t.to+' liegt jetzt im Papierkorb.',true)}
});

/* ---------- Formular ---------- */
$('#f-state').innerHTML=Object.entries(ST).map(([k,v])=>`<label class="s-${v.k}"><input type="radio" name="state" value="${k}"><i></i>${v.f}</label>`).join('');
const F=['from','to','date','time','train','price','tarif','bc','cls','seat','book','note','refund','refAmt','delay','comp','compAmt','arr','actArr','keepUntil','reusedFor'];
const curState=()=>(document.querySelector('input[name=state]:checked')||{}).value||'open';
function syncKeep(){const r=$('#f-refund').value,k=r==='keep'||r==='reused';
 $('#refAmtL').hidden=r!=='got';$('#keepL').hidden=!k;$('#reusedL').hidden=r!=='reused';
 if(k&&!$('#f-keepUntil').value)$('#f-keepUntil').value=addYear($('#f-date').value);
 $('#refInfo').textContent=k?'Trag ein, bis wann du das Ticket für eine andere Fahrt nutzen kannst. Ob und wie lange das geht, hängt vom Tarif ab – im Zweifel in den Ticket-Bedingungen nachsehen.':'Ob und wie viel erstattet wird, hängt vom Tarif und vom Zeitpunkt der Stornierung ab.'}
$('#f-refund').addEventListener('change',syncKeep);
const syncRef=()=>{const s=curState();syncKeep();$('#refbox').hidden=s!=='unused';$('#delaybox').hidden=s!=='scanned';syncDelay()};
function syncDelay(){
 const m=parseInt($('#f-delay').value,10)||0,p=num($('#f-price').value),r=compRate(m);
 $('#compRow').hidden=!r;
 let h='';
 if(!m)h='Wie viele Minuten kamst du zu spät am Ziel an?';
 else if(!r)h=`Unter 60 Minuten gibt es keine Entschädigung. Ab 60 Minuten: 25 %, ab 120 Minuten: 50 % des Fahrpreises.`;
 else{const v=Math.round((+p||0)*r*100)/100;
  h=`Dir stehen <b>${r*100} %</b> des Fahrpreises zu`+(p!==''&&!Number.isNaN(p)?(v>=4?`, also etwa <b>${esc(eur(v))}</b>.`:` – das wären ${esc(eur(v))}, aber unter 4 € zahlt die Bahn nichts aus.`):'. Trag oben den Preis ein, dann rechne ich es aus.')+(r<.5?' Ab 120 Minuten wären es 50 %.':'')+' Beantragen kannst du das im DB Navigator oder auf bahn.de unter „Fahrgastrechte“.'}
 $('#delayHint').innerHTML=h;
}
$('#f-state').addEventListener('change',syncRef);
['#f-delay','#f-price'].forEach(s=>$(s).addEventListener('input',syncDelay));
// Tatsächliche Ankunft → Verspätung in Minuten ausrechnen
function calcDelay(){
 const plan=$('#f-arr').value,act=$('#f-actArr').value,h=$('#actHint');
 if(!act){h.textContent='';return}
 if(!plan){h.textContent='Trag oben die geplante Ankunft ein, dann rechne ich die Verspätung aus.';return}
 let d=spanMin(plan,act);if(d>720)d=0; // früher angekommen
 $('#f-delay').value=d;h.textContent=d?`${d} Minuten später als geplant (${plan} Uhr).`:'Pünktlich oder sogar zu früh angekommen.';syncDelay();
}
['#f-actArr','#f-arr'].forEach(s=>$(s).addEventListener('input',calcDelay));
let formFiles=[],addedNow=[],removedNow=[];
function dropUnsaved(){removeFiles(addedNow);addedNow=[];removedNow=[]}
function renderFormFiles(){
 const n=formFiles.length;
 $('#fFiles').innerHTML=formFiles.map((f,i)=>`<div class="fitem"><button type="button" class="fopen" data-i="${i}"><span class="th">${thumbHtml(f)}</span><span class="fn"><b>${esc(f.name)}</b><small>${esc(fmtSize(f.size))}${i===0&&n>1?' · wird bei „Ticket zeigen“ zuerst angezeigt':''}</small></span></button>${n>1?`<span class="fmove"><button type="button" class="fmv" data-mv="${i}" data-d="-1" aria-label="${esc(f.name)} nach oben" ${i===0?'disabled':''}>▲</button><button type="button" class="fmv" data-mv="${i}" data-d="1" aria-label="${esc(f.name)} nach unten" ${i===n-1?'disabled':''}>▼</button></span>`:''}<button type="button" class="frm" data-rm="${i}" aria-label="Datei entfernen">✕</button></div>`).join('');
}
$('#fFiles').addEventListener('click',e=>{
 const o=e.target.closest('[data-i]'),r=e.target.closest('[data-rm]'),m=e.target.closest('[data-mv]');
 if(m){const i=+m.dataset.mv,j=i+ +m.dataset.d;if(j>=0&&j<formFiles.length){[formFiles[i],formFiles[j]]=[formFiles[j],formFiles[i]];renderFormFiles();const b=document.querySelector(`#fFiles [data-mv="${j}"][data-d="${m.dataset.d}"]`)||document.querySelector(`#fFiles [data-mv="${j}"]`);if(b)b.focus()}return}
 if(o)openViewer(formFiles,+o.dataset.i);
 if(r){const f=formFiles[+r.dataset.rm];formFiles=formFiles.filter(x=>x!==f);
  if(addedNow.includes(f)){addedNow=addedNow.filter(x=>x!==f);removeFiles([f])}else removedNow.push(f);renderFormFiles()}
});
$('#fIn').addEventListener('change',async e=>{
 $('#fBusy').hidden=false;
 await pickFiles(e.target,f=>{formFiles.push(f);addedNow.push(f);renderFormFiles()});
 $('#fBusy').hidden=true;
});
let formWho='me',formPax=[];
function setWho(w){formWho=w;document.querySelectorAll('#whoSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.who===w));$('#whoNameL').hidden=w!=='other'}
$('#whoSeg').addEventListener('click',e=>{const b=e.target.closest('[data-who]');if(!b)return;setWho(b.dataset.who);if(formWho==='other')$('#f-whoName').focus()});
function renderPax(){$('#paxList').innerHTML=formPax.map((n,i)=>`<span class="chip">${esc(n)}<button type="button" data-px="${i}" aria-label="${esc(n)} entfernen">✕</button></span>`).join('')}
function addPax(){const i=$('#f-pax'),n=i.value.trim();if(!n){i.focus();return}formPax.push(n);i.value='';renderPax();i.focus()}
$('#paxAdd').addEventListener('click',addPax);
$('#f-pax').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addPax()}});
$('#paxList').addEventListener('click',e=>{const b=e.target.closest('[data-px]');if(b){formPax.splice(+b.dataset.px,1);renderPax()}});
let formVia=[];
function readVia(){return [...document.querySelectorAll('#viaList .via')].map(r=>({st:r.querySelector('[data-k=st]').value.trim(),arr:r.querySelector('[data-k=arr]').value,dep:r.querySelector('[data-k=dep]').value,train:r.querySelector('[data-k=train]').value.trim(),free:!r.querySelector('[data-k=paid]').checked}))}
function viaHint(r){const v={arr:r.querySelector('[data-k=arr]').value,dep:r.querySelector('[data-k=dep]').value},m=xferMin(v),h=r.querySelector('.xhint');
 h.className='xhint'+(m!=null&&m<SHORT?' short':'');h.textContent=m==null?'':`Umstiegszeit: ${fmtDur(m)}${m<SHORT?' – das ist knapp!':''}`}
function renderVia(){
 $('#viaList').innerHTML=formVia.map((v,i)=>`<div class="via"><div class="vhead"><b>${i+1}. Umstieg</b><button type="button" class="frm" data-vrm="${i}" aria-label="Umstieg entfernen">✕</button></div>
  <label class="vfull">Bahnhof<input data-k="st" data-st autocomplete="off" placeholder="z. B. Hannover Hbf" value="${esc(v.st||'')}"></label>
  <label>Ankunft<input data-k="arr" type="time" value="${esc(v.arr||'')}"></label>
  <label>Weiterfahrt<input data-k="dep" type="time" value="${esc(v.dep||'')}"></label>
  <label class="vfull">Weiter mit Zug<input data-k="train" autocomplete="off" placeholder="z. B. ICE 557" value="${esc(v.train||'')}"></label>
  <label class="vfull vpaid"><input type="checkbox" data-k="paid"${v.free?'':' checked'}><span>Diese Teilstrecke ist im Ticket bezahlt<small>Haken weg = nur mitgebucht, z. B. mit Deutschlandticket</small></span></label>
  <p class="xhint"></p></div>`).join('');
 document.querySelectorAll('#viaList .via').forEach(viaHint);
 $('#trainL').firstChild.textContent=formVia.length?'Erster Zug':'Zug';$('#paid0L').hidden=!formVia.length;
 $('#viaAdd').textContent=formVia.length?'+ Weiteren Umstieg hinzufügen':'+ Umstieg hinzufügen';
}
$('#swapFT').addEventListener('click',()=>{const a=$('#f-from'),b=$('#f-to');[a.value,b.value]=[b.value,a.value];const sw=$('#swapFT');sw.classList.remove('spun');void sw.offsetWidth;sw.classList.add('spun')});
$('#viaAdd').addEventListener('click',()=>{formVia=readVia();formVia.push({});renderVia();const r=[...document.querySelectorAll('#viaList .via')].pop();r.querySelector('[data-k=st]').focus()});
$('#viaList').addEventListener('click',e=>{const b=e.target.closest('[data-vrm]');if(!b)return;formVia=readVia();formVia.splice(+b.dataset.vrm,1);renderVia()});
$('#viaList').addEventListener('input',e=>{const r=e.target.closest('.via');if(r)viaHint(r)});
/* Ungespeicherte Eingaben erkennen */
let formSnapV='';
function formSnap(){return JSON.stringify([[...$('#frm').querySelectorAll('input,select,textarea')].filter(e=>e.type!=='file').map(e=>e.type==='checkbox'||e.type==='radio'?e.checked:e.value),formFiles.map(f=>f.id),formPax,formWho])}
function formClean(){formSnapV=formSnap()}
const formDirty=()=>curView==='neu'&&!!formSnapV&&formSnap()!==formSnapV;
const askLeave=()=>confirmDlg(editing?'Änderungen verwerfen?':'Eingaben verwerfen?',editing?'Du hast das Ticket geändert, aber noch nicht gespeichert.':'Das neue Ticket ist noch nicht gespeichert.','Ja, verwerfen');
window.addEventListener('beforeunload',e=>{if(formDirty()){e.preventDefault();e.returnValue=''}});
function fillForm(t){
 document.querySelectorAll('#frm option[data-tmp]').forEach(o=>o.remove());
 formFiles=t&&t.files?t.files.slice():[];addedNow=[];removedNow=[];renderFormFiles();
 F.forEach(k=>{let v=t?(t[k]??''):'';const el=$('#f-'+k);if(el.tagName==='SELECT'&&v!==''&&![...el.options].some(o=>o.value===String(v))){const o=new Option(v,v);o.dataset.tmp='1';el.add(o)} // alter Wert, der nicht mehr in der Liste steht, bleibt erhalten
 if((k==='price'||k==='refAmt'||k==='compAmt')&&v!=='')v=String(v).replace('.',',');$('#f-'+k).value=v});
 $('#f-zb').checked=!!(t&&t.zb);$('#f-paid0').checked=!(t&&t.free0);
 $('#actHint').textContent='';
 formVia=t?viaList(t).map(v=>({...v})):[];renderVia();
 setWho(t&&forOther(t)?'other':'me');$('#f-whoName').value=t&&t.whoName||'';formPax=t?paxList(t).slice():[];$('#f-pax').value='';renderPax();
 if(!t){$('#f-date').value=today();$('#f-cls').value='2'}
 const s=t?stateOf(t):'open';document.querySelectorAll('input[name=state]').forEach(r=>r.checked=r.value===s);syncRef();
 $('#ferr').textContent='';$('#delBtn').hidden=!t;
 $('#saveBtn').textContent=t?'Änderungen speichern':'Ticket speichern';
 $('#pdfImp').hidden=!!t;if(!t){pendingRet=null;$('#pdfTxtBox').hidden=true;$('#pdfTxt').textContent='';pdfMsg('Wähle das Ticket-PDF der Bahn. Die App liest es nur auf deinem Gerät, füllt das Formular aus und hängt das PDF an. Danach kurz prüfen und speichern.')}trainHint();formClean();
}
$('#frm').addEventListener('submit',async e=>{
 e.preventDefault();if(!store)return;
 const v={};F.forEach(k=>v[k]=$('#f-'+k).value.trim());
 if(!v.from||!v.to||!v.date){$('#ferr').textContent='Bitte mindestens Von, Nach und Datum ausfüllen.';return}
 v.price=num(v.price);v.refAmt=num(v.refAmt);v.compAmt=num(v.compAmt);
 v.delay=v.delay===''?'':Math.max(0,parseInt(v.delay,10)||0);
 if(Number.isNaN(v.price)||Number.isNaN(v.refAmt)||Number.isNaN(v.compAmt)){$('#ferr').textContent='Ein Betrag ist keine Zahl.';return}
 {const vv=readVia().filter(x=>x.st);if(vv.length&&!$('#f-paid0').checked&&vv.every(x=>x.free)){$('#ferr').textContent='Mindestens eine Teilstrecke muss im Ticket bezahlt sein.';return}}
 const t=withState({...(editing||{}),...v,zb:$('#f-zb').checked,via:readVia().filter(v=>v.st).map(v=>{const o={...v};if(!o.free)delete o.free;return o}),free0:readVia().some(v=>v.st)&&!$('#f-paid0').checked,who:formWho,whoName:formWho==='other'?$('#f-whoName').value.trim():'',pax:formPax.concat($('#f-pax').value.trim()?[$('#f-pax').value.trim()]:[]),files:formFiles.slice(),id:editing?editing.id:uid(),created:editing?.created||Date.now()},curState());
 try{await store.save(t);removeFiles(removedNow);addedNow=[];removedNow=[];formClean();const wasEdit=!!editing;editing=null;
  const pr=!wasEdit&&pendingRet;pendingRet=null;
  if(pr){go('neu');fillForm(null);applyTrip(pr.trip,pr.r,pr.price);try{const f=await addFile(pr.file);formFiles.push(f);addedNow.push(f);renderFormFiles()}catch(e){}
   pdfMsg('Hinfahrt gespeichert. Jetzt die Rückfahrt prüfen und speichern (das PDF ist wieder angehängt).','ok');scrollTo(0,0);toast('Hinfahrt gespeichert – jetzt die Rückfahrt.');return}
  go(wasEdit?'t/'+encodeURIComponent(t.id):'tickets');toast(wasEdit?'Änderungen gespeichert.':'Ticket gespeichert.')}
 catch(err){$('#ferr').textContent='Speichern fehlgeschlagen: '+(err&&err.message||err)}
});
$('#delBtn').addEventListener('click',()=>{
 if(!editing)return;const t=editing;formClean();dropUnsaved();toTrash('tickets',[t]);editing=null;go('tickets');
 toast('Ticket '+t.from+' → '+t.to+' liegt jetzt im Papierkorb.',true);
});

/* ---------- Ticket aus PDF einlesen (läuft nur auf dem Gerät, nichts geht an Dritte) ---------- */
async function pdfLines(file){
 const lib=await loadPdf(),doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,out=[];
 try{
  for(let p=1;p<=Math.min(doc.numPages,8);p++){
   const tc=await (await doc.getPage(p)).getTextContent(),rows=[];
   for(const it of tc.items){
    if(!it.str||!it.str.trim())continue;
    const x=it.transform[4],y=it.transform[5],h=Math.abs(it.transform[3])||it.height||8;
    let r=rows.find(r=>Math.abs(r.y-y)<=Math.max(1.5,h*0.35));if(!r){r={y,items:[]};rows.push(r)}
    r.items.push({x,s:it.str,w:it.width||0,h});
   }
   rows.sort((a,b)=>b.y-a.y);
   for(const r of rows){r.items.sort((a,b)=>a.x-b.x);let s='',end=null;
    for(const i of r.items){if(end!=null&&i.x-end>Math.max(1,i.h*0.2))s+=' ';s+=i.s;end=i.x+i.w}
    s=s.replace(/\s+/g,' ').trim();if(s)out.push(s)}
  }
 }finally{try{doc.destroy()}catch(e){}}
 return out;
}
const TARIFE=['Super Sparpreis Young','Sparpreis Young','Super Sparpreis Europa','Sparpreis Europa','Super Sparpreis','Sparpreis','Flexpreis Plus','Flexpreis Europa','Flexpreis','Deutschland-Ticket'];
const PRODRX=/\b(ICE|ECE|EC|IC|RJX|RJ|NJ|EN|IRE|MEX|RE|RB|FLX|TGV|EST|ES|WB|S|Bus|STR|U)\s?(\d{1,6})\b(?:\s*\((?:Zug-?Nr\.?\s*)?(\d{3,6})\))?/i;
const FERN=/^(ICE|ECE|EC|IC|RJX|RJ|NJ|EN|FLX|TGV|EST|ES)$/i;
const pad2=n=>String(n).padStart(2,'0');
function parseTicket(lines){
 const txt=lines.join('\n'),r={legs:[],ret:[]};
 // Jahr aus dem Reisedatum (sonst aus irgendeinem vollen Datum)
 const full=txt.match(/(?:fahrt am|Gültig(?:keit)?:?\s*(?:ab|vom)?\s*(?:[A-Za-z]{2,3}\.?,?\s*)?)\s*(\d{1,2})\.(\d{1,2})\.(20\d{2})/i)||txt.match(/\b(\d{1,2})\.(\d{1,2})\.(20\d{2})\b/);
 const baseY=full?+full[3]:new Date().getFullYear(),baseM=full?+full[2]:new Date().getMonth()+1;
 const ymd=(d,m,y)=>{y=y?(String(y).length===2?2000+ +y:+y):(m<baseM-6?baseY+1:baseY);return y+'-'+pad2(m)+'-'+pad2(d)};
 r.full=full?ymd(+full[1],+full[2],full[3]):'';
 // Fahrplan-Zeilen: "Köln Hbf 16.12. ab 08:44 5 ICE 945 Wg. 7, Pl. 64"
 // Das Datum steht nicht immer in jeder Zeile – dann gilt das letzte.
 const ROW=/^(.*?)\s*(?:\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})?\s+)?\b(ab|an)\s+(\d{1,2}):(\d{2})\b(.*)$/i;
 let part='legs',cur=null,prev='',lastDate=r.full;const seen=new Set();
 for(const l of lines){
  const m=l.match(ROW);
  if(!m){if(/\bHinfahrt\b/i.test(l)){part='legs';cur=null}else if(/\bRückfahrt\b/i.test(l)){part='ret';cur=null}prev=l;continue}
  let st=m[1].replace(/^(Halt|Bahnhof)\s+/i,'').trim();if(!st)st=prev.trim();
  if(!st||st.length>60||/[:€]/.test(st)||(!m[2]&&!/^[A-ZÄÖÜ]/.test(st))){prev=l;continue}
  prev='';
  if(m[2])lastDate=ymd(+m[2],+m[3],m[4]);
  const date=lastDate,time=pad2(m[6])+':'+m[7],rest=m[8]||'';
  if(m[5].toLowerCase()==='ab'){
   const p=rest.match(PRODRX),s=rest.match(/(?:Wg\.?|Wagen)\s*(\d+)\s*,?\s*(?:Pl\.?|Platz|Plätze)\s*(\d+(?:\s*[,\-]\s*\d+)*)/i);
   const typ=p?(/^(bus|str)$/i.test(p[1])?p[1][0].toUpperCase()+p[1].slice(1).toLowerCase():p[1].toUpperCase()):'';
   cur={from:st,date,dep:time,train:p?typ+' '+(p[3]||p[2]):'',seat:s?'Wg. '+s[1]+', Pl. '+s[2].replace(/\s+/g,''):'',fern:!!p&&FERN.test(p[1])};
  }else if(cur){
   cur.to=st;cur.arr=time;const k=cur.from+'|'+cur.date+'|'+cur.dep;
   if(!seen.has(k)){seen.add(k);r[part].push(cur)}cur=null;
  }
 }
 // Strecke ohne Fahrplan: "Hinfahrt: Köln Hbf → Berlin Hbf, mit ICE"
 const rt=txt.match(/Hinfahrt:?\s*([^\n→]+?)\s*(?:→|->|➞|➔)\s*([^\n,]+)/i)||txt.match(/^([^\n→]{3,40}?)\s*(?:→|➞|➔)\s*([^\n,]{3,40})$/m);
 if(rt){r.from=rt[1].replace(/^(von|ab)\s+/i,'').trim();r.to=rt[2].replace(/\s+mit\s.*$/i,'').trim()}
 r.tarif=TARIFE.find(t=>new RegExp('(^|[^A-Za-zäöü])'+t.replace(/ /g,'\\s+')+'(?![A-Za-zäöü])','i').test(txt))||'';
 const cl=txt.match(/Klasse:?\s*([12])\b/i)||txt.match(/\b([12])\.\s?Klasse/i);r.cls=cl?cl[1]:'';
 const bc=txt.match(/\bBC\s?(25|50|100)\b/)||txt.match(/BahnCard\s?(25|50|100)\b[^\n]*(?:Kl|Erwachsen|Person|Rabatt|Ermäßig)/i)||txt.match(/(?:Erwachsen|Person|Ermäßig)[^\n]*BahnCard\s?(25|50|100)\b/i);r.bc=bc?'BahnCard '+bc[1]:'';
 const pr=txt.match(/(?:Gesamtpreis|Gesamtbetrag|Summe)[^\d\n]{0,25}(\d{1,4}(?:\.\d{3})*,\d{2})/i)||txt.match(/\bPreis[^\d\n]{0,25}(\d{1,4},\d{2})\s*€/i);r.price=pr?pr[1].replace(/\./g,''):'';
 const bk=txt.match(/Auftrags?(?:nummer|-?Nr\.?)?:?\s*(\d[\d ]{8,18}\d)\b/i)||txt.match(/Auftrag(?:snummer)?:?\s*([A-Z0-9]{6})\b/);r.book=bk?bk[1].replace(/\s+/g,''):'';
 if(!r.legs.length&&r.ret.length){r.legs=r.ret;r.ret=[]}
 const rb=txt.match(/Rückfahrt:?\s*([^\n→]+?)\s*(?:→|->|➞|➔)\s*([^\n,]+)/i);
 if(rb){r.rfrom=rb[1].trim();r.rto=rb[2].replace(/\s+mit\s.*$/i,'').trim()}
 return r;
}
// Welche Teilstrecken gehören zum Ticket? Steht oben „Hinfahrt: A → B“, nur die Teilstrecken von A bis B.
// (Z. B. Regionalzug davor/danach, der mit dem Deutschlandticket o. ä. gefahren wird.)
function pickLegs(legs,from,to){
 const sel=legs.map(()=>true);if(legs.length<2||!from||!to)return sel;
 const a=legs.findIndex(l=>sameSt(l.from,from));let z=-1;for(let i=legs.length-1;i>=0;i--)if(sameSt(legs[i].to,to)){z=i;break}
 if(a<0||z<0||z<a)return sel;
 return legs.map((l,i)=>i>=a&&i<=z);
}
// Fahrt (Liste von Teilstrecken) in Formularwerte umwandeln
function tripOf(legs,r,sel){
 if(!legs.length)return r.from&&r.to?{from:r.from,to:r.to,date:r.full}:null;
 sel=sel||legs.map(()=>true);
 const a=legs[0],z=legs[legs.length-1],seats=[...new Set(legs.filter((l,i)=>sel[i]).map(l=>l.seat).filter(Boolean))];
 return{from:a.from,to:z.to,date:a.date,time:a.dep,arr:z.arr,train:a.train,seat:seats.join(' / '),free0:legs.length>1&&!sel[0],
  via:legs.slice(1).map((l,i)=>({st:l.from,arr:legs[i].arr,dep:l.dep,train:l.train,free:!sel[i+1]}))};
}
function setSel(id,v){const el=$('#'+id);if(!v)return;if(![...el.options].some(o=>o.value===v)){const o=new Option(v,v);o.dataset.tmp='1';el.add(o)}el.value=v}
function applyTrip(trip,r,price){
 for(const k of ['from','to','date','time','arr','train','seat'])if(trip[k])$('#f-'+k).value=trip[k];
 if(price)$('#f-price').value=price;
 setSel('f-tarif',r.tarif);setSel('f-bc',r.bc);if(r.cls)$('#f-cls').value=r.cls;
 if(r.book)$('#f-book').value=r.book;
 $('#f-paid0').checked=!trip.free0;
 formVia=(trip.via||[]).map(v=>({...v}));renderVia();trainHint();
}
const halfPrice=p=>{const n=num(p);return n&&!Number.isNaN(n)?String((Math.round(n*50)/100).toFixed(2)).replace('.',','):''};
let pendingRet=null;
function pdfMsg(t,c){const m=$('#pdfMsg');m.textContent=t;m.className='pdfmsg'+(c?' '+c:'')}
async function importPdf(file){
 if(!/pdf/i.test(file.type||'')&&!/\.pdf$/i.test(file.name||'')){pdfMsg('Das ist kein PDF. Bitte das Ticket als PDF auswählen.','warn');return}
 pdfMsg('PDF wird gelesen …');
 let r=null;
 try{const lines=await pdfLines(file);r=parseTicket(lines);r.lines=lines}catch(e){console.error(e)}
 let f;try{f=await addFile(file);formFiles.push(f);addedNow.push(f);renderFormFiles()}catch(e){pdfMsg(e.message||String(e),'warn');return}
 if(r){const t=$('#pdfTxt');t.textContent=r.lines.join('\n');$('#pdfTxtBox').hidden=false}
 const selO=r?pickLegs(r.legs,r.from,r.to):[],selR=r?pickLegs(r.ret,r.rfrom||r.to,r.rto||r.from):[];
 const out=r&&tripOf(r.legs,r,selO),back=r&&r.ret.length?tripOf(r.ret,r,selR):null;
 if(!out){pendingRet=null;pdfMsg('Das PDF ist angehängt, aber die Fahrt konnte nicht gelesen werden. Bitte die Felder selbst ausfüllen.','warn');return}
 applyTrip(out,r,back?halfPrice(r.price):r.price);
 pendingRet=back?{trip:back,r,price:halfPrice(r.price),file}:null;
 const skipped=selO.filter(x=>!x).length;
 const miss=[['Datum',out.date],['Abfahrt',out.time],['Ankunft',out.arr],['Zug',out.train],['Preis',r.price],['Tarif',r.tarif],['Auftragsnummer',r.book]].filter(x=>!x[1]).map(x=>x[0]);
 const dup=r.book&&tickets.find(t=>t.book===r.book&&t.date===out.date&&t.from===out.from);
 let msg='Ticket gelesen: '+out.from+' → '+out.to+(out.via&&out.via.length?' ('+out.via.length+' Umstieg'+(out.via.length>1?'e':'')+' eingetragen)':'')+'. Bitte alles kurz prüfen.';
 if(skipped)msg+=' '+skipped+(skipped>1?' Teilstrecken sind':' Teilstrecke ist')+' laut Ticket nur mitgebucht und als „nicht im Ticket“ markiert. Bezahlt ist: '+r.legs.find((l,i)=>selO[i]).from+' → '+[...r.legs].reverse().find((l,i)=>selO[r.legs.length-1-i]).to+'. Ändern kannst du das bei den Umstiegen.';
 if(miss.length)msg+=' Nicht gefunden: '+miss.join(', ')+'.';
 if(back)msg+=' Rückfahrt erkannt: Nach dem Speichern füllt die App das Formular für die Rückfahrt aus. Der Preis wurde halbiert.';
 if(dup)msg+=' Achtung: Dieses Ticket ist anscheinend schon gespeichert.';
 pdfMsg(msg,dup||miss.length>2?'warn':'ok');
}
$('#pdfIn').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(f)await importPdf(f)});
// Hinweis zum Zug: Travelynx braucht Zuggattung + Zugnummer (nicht die Linie)
function trainHint(){
 const v=$('#f-train').value.trim(),h=$('#trainHint'),m=v.match(/^([A-Za-z]+)\s*(\d+)$/);let t='';
 if(v&&!m)t='Bitte so eintragen: Zuggattung und Zugnummer, z. B. „ICE 945“. Dann klappen Einchecken und Eintragen bei Travelynx.';
 else if(m&&/^(RE|RB|S|IRE)$/i.test(m[1])&&+m[2]<100)t='Das sieht nach einer Linie aus („'+v+'“). Travelynx braucht die Zugnummer, z. B. „RE 10123“ – sie steht auf dem Ticket oder in der DB-App.';
 h.className='full xhint short';h.textContent=t;
}
$('#f-train').addEventListener('input',trainHint);
$('#f-train').addEventListener('blur',()=>{const el=$('#f-train'),m=el.value.trim().match(/^([A-Za-z]+)\s*(\d+)$/);if(m){el.value=m[1].toUpperCase()+' '+m[2];trainHint()}});

/* ---------- Statistik ---------- */
function renderStats(){
 const el=$('#stats');
 if(!tickets.length){el.innerHTML=`<div class="empty"><h3>Noch keine Daten</h3><p>Sobald du Tickets einträgst, siehst du hier deine Ausgaben.</p></div>`;return}
 const sum=tickets.reduce((s,t)=>s+(+t.price||0),0);
 const yr=String(new Date().getFullYear()),yrSum=tickets.filter(t=>(t.date||'').startsWith(yr)).reduce((s,t)=>s+(+t.price||0),0);
 // Status-Verteilung
 const groups=[['up','Anstehend'],['ask','Zu klären'],['ok','Gefahren'],['no','Nicht benutzt']].map(([k,l])=>({k,l,n:tickets.filter(t=>shown(t).k===k).length}));
 
 // Ungenutzt / Erstattung
 const no=tickets.filter(t=>stateOf(t)==='unused');
 const noVal=no.reduce((s,t)=>s+(+t.price||0),0);
 const got=no.filter(t=>t.refund==='got').reduce((s,t)=>s+(+t.refAmt||0),0);
 const req=no.filter(t=>t.refund==='req'),open=no.filter(t=>!t.refund);
 const kp=no.filter(t=>t.refund==='keep'&&(keepDays(t)??0)>=0),exp=no.filter(t=>t.refund==='keep'&&(keepDays(t)??0)<0),reu=no.filter(t=>t.refund==='reused');
 const pSum=a=>a.reduce((s,t)=>s+(+t.price||0),0);
 const lost=no.filter(t=>t.refund==='none').reduce((s,t)=>s+(+t.price||0),0)+no.filter(t=>t.refund==='got').reduce((s,t)=>s+Math.max(0,(+t.price||0)-(+t.refAmt||0)),0)+pSum(exp);
 // Verspätungen
 const late=tickets.filter(delayed),late60=late.filter(t=>compRate(+t.delay));
 const cGot=late60.filter(t=>t.comp==='got').reduce((s,t)=>s+(+t.compAmt||0),0);
 const cReq=late60.filter(t=>t.comp==='req'),cOpen=late60.filter(t=>!t.comp&&compDue(t));
 // Monate
 const now=new Date(),months=[];
 for(let i=5;i>=-3;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  months.push({f:i<0,c:i===0,l:MON[d.getMonth()]+' '+String(d.getFullYear()).slice(2),v:tickets.filter(t=>(t.date||'').startsWith(k)).reduce((s,t)=>s+(+t.price||0),0)})}
 const mMax=Math.max(1,...months.map(m=>m.v));
 const rm={};tickets.forEach(t=>{const k=t.from+' → '+t.to;rm[k]=rm[k]||{n:0,s:0};rm[k].n++;rm[k].s+=(+t.price||0)});
 const routes=Object.entries(rm).sort((a,b)=>b[1].n-a[1].n||b[1].s-a[1].s).slice(0,5),rMax=routes[0][1].n;
 el.innerHTML=`
  <div class="big"><span>Insgesamt ausgegeben</span><b>${esc(eur(sum))}</b><p>${tickets.length} Tickets · davon ${esc(yr)}: ${esc(eur(yrSum))}</p></div>
  <h3 class="sec">Status deiner Tickets</h3>
  <div class="stbar">${groups.filter(x=>x.n).map(x=>`<span class="s-${x.k}" style="width:${x.n/tickets.length*100}%"></span>`).join('')}</div>
  <div class="legend">${groups.map(x=>`<div class="s-${x.k}"><i></i>${x.l}<b>${x.n}</b></div>`).join('')}</div>
  <h3 class="sec">Ungenutzte Tickets</h3>
  ${no.length?`<div class="money"><span style="color:var(--mut);font-size:14px">Wert ungenutzter Tickets</span><div class="tot" style="color:var(--c-no)">${esc(eur(noVal))}</div>
   <div class="rows">
    <div><span>Erstattet</span><b style="color:var(--c-ok)">${esc(eur(got))}</b></div>
    <div><span>Beantragt (${req.length})</span><b>${esc(eur(req.reduce((s,t)=>s+(+t.price||0),0)))}</b></div>
    ${reu.length?`<div><span>Für andere Fahrt genutzt (${reu.length})</span><b style="color:var(--c-ok)">${esc(eur(pSum(reu)))}</b></div>`:''}
    ${kp.length?`<div><span>Noch nutzbar (${kp.length})</span><b style="color:var(--c-up)">${esc(eur(pSum(kp)))}</b></div>`:''}
    <div><span>Noch nicht geprüft (${open.length})</span><b>${esc(eur(open.reduce((s,t)=>s+(+t.price||0),0)))}</b></div>
    <div><span>Verloren</span><b style="color:var(--c-no)">${esc(eur(lost))}</b></div>
   </div></div>`:`<p style="color:var(--mut);margin:0">Keine ungenutzten Tickets.</p>`}
  <h3 class="sec">Verspätungen</h3>
  ${late.length?`<div class="money"><span style="color:var(--mut);font-size:14px">${late.length} verspätete Fahrt${late.length>1?'en':''} · zusammen ${late.reduce((s,t)=>s+(+t.delay||0),0)} Minuten</span>${(()=>{const pend=cOpen.reduce((s,t)=>s+compDue(t),0)+cReq.reduce((s,t)=>s+compDue(t),0);
    return cGot>0?`<div class="tot" style="color:var(--c-ok)">${esc(eur(cGot))} <small>erhalten</small></div>${pend?`<div class="tot2" style="color:var(--c-ask)">+ ${esc(eur(pend))} noch offen</div>`:''}`
     :pend?`<div class="tot" style="color:var(--c-ask)">${esc(eur(pend))} <small>möglich</small></div><div class="tot2">${cOpen.length?'noch nicht beantragt':'beantragt, noch nicht erhalten'}</div>`
     :`<div class="tot" style="color:var(--mut)">${esc(eur(0))}</div><div class="tot2">Keine Entschädigung fällig (erst ab 60 Min.)</div>`})()}
   <div class="rows">
    <div><span>Entschädigung erhalten</span><b style="color:var(--c-ok)">${esc(eur(cGot))}</b></div>
    <div><span>Beantragt (${cReq.length})</span><b>${esc(eur(cReq.reduce((s,t)=>s+compDue(t),0)))}</b></div>
    <div><span>Noch nicht beantragt (${cOpen.length})</span><b style="color:var(--c-ask)">${esc(eur(cOpen.reduce((s,t)=>s+compDue(t),0)))}</b></div>
   </div></div>`:`<p style="color:var(--mut);margin:0">Keine Verspätungen eingetragen.</p>`}
  <h3 class="sec">Ausgaben pro Monat</h3>
  <div class="bars">${months.map(m=>`${m.f&&!months[months.indexOf(m)-1].f?'<div class="mdiv">Kommende Monate · bereits gekaufte Tickets</div>':''}<div class="row${m.f?' fut':''}${m.c?' cur':''}"><span class="lab">${esc(m.l)}</span><div class="track"><div class="fill" style="width:${m.v/mMax*100}%"></div></div><span class="v">${esc(eur(m.v))}</span></div>`).join('')}</div>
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
/* ---------- Vollständige Sicherung (ZIP mit Tickets, Dokumenten und allen Dateien) ----------
 Einfaches ZIP ohne Kompression (PDFs und Fotos sind schon komprimiert). Lässt sich auch am Computer öffnen.
 Inhalt: zugtickets.json (Tickets, Dokumente, Papierkorb, Dateiliste) und dateien/<pfad>. Die Sicherung ist unverschlüsselt. */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zipDate(d){return{t:(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),d:((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate()}}
async function makeZip(entries){ // entries: [{name, data:Uint8Array}]
 const parts=[],central=[];let off=0;const{t,d}=zipDate(new Date());
 for(const e of entries){
  const nm=te.encode(e.name),crc=crc32(e.data),sz=e.data.length;
  const h=new DataView(new ArrayBuffer(30));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,t,true);h.setUint16(12,d,true);
  h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
  parts.push(h.buffer,nm,e.data);
  const c=new DataView(new ArrayBuffer(46));
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,t,true);c.setUint16(14,d,true);
  c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
  central.push(c.buffer,nm);off+=30+nm.length+sz;
 }
 const cs=central.reduce((a,x)=>a+x.byteLength,0),end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
 return new Blob([...parts,...central,end.buffer],{type:'application/zip'});
}
async function readZip(file){ // nur ZIPs ohne Kompression (wie von dieser App erzeugt)
 const tail=new DataView(await file.slice(Math.max(0,file.size-65557)).arrayBuffer());
 let e=-1;for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50){e=i;break}
 if(e<0)throw new Error('Das ist keine gültige Sicherung (kein ZIP).');
 const n=tail.getUint16(e+10,true),cs=tail.getUint32(e+12,true),co=tail.getUint32(e+16,true);
 const cd=new DataView(await file.slice(co,co+cs).arrayBuffer()),out=new Map();let p=0;
 for(let i=0;i<n;i++){
  if(cd.getUint32(p,true)!==0x02014b50)throw new Error('Die Sicherung ist beschädigt.');
  const meth=cd.getUint16(p+10,true),sz=cd.getUint32(p+20,true),nl=cd.getUint16(p+28,true),xl=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true),lo=cd.getUint32(p+42,true);
  const name=td.decode(new Uint8Array(cd.buffer,p+46,nl));p+=46+nl+xl+cl;
  if(meth!==0)throw new Error('Diese ZIP-Datei ist komprimiert. Nimm bitte die Original-Sicherung aus der App.');
  const lh=new DataView(await file.slice(lo,lo+30).arrayBuffer()),st=lo+30+lh.getUint16(26,true)+lh.getUint16(28,true);
  out.set(name,file.slice(st,st+sz));
 }
 return out;
}
const backupDay=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
let backupBusy=false;
$('#expZip').addEventListener('click',async()=>{
 if(backupBusy)return;
 if(encLocked()){toast('Entsperre die App zuerst mit deinem Verschlüsselungs-Passwort.');return}
 const m=$('#expMsg'),btn=$('#expZip');m.style.color='var(--mut)';backupBusy=true;btn.disabled=true;
 try{
  const paths=allPaths(),meta=new Map(),entries=[],missing=[];
  allT.forEach(t=>(t.files||[]).forEach(f=>meta.set(f.path,f)));allD.forEach(d=>d.file&&meta.set(d.file.path,d.file));
  let i=0;
  for(const path of paths){
   i++;m.textContent='Dateien werden gesammelt: '+i+' von '+paths.length+' …';
   try{const b=await getBlob(meta.get(path)||{path});entries.push({name:'dateien/'+path,data:new Uint8Array(await b.arrayBuffer()),type:b.type})}
   catch(e){missing.push((meta.get(path)||{}).name||path)}
  }
  const info={app:'zugtickets',v:1,created:new Date().toISOString(),tickets:allT,documents:allD,
   files:entries.map(e=>({path:e.name.slice(8),type:e.type||''})),missing};
  m.textContent='Sicherung wird erstellt …';
  const zip=await makeZip([{name:'zugtickets.json',data:te.encode(JSON.stringify(info,null,1))},...entries]);
  const a=document.createElement('a');a.href=URL.createObjectURL(zip);a.download='zugtickets-sicherung-'+backupDay()+'.zip';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  m.textContent='Fertig: '+allT.filter(t=>!t.deleted).length+' Tickets, '+allD.filter(d=>!d.deleted).length+' Dokumente und '+entries.length+' Dateien ('+fmtSize(zip.size)+').'+
   (missing.length?' Nicht dabei, weil ohne Internet nicht abrufbar: '+missing.length+' Datei(en). Versuch es online noch einmal.':'');
  if(missing.length)m.style.color='var(--c-warn)';
  ls.set('zt.lastBackup',Date.now());
 }catch(e){m.style.color='';m.textContent='Hat nicht geklappt: '+(e.message||e)}
 backupBusy=false;btn.disabled=false;
});
$('#impZipBtn').addEventListener('click',()=>$('#impZip').click());
$('#impZip').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const m=$('#impMsg');m.style.color='';
 if(encLocked()){m.textContent='Entsperre die App zuerst mit deinem Verschlüsselungs-Passwort.';return}
 try{
  m.textContent='Sicherung wird gelesen …';
  const z=await readZip(file),j=z.get('zugtickets.json');
  if(!j)throw new Error('In der Datei fehlt zugtickets.json. Ist das eine Sicherung dieser App?');
  const info=JSON.parse(await j.text());
  if(info.app!=='zugtickets'||!Array.isArray(info.tickets))throw new Error('Das ist keine Sicherung dieser App.');
  const types=new Map((info.files||[]).map(f=>[f.path,f.type]));
  if(!await confirmDlg('Sicherung einlesen?','Vom '+new Date(info.created).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})+': '+info.tickets.length+' Tickets, '+(info.documents||[]).length+' Dokumente, '+types.size+' Dateien. Fehlende Einträge werden ergänzt, ältere durch neuere ersetzt. Nichts wird gelöscht.','Ja, einlesen'))return;
  // Dateipfade gehören zum Konto: bei anderem Konto umschreiben
  const me=(user&&user.id)||'local',map=new Map();
  const fix=f=>{if(!f||!f.path)return f;const rest=f.path.replace(/^[^/]*\//,'');const np=me+'/'+rest;if(np!==f.path)map.set(f.path,np);return{...f,path:np}};
  const newer=(have,x)=>!have||(+x.updated||+x.deleted||0)>(+have.updated||+have.deleted||0);
  let nt=0,nd=0,nf=0;
  for(const t0 of info.tickets){if(!t0||!t0.id)continue;const t={...t0,files:(t0.files||[]).map(fix)};if(newer(allT.find(x=>x.id===t.id),t)){await store.save(t);nt++}}
  for(const d0 of info.documents||[]){if(!d0||!d0.id)continue;const d={...d0,file:fix(d0.file)};if(newer(allD.find(x=>x.id===d.id),d)){await docStore.save(d);nd++}}
  let i=0;
  for(const [old,type] of types){
   i++;m.textContent='Dateien werden übernommen: '+i+' von '+types.size+' …';
   const part=z.get('dateien/'+old);if(!part)continue;
   const path=map.get(old)||old;
   if(await idb.get(path))continue;
   await idb.put(path,new Blob([await part.arrayBuffer()],{type:type||''}));nf++;
   if(sb&&!uploads.includes(path))uploads.push(path);
  }
  persist();renderAll();sync();
  m.style.color='var(--ok)';m.textContent='Eingelesen: '+nt+' Tickets, '+nd+' Dokumente und '+nf+' Dateien ergänzt oder aktualisiert.';
 }catch(err){m.style.color='';m.textContent='Hat nicht geklappt: '+(err.message||err)}
});
let wipeArmed=0;
$('#wipe').addEventListener('click',async()=>{
 const b=$('#wipe');
 if(!tickets.length){toast('Es gibt keine Tickets zum Löschen.');return}
 if(!await confirmDlg('Alle Tickets löschen?','Alle '+tickets.length+' Tickets wandern in den Papierkorb. Dort werden sie nach '+TRASH_DAYS+' Tagen endgültig gelöscht.','Ja, alle löschen'))return;
 const all=tickets.slice();toTrash('tickets',all);toast(all.length+' Tickets liegen jetzt im Papierkorb.',true);
});

/* ---------- Bestätigungsdialog (zweite Sicherheitsabfrage) ---------- */
function confirmDlg(title,text,ok){
 return new Promise(res=>{
  const d=$('#dlg');$('#dlgT').textContent=title;$('#dlgX').textContent=text;$('#dlgOk').textContent=ok;d.hidden=false;$('#dlgNo').focus();
  const done=v=>{d.hidden=true;d.onclick=null;document.removeEventListener('keydown',key,true);res(v)};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();done(false)}};
  document.addEventListener('keydown',key,true);
  d.onclick=e=>{if(e.target===d||e.target.id==='dlgNo')done(false);else if(e.target.id==='dlgOk')done(true)};
 });
}

/* ---------- Toast ---------- */
let tt;
function toast(msg,canUndo){$('#tmsg').textContent=msg;$('#undo').hidden=!canUndo;$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('on'),5000)}
$('#undo').addEventListener('click',()=>{
 if(lastDel){lastDel.items.forEach(x=>restore(lastDel.tb,x));lastDel=null}
 $('#toast').classList.remove('on');
});

/* ---------- Dokumente ---------- */
function renderDocs(){
 $('#docCount').textContent=docs.length?docs.length+(docs.length===1?' Dokument':' Dokumente')+' · BahnCard, Rechnungen und mehr':'BahnCard, Rechnungen und andere Dateien';
 const q=$('#dq').value.trim().toLowerCase(),el=$('#docList');
 if(!loaded){el.innerHTML='';return}
 const arr=docs.filter(d=>!q||[d.title,d.note,d.file&&d.file.name].join(' ').toLowerCase().includes(q)).sort((a,b)=>(b.created||0)-(a.created||0));
 // Dateien, die an Tickets hängen
 const tf=tickets.flatMap(t=>(t.files||[]).map((f,i)=>({t,f,i}))).filter(x=>!q||[x.f.name,x.t.from,x.t.to,x.t.train,x.t.book].join(' ').toLowerCase().includes(q)).sort((a,b)=>(b.t.date||'').localeCompare(a.t.date||'')||a.i-b.i);
 const tfHtml=tf.length?`<h3 class="gh dsec">Dateien aus deinen Tickets (${tf.length})</h3>`+tf.map(x=>`<button type="button" class="doc" data-t="${esc(x.t.id)}" data-i="${x.i}"><span class="th">${thumbHtml(x.f)}</span><span class="fn"><b>${esc(x.f.name)}</b><small>${esc([x.t.from+' → '+x.t.to,fmtD(x.t.date),fmtSize(x.f.size||0)].filter(Boolean).join(' · '))}</small></span></button>`).join(''):'';
 const anyT=tickets.some(t=>t.files&&t.files.length);
 if(!docs.length&&!anyT){el.innerHTML='<div class="empty"><h3>Noch keine Dokumente</h3><p>Lege hier alles ab, was zu keiner bestimmten Fahrt gehört: BahnCard, Deutschlandticket, Rechnungen, Belege. Dateien, die du an Tickets hängst, erscheinen hier ebenfalls.</p></div>';return}
 if(!arr.length&&!tf.length){el.innerHTML='<div class="empty"><p>Nichts passt zur Suche.</p></div>';return}
 const own=docs.length?(arr.length?`<h3 class="gh dsec">Eigene Dokumente (${arr.length})</h3>`:''):(q?'':'<p class="dhint2">Eigene Dokumente: noch keine. Lege oben z. B. deine BahnCard ab.</p>');
 el.innerHTML=own+arr.map(d=>{const f=d.file||{};return `<button type="button" class="doc" data-id="${esc(d.id)}"><span class="th">${thumbHtml(f)}</span><span class="fn"><b>${esc(d.title||f.name)}</b><small>${esc([fmtSize(f.size||0),new Date(d.created||Date.now()).toLocaleDateString('de-DE'),d.note].filter(Boolean).join(' · '))}</small></span></button>`}).join('')+tfHtml;
}
$('#docList').addEventListener('click',e=>{const b=e.target.closest('.doc');if(!b)return;if(b.dataset.t){const t=tickets.find(x=>x.id===b.dataset.t);if(t&&t.files)openViewer(t.files,+b.dataset.i);return}const d=docs.find(x=>x.id===b.dataset.id);if(d&&d.file)openViewer([d.file],0,d)});
$('#dq').addEventListener('input',renderDocs);
$('#docIn').addEventListener('change',async e=>{
 $('#dBusy').hidden=false;
 const n=await pickFiles(e.target,f=>docStore.save({id:uid(),title:f.name.replace(/\.[^.]+$/,''),note:'',file:f,created:Date.now(),updated:Date.now()}));
 $('#dBusy').hidden=true;
 if(n)toast(n===1?'Dokument hinzugefügt.':n+' Dokumente hinzugefügt.');
});

/* ---------- Papierkorb ---------- */
const TRASH_DAYS=30;
const stOf=tb=>tb==='documents'?docStore:store;
function trashItems(){return[...allT.filter(t=>t.deleted).map(x=>({tb:'tickets',x})),...allD.filter(d=>d.deleted).map(x=>({tb:'documents',x}))].sort((a,b)=>b.x.deleted-a.x.deleted)}
function toTrash(tb,items){const now=Date.now();items.forEach(x=>stOf(tb).save({...x,deleted:now}));lastDel={tb,items}}
function restore(tb,x){const{deleted,...r}=x;stOf(tb).save({...r,updated:Date.now()})}
function hardDelete(tb,x){stOf(tb).del(x.id);removeFiles(tb==='documents'?[x.file].filter(Boolean):(x.files||[]))}
let purging=false;
function purgeOld(){ // nach 30 Tagen endgültig löschen
 if(purging)return;purging=true;
 const lim=Date.now()-TRASH_DAYS*864e5;
 trashItems().filter(i=>i.x.deleted<lim).forEach(i=>hardDelete(i.tb,i.x));
 purging=false;
}
function renderTrash(){
 const items=trashItems(),el=$('#trashList');
 $('#trashTitle').textContent=items.length?'Papierkorb ('+items.length+')':'Papierkorb';
 $('#trashEmpty').hidden=!items.length;$('#trashEmpty').textContent='Papierkorb leeren';emptyArmed=0;
 if(!items.length){el.innerHTML='<p class="tnone">Leer. Gelöschte Tickets und Dokumente landen hier und werden nach '+TRASH_DAYS+' Tagen endgültig entfernt.</p>';return}
 el.innerHTML=items.map(({tb,x})=>{
  const left=Math.max(0,TRASH_DAYS-Math.floor((Date.now()-x.deleted)/864e5));
  const gv=x.kind==='voucher';
  const name=tb==='documents'?(x.title||(x.file&&x.file.name)||(gv?'Gutschein':'Dokument'))+(gv&&x.value?' · '+eur(x.value):''):x.from+' → '+x.to;
  const what=tb==='documents'?(gv?'Gutschein':'Dokument'):'Ticket '+(pd(x.date)?pd(x.date).toLocaleDateString('de-DE'):'');
  const th=tb==='documents'&&x.file?thumbHtml(x.file):'<span class="ftag">'+(tb==='documents'?(gv?'GUT':'DOK'):'TICKET')+'</span>';
  return `<div class="titem" data-tb="${tb}" data-id="${esc(x.id)}"><button type="button" class="topen" data-o aria-label="${tb==='documents'?'Dokument ansehen':'Ticket-Details ansehen'}"><span class="th">${th}</span><span class="fn"><b>${esc(name)}</b><small>${esc(what)} · noch ${left} ${left===1?'Tag':'Tage'}</small></span><span class="chev">›</span></button><button type="button" class="tbtn" data-r>Zurückholen</button><button type="button" class="tbtn tx" data-x aria-label="Endgültig löschen">✕</button></div>`;
 }).join('');
}
$('#trashList').addEventListener('click',async e=>{
 const row=e.target.closest('.titem');if(!row)return;
 const tb=row.dataset.tb,x=(tb==='documents'?allD:allT).find(i=>i.id===row.dataset.id);if(!x)return;
 if(e.target.closest('[data-o]')){if(tb==='tickets')showTicket(x);else if(x.kind==='voucher')go('gutschein/'+encodeURIComponent(x.id));else if(x.file)openViewer([x.file],0,null,null);return}
 if(e.target.closest('[data-r]')){restore(tb,x);toast((tb==='documents'?(x.kind==='voucher'?'Gutschein':'Dokument'):'Ticket')+' ist zurück.')}
 const b=e.target.closest('[data-x]');
 if(b){if(!await confirmDlg('Endgültig löschen?','„'+(tb==='documents'?(x.title||(x.file&&x.file.name)||'Dokument'):x.from+' → '+x.to)+'“ wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.','Ja, endgültig löschen'))return;
  hardDelete(tb,x);toast('Endgültig gelöscht.')}
});
let emptyArmed=0;
$('#trashEmpty').addEventListener('click',async()=>{
 const b=$('#trashEmpty');
 const n=trashItems().length;
 if(!await confirmDlg('Papierkorb endgültig leeren?',n+(n===1?' Eintrag wird':' Einträge werden')+' samt Dateien endgültig gelöscht. Das lässt sich nicht rückgängig machen.','Ja, endgültig löschen'))return;
 const items=trashItems();items.forEach(i=>hardDelete(i.tb,i.x));toast(items.length+' Einträge endgültig gelöscht.');
});

/* ---------- Akzentfarbe ---------- */
function applyAccent(a){
 if(a&&a!=='red')document.documentElement.dataset.accent=a;else delete document.documentElement.dataset.accent;
 try{if(a&&a!=='red')localStorage.setItem('zt.accent',a);else localStorage.removeItem('zt.accent')}catch(e){}
 document.querySelectorAll('#accSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.acc===(a||'red')));
 const cur=document.querySelector('#accSeg [aria-pressed=true]');$('#accName').textContent=cur?cur.textContent.trim():'Rot';
}
$('#accTog').addEventListener('click',()=>{const o=$('#accSeg').hidden;$('#accSeg').hidden=!o;$('#accTog').setAttribute('aria-expanded',o)});
document.querySelectorAll('#accSeg button').forEach(b=>b.addEventListener('click',()=>applyAccent(b.dataset.acc)));
applyAccent(document.documentElement.dataset.accent||'red');

/* ---------- Hell / Dunkel ---------- */
function applyTheme(t){
 if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;
 try{if(t==='light'||t==='dark')localStorage.setItem('zt.theme',t);else localStorage.removeItem('zt.theme')}catch(e){}
 document.querySelectorAll('#themeSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.th===(t||'auto')));
}
document.querySelectorAll('#themeSeg button').forEach(b=>b.addEventListener('click',()=>applyTheme(b.dataset.th==='auto'?'':b.dataset.th)));
function showImgQ(){const v=imgQ();document.querySelectorAll('#qSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.q===v));
 $('#qInfo').textContent={klein:'Fotos werden auf 1600 Pixel verkleinert, meist 150–400 KB pro Foto. QR-Codes bleiben gut lesbar.',mittel:'Fotos über 1 MB werden auf 2400 Pixel verkleinert, meist 400 KB–1 MB pro Foto.',original:'Fotos werden nie verkleinert, oft 3–8 MB pro Foto.'}[v]+' Gilt für neu hinzugefügte Bilder. PDFs bleiben immer unverändert.'}
document.querySelectorAll('#qSeg button').forEach(b=>b.addEventListener('click',()=>{localStorage.setItem('zt.imgq',b.dataset.q);showImgQ()}));
showImgQ();
applyTheme(document.documentElement.dataset.theme||'');

function renderPeople(){
 const n={};allT.forEach(t=>[t.whoName,...paxList(t)].forEach(x=>{x=(x||'').trim();if(x)n[x]=(n[x]||0)+1}));
 $('#dlPpl').innerHTML=Object.keys(n).sort((a,b)=>n[b]-n[a]||a.localeCompare(b,'de')).map(x=>`<option value="${esc(x)}">`).join('');
}
function renderStations(){renderPeople();
 const n={};allT.forEach(t=>[t.from,t.to,...viaList(t).map(v=>v.st)].forEach(x=>{x=(x||'').trim();if(x)n[x]=(n[x]||0)+1}));
 stOwn=n;
 $('#dlSt').innerHTML=Object.keys(n).sort((a,b)=>n[b]-n[a]||a.localeCompare(b,'de')).map(x=>`<option value="${esc(x)}">`).join('');
}

/* ---------- Bahnhofs-Vorschläge beim Tippen ---------- */
// Eigene Liste statt <datalist>, weil Firefox auf dem Handy datalist kaum anzeigt.
// Quelle: vendor/stations.js (alle DB-Bahnhöfe, nach Bedeutung sortiert) + deine schon benutzten Bahnhöfe.
let stOwn={},stAll=null,stLoading=null,stBox=null,stInp=null,stItems=[],stSel=-1;
const foldSt=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss').replace(/ae/g,'a').replace(/oe/g,'o').replace(/ue/g,'u');
function loadStations(){
 if(stAll||stLoading)return stLoading;
 stLoading=new Promise(res=>{const sc=document.createElement('script');sc.src='vendor/stations.js';
  sc.onload=()=>{stAll=(window.ZT_STATIONS||'').split('\n').filter(Boolean).map((n,i)=>({n,k:foldSt(n),r:i}));res()};
  sc.onerror=()=>{stAll=[];res()};document.head.append(sc)});
 return stLoading;
}
function stFind(q){
 const f=foldSt(q.trim()),own=Object.keys(stOwn);
 if(!f)return own.sort((a,b)=>stOwn[b]-stOwn[a]).slice(0,6);
 const seen=new Set(),res=[];
 const score=(n,k,rank)=>{if(k===f)return 0;if(k.startsWith(f))return 1;if(k.split(/[\s\-\/(),.]+/).some(w=>w.startsWith(f)))return 2;return-1};
 own.forEach(n=>{const s=score(n,foldSt(n));if(s>=0){res.push({n,s,o:-stOwn[n],r:-1});seen.add(n)}});
 (stAll||[]).forEach(x=>{if(seen.has(x.n))return;const s=score(x.n,x.k);if(s>=0)res.push({n:x.n,s,o:0,r:x.r})});
 return res.sort((a,b)=>a.s-b.s||a.o-b.o||a.r-b.r).slice(0,8).map(x=>x.n);
}
function stShow(inp){
 stInp=inp;const list=stFind(inp.value);stItems=list;stSel=-1;
 if(!list.length||(list.length===1&&list[0]===inp.value.trim())){stHide();return}
 if(!stBox){stBox=document.createElement('div');stBox.className='stsug';stBox.setAttribute('role','listbox');document.body.append(stBox);
  stBox.addEventListener('pointerdown',e=>e.preventDefault());
  stBox.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)stPick(+b.dataset.i)})}
 const own=!inp.value.trim();
 stBox.innerHTML=(own?'<div class="sth">Zuletzt benutzt</div>':'')+list.map((n,i)=>`<button type="button" role="option" data-i="${i}">${esc(n)}${stOwn[n]?'<small>benutzt</small>':''}</button>`).join('');
 const r=inp.getBoundingClientRect(),below=innerHeight-r.bottom;
 const w=Math.min(Math.max(r.width,300),innerWidth-16);stBox.style.width=w+'px';stBox.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
 if(below<220&&r.top>below){stBox.style.top='';stBox.style.bottom=(innerHeight-r.top+4)+'px'}else{stBox.style.bottom='';stBox.style.top=(r.bottom+4)+'px'}
 stBox.hidden=false;
}
function stHide(){if(stBox)stBox.hidden=true;stSel=-1}
function stPick(i){const n=stItems[i];if(!stInp||n==null)return;stInp.value=n;stInp.dispatchEvent(new Event('input',{bubbles:true}));stInp.dispatchEvent(new Event('change',{bubbles:true}));stHide()}
function stMark(){if(!stBox)return;[...stBox.querySelectorAll('[data-i]')].forEach((b,i)=>b.classList.toggle('on',i===stSel));const b=stBox.querySelector('.on');if(b)b.scrollIntoView({block:'nearest'})}
document.addEventListener('focusin',e=>{const i=e.target.closest&&e.target.closest('input[data-st]');if(!i)return;loadStations().then(()=>{if(document.activeElement===i)stShow(i)});stShow(i)});
document.addEventListener('input',e=>{const i=e.target.closest&&e.target.closest('input[data-st]');if(i&&e.isTrusted)stShow(i)});
document.addEventListener('focusout',e=>{if(e.target===stInp)setTimeout(()=>{if(document.activeElement!==stInp)stHide()},120)});
document.addEventListener('keydown',e=>{
 if(!stBox||stBox.hidden||e.target!==stInp)return;
 if(e.key==='ArrowDown'){stSel=Math.min(stItems.length-1,stSel+1);stMark();e.preventDefault()}
 else if(e.key==='ArrowUp'){stSel=Math.max(0,stSel-1);stMark();e.preventDefault()}
 else if(e.key==='Enter'&&stSel>=0){stPick(stSel);e.preventDefault()}
 else if(e.key==='Escape')stHide();
});
$('#main').addEventListener('scroll',()=>{if(stBox&&!stBox.hidden&&stInp)stShow(stInp)},{passive:true});
window.addEventListener('resize',()=>{if(stBox&&!stBox.hidden&&stInp)stShow(stInp)});
function renderAll(){renderTickets();if(typeof renderVouchers==='function'&&$('#v-gutscheine').classList.contains('on'))try{renderVouchers()}catch(e){}if(typeof renderTlxImp==='function')try{renderTlxImp()}catch(e){}if(typeof renderTlxView==='function'&&$('#v-travelynx').classList.contains('on'))renderTlxView();if($('#v-ticket').classList.contains('on'))renderDetail();renderStats();renderDocs();renderTrash();renderStations()}

/* ---------- Verschlüsselung: Einrichten, Entsperren, Passwort ändern ---------- */
function renderEnc(){
 const box=$('#encBox');if(!box)return;
 const avail=!!(sb&&user&&!user.offline&&canEnc);
 box.hidden=!avail;
 $('#encLock').hidden=!(avail&&encLocked());
 if(!avail)return;
 $('#encOff').hidden=encOn();$('#encOnBox').hidden=!encOn();
 if(encOn()){
  const n=encMig.length+uploads.length;
  $('#encState').textContent=encLocked()?'🔒 Gesperrt. Gib oben dein Verschlüsselungs-Passwort ein.':
   '✓ Eingeschaltet. Deine Tickets, Dokumente und Dateien werden verschlüsselt, bevor sie zu Supabase gehen.'+(n?' Gerade werden noch '+n+(n===1?' Datei':' Dateien')+' verschlüsselt hochgeladen …':'');
 }
}
function showEncLock(focus){renderEnc();if(focus){const b=$('#encLock');b.scrollIntoView({block:'start',behavior:'smooth'});setTimeout(()=>$('#encUP').focus(),300)}}
const encErr=(id,m)=>{$(id).textContent=m||''};
const busyBtn=async(btn,label,fn)=>{const t=btn.textContent;btn.disabled=true;btn.textContent=label;try{return await fn()}finally{btn.disabled=false;btn.textContent=t}};
function passOk(a,b,errId){
 if(a.length<10){encErr(errId,'Das Passwort braucht mindestens 10 Zeichen. Am besten ein ganzer Satz.');return false}
 if(a!==b){encErr(errId,'Die beiden Passwörter sind nicht gleich.');return false}
 return true;
}
let encTmp=null;
function encStep(n){['#encS1','#encS2','#encS3'].forEach((id,i)=>$(id).hidden=i!==n-1)}
$('#encStart').addEventListener('click',()=>{
 if(!navigator.onLine){toast('Zum Einrichten brauchst du Internet.');return}
 $('#encStart').hidden=true;$('#encSetup').hidden=false;encStep(1);encErr('#encErr');setTimeout(()=>$('#encP1').focus(),50);
});
function encReset(){encTmp=null;['#encP1','#encP2','#encChk'].forEach(i=>$(i).value='');$('#encCode').textContent='';$('#encSetup').hidden=true;$('#encStart').hidden=false;encErr('#encErr')}
$('#encCancel').addEventListener('click',encReset);
$('#encNext1').addEventListener('click',async e=>{
 const p1=$('#encP1').value,p2=$('#encP2').value;encErr('#encErr');
 if(!passOk(p1,p2,'#encErr'))return;
 await busyBtn(e.currentTarget,'Schlüssel wird erzeugt …',async()=>{
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  const code=newRecCode();
  encTmp={key,code,info:{kind:KEYROW,v:1,created:Date.now(),wp:await wrapWith(p1,key),wr:await wrapWith(normCode(code),key)}};
 });
 $('#encCode').textContent=encTmp.code;encStep(2);
});
$('#encCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(encTmp.code);toast('Kopiert. Füge ihn jetzt in deinen Passwort-Manager ein.')}catch(e){toast('Kopieren geht hier nicht. Schreib den Schlüssel bitte ab.')}});
$('#encNext2').addEventListener('click',()=>{encStep(3);setTimeout(()=>$('#encChk').focus(),50)});
$('#encBack').addEventListener('click',()=>encStep(2));
$('#encFinish').addEventListener('click',async e=>{
 encErr('#encErr');
 if(!encTmp)return;
 if(normCode($('#encChk').value)!==normCode(encTmp.code)){encErr('#encErr','Der Schlüssel stimmt nicht. Vergleiche ihn Zeichen für Zeichen mit deiner Notiz.');return}
 if(!navigator.onLine){encErr('#encErr','Du bist offline. Zum Einschalten brauchst du Internet.');return}
 try{
  await busyBtn(e.currentTarget,'Wird eingeschaltet …',async()=>{
   const rk=await sb.from('tickets').select('data').eq('id',KEYROW);
   if(rk.error)throw rk.error;
   if(rk.data&&rk.data[0]&&rk.data[0].data&&rk.data[0].data.kind===KEYROW)throw new Error('Die Verschlüsselung ist auf einem anderen Gerät schon eingerichtet. Lade die App neu und entsperre sie mit deinem Passwort.');
   await saveKeyRow(encTmp.info);
   setEncInfo(encTmp.info);await keepDek(encTmp.key);
   // Alles einmal verschlüsselt neu hochladen
   allT.forEach(t=>{const o={op:'up',t};if(!queue.some(q=>same(q,o)))queue.push(o)});
   allD.forEach(t=>{const o={tb:'documents',op:'up',t};if(!queue.some(q=>same(q,o)))queue.push(o)});
   encMig=allPaths();ls.set('zt.encMig',encMig);persist();
  });
 }catch(err){encErr('#encErr','Hat nicht geklappt: '+(err.message||err));return}
 encReset();renderEnc();
 toast('Verschlüsselung ist eingeschaltet. Deine Daten werden jetzt verschlüsselt hochgeladen.');
 sync();encMigrate();
});
$('#encUnlockFrm').addEventListener('submit',async e=>{
 e.preventDefault();encErr('#encLockErr');
 const pass=$('#encUP').value;if(!pass)return;
 const btn=e.currentTarget.querySelector('button');
 let key=null;
 await busyBtn(btn,'Wird geprüft …',async()=>{try{key=await unwrapWith(pass,encInfo.wp)}catch(err){}});
 if(!key){encErr('#encLockErr','Das Passwort stimmt nicht.');$('#encUP').select();return}
 await keepDek(key);$('#encUP').value='';renderEnc();toast('Entsperrt. Deine Daten werden geladen.');sync();
});
$('#encRecGo').addEventListener('click',async e=>{
 encErr('#encLockErr');
 const code=normCode($('#encRC').value),n1=$('#encRN1').value,n2=$('#encRN2').value;
 if(code.length!==32){encErr('#encLockErr','Der Wiederherstellungs-Schlüssel hat 32 Zeichen (8 Gruppen à 4).');return}
 if(!passOk(n1,n2,'#encLockErr'))return;
 if(!navigator.onLine){encErr('#encLockErr','Dafür brauchst du Internet.');return}
 let key=null;
 try{
  await busyBtn(e.currentTarget,'Wird geprüft …',async()=>{
   try{key=await unwrapWith(code,encInfo.wr)}catch(err){throw new Error('Der Wiederherstellungs-Schlüssel stimmt nicht.')}
   const info={...encInfo,wp:await wrapWith(n1,key)};
   await saveKeyRow(info);setEncInfo(info);await keepDek(key);
  });
 }catch(err){encErr('#encLockErr',err.message||String(err));return}
 ['#encRC','#encRN1','#encRN2'].forEach(i=>$(i).value='');$('#encRecBox').open=false;
 renderEnc();toast('Entsperrt. Dein neues Verschlüsselungs-Passwort gilt ab jetzt auf allen Geräten.');sync();
});
$('#encChange').addEventListener('click',async e=>{
 encErr('#encErr');
 const cur=$('#encCur').value,n1=$('#encN1').value,n2=$('#encN2').value;
 if(!cur){encErr('#encErr','Bitte dein aktuelles Verschlüsselungs-Passwort eingeben.');return}
 if(!passOk(n1,n2,'#encErr'))return;
 if(!navigator.onLine){encErr('#encErr','Dafür brauchst du Internet.');return}
 try{
  await busyBtn(e.currentTarget,'Wird geändert …',async()=>{
   let key;try{key=await unwrapWith(cur,encInfo.wp)}catch(err){throw new Error('Das aktuelle Passwort stimmt nicht.')}
   const info={...encInfo,wp:await wrapWith(n1,key)};
   await saveKeyRow(info);setEncInfo(info);
  });
 }catch(err){encErr('#encErr',err.message||String(err));return}
 ['#encCur','#encN1','#encN2'].forEach(i=>$(i).value='');
 toast('Verschlüsselungs-Passwort geändert. Dein Wiederherstellungs-Schlüssel bleibt gültig.');
});
/* ---------- Dauerhafter Speicher ----------
 Bittet den Browser, die Offline-Kopie (Tickets, Dateien) nicht von selbst zu löschen, wenn der Gerätespeicher knapp wird. */
const canPersist=!!(navigator.storage&&navigator.storage.persist&&navigator.storage.persisted);
async function showPersist(){
 if(!canPersist)return;$('#persistBox').hidden=false;
 let on=false,used='';try{on=await navigator.storage.persisted()}catch(e){}
 try{const est=await navigator.storage.estimate();if(est&&est.usage!=null)used=' · belegt: '+fmtSize(est.usage)}catch(e){}
 $('#persistState').innerHTML=(on?'<span class="ok">dauerhaft gespeichert ✓</span>':'<span class="no">nicht dauerhaft</span> – der Browser darf sie bei vollem Speicher löschen')+esc(used);
 $('#persistBtn').hidden=on;
}
async function askPersist(manual){
 if(!canPersist)return;
 try{if(await navigator.storage.persisted()){showPersist();return}
  const ok=await navigator.storage.persist();
  if(manual)toast(ok?'Die Offline-Kopie wird jetzt dauerhaft gespeichert.':'Der Browser hat abgelehnt. In Firefox: Schloss-Symbol neben der Adresse → Berechtigungen → „Daten im dauerhaften Speicher ablegen“ erlauben.');
 }catch(e){if(manual)toast('Dauerhafter Speicher wird von diesem Browser nicht unterstützt.')}
 showPersist();
}
$('#persistBtn').addEventListener('click',()=>askPersist(true));
// beim ersten Tippen in der App einmal nachfragen (Firefox zeigt dann eine Rückfrage)
document.addEventListener('pointerdown',()=>{if(!ls.get('zt.persistAsked',false)){ls.set('zt.persistAsked',true);askPersist(false)}},{once:true,capture:true});
showPersist();

/* ---------- Travelynx (nur lesen, über den Status-Token) ---------- */
// Die App fragt travelynx.de, in welchem Zug du eingecheckt bist bzw. zuletzt warst.
// Der Token bleibt nur auf diesem Gerät. Gesehene Fahrten werden gesammelt (zt.tlxLog),
// weil Travelynx immer nur die letzte Fahrt verrät.
const TLX_API='https://travelynx.de/api/v1/status/';
const tlxOk=x=>/^\d+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
let tlxTok=ls.get('zt.tlx',''),tlxSt=null,tlxErr='',tlxAt=0,tlxBusy=false;
let tlxLog=ls.get('zt.tlxLog',[]),tlxDone=ls.get('zt.tlxDone',[]);
const p2=n=>String(n).padStart(2,'0');
const tsD=v=>{if(v==null||v===''||v===0||v==='0')return null;const d=new Date(typeof v==='number'||/^\d+$/.test(v)?(+v)*1000:v);return isNaN(d)||+d<=0?null:d};
const okD=d=>{if(d==null||d==='')return null;if(!(d instanceof Date))d=new Date(d);return isNaN(d)||+d<=0?null:d};
const ymdOf=d=>!(d=okD(d))?'':d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const hmOf=d=>!(d=okD(d))?'':p2(d.getHours())+':'+p2(d.getMinutes());
const normSt=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss').replace(/\b(hbf|hauptbahnhof|bf|bahnhof)\b/g,'').replace(/[^a-z0-9]/g,'');
const sameSt=(a,b)=>{a=normSt(a);b=normSt(b);if(!a||!b)return false;if(a===b)return true;const[k,l]=a.length<b.length?[a,b]:[b,a];return k.length>=4&&l.startsWith(k)};
function tlxJourney(st){
 if(!st||!st.fromStation||!st.fromStation.name)return null;
 const f=st.fromStation,t=st.toStation||{},tr=st.train||{};
 const regio=/^(RE|RB|S|IRE|MEX|U|STR|BUS|FEX|RS)$/i.test(tr.type||'');
 const dp=tsD(f.scheduledTime),dr=tsD(f.realTime),ap=tsD(t.scheduledTime),ar=tsD(t.realTime);
 return{key:[tr.type,tr.no,f.scheduledTime].join('|'),train:[tr.type,regio&&tr.line?tr.line:(tr.no||tr.line)].filter(Boolean).join(' '),
  from:f.name,to:t.name||'',dp:dp&&+dp,dr:dr&&+dr,ap:ap&&+ap,ar:ar&&+ar,inTrain:!!st.checkedIn,seen:Date.now()};
}
function tlxRemember(j){
 if(!j)return;const i=tlxLog.findIndex(x=>x.key===j.key);
 if(i>=0)tlxLog[i]={...tlxLog[i],...j};else tlxLog.unshift(j);
 tlxLog=tlxLog.slice(0,200);ls.set('zt.tlxLog',tlxLog);
}
async function tlxFetch(manual){
 if(!tlxTok||tlxBusy)return;if(!navigator.onLine){if(manual)toast('Du bist offline.');return}
 tlxBusy=true;
 try{
  const r=await fetch(TLX_API+encodeURIComponent(tlxTok),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok||!j||j.error){const m=j&&j.error?String(j.error):'';tlxErr=/token|user/i.test(m)?'Travelynx kennt diesen Token nicht. Erzeuge dort einen neuen Status-Token und trag ihn hier ein.':m?'Travelynx meldet: '+m:'Travelynx antwortet nicht ('+r.status+').';tlxSt=null}
  else{tlxErr='';tlxSt=j;tlxAt=Date.now();if(j.checkedIn){tlxFail='';if(tlxProg&&tlxProg.state==='fail')tlxProg=null}tlxRemember(tlxJourney(j));try{tlxAutoDelay()}catch(e){console.error(e)}}
 }catch(e){tlxErr='Travelynx ist gerade nicht erreichbar.'}
 tlxBusy=false;
 if(manual)toast(tlxErr||'Travelynx aktualisiert.');
 renderTlxBox();renderTickets();renderTlxView();
}
// Vorschläge: abgeschlossene Fahrt, deren Ziel zu einem Ticket an diesem Tag passt
function tlxMatches(){
 const out=[];
 for(const j of tlxLog){
  if(j.inTrain||!j.to||!(j.ar||j.ap)||tlxDone.includes(j.key))continue;
  const day=ymdOf(new Date(j.dp||j.ap));
  const t=tickets.find(t=>t.date===day&&sameSt(t.to,j.to)); // Ziel + Tag reichen (bei Umstiegen ist der Start der letzten Fahrt ein anderer Bahnhof)
  if(!t)continue;const st=stateOf(t);
  if(st==='unused'||(st==='scanned'&&t.actArr))continue;
  const act=hmOf(new Date(j.ar||j.ap)),plan=t.arr||(j.ap?hmOf(new Date(j.ap)):'');
  const tl=j.ar&&j.ap?Math.max(0,mins(j.ar-j.ap)):0; // Verspätung laut Travelynx
  let d=plan?spanMin(plan,act):tl;if(d==null||d>720)d=tl;
  out.push({j,t,act,plan,d});
 }
 return out;
}
function tlxHtml(){
 if(!tlxTok)return'';
 const m=tlxMatches();if(!m.length)return'';
 return`<section class="tlxs"><h3><span class="tlxlogo">T</span>Travelynx: ${m.length===1?'Fahrt':'Fahrten'} gefunden</h3>${m.map(({j,t,act,plan,d})=>`<div class="tlxq" data-k="${esc(j.key)}" data-id="${esc(t.id)}">
  <b>${esc(t.from)} → ${esc(t.to)}</b><small>${esc(fmtD(t.date))}${j.train?' · '+esc(j.train):''} · angekommen ${esc(act)} Uhr${plan?d?` · <span class="late">+${d} Min.</span>`:' · pünktlich':''}</small>
  <span class="tlxhint">${stateOf(t)==='scanned'?'Ankunft und Verspätung übernehmen?':'Als „Gefahren“ markieren und Ankunft übernehmen?'}</span>
  <div class="row"><button type="button" class="btn pri" data-tok>Übernehmen</button><button type="button" class="btn" data-tno>Ignorieren</button></div></div>`).join('')}</section>`;
}

// ---- Bereich „Travelynx“ ----
const mins=ms=>Math.round(ms/6e4);
const delTxt=d=>d>0?'+'+d:d<0?String(d):'pünktlich';
function tlxTicketFor(j){
 if(!j||!j.dp)return null;const day=ymdOf(new Date(j.dp));
 return tickets.find(t=>t.date===day&&(sameSt(t.from,j.from)||sameSt(t.to,j.to)||viaList(t).some(v=>sameSt(v.st,j.from)||sameSt(v.st,j.to))))||null;
}
function tlxLiveHtml(){
 if(!tlxSt||!tlxSt.checkedIn){
  return`<div class="tlxidle"><span class="tlxlogo">T</span><div><b>Gerade nicht eingecheckt</b><small>Steig ein und checke bei Travelynx in deinen Zug ein – hier siehst du dann alles live.</small></div></div>
   ${tlxTrav?cinHtml():`<a class="btn pri tlxgo" href="https://travelynx.de/" target="_blank" rel="noopener">Bei Travelynx einchecken ↗</a>`}`}
 const j=tlxJourney(tlxSt),now=Date.now(),t=tlxTicketFor(j);
 const dDep=j.dr&&j.dp?mins(j.dr-j.dp):0,dArr=j.ar&&j.ap?mins(j.ar-j.ap):0,arrAt=j.ar||j.ap;
 const cd=!j.to?'Ziel noch nicht gewählt':!arrAt?'Unterwegs':arrAt>now?'Ankunft in '+(mins(arrAt-now)<60?mins(arrAt-now)+' Min.':Math.floor(mins(arrAt-now)/60)+' Std. '+(mins(arrAt-now)%60)+' Min.'):'Angekommen';
 const tm=(real,plan,d)=>`<b>${esc(hmOf(new Date(real||plan)))}</b>${d?` <span class="${d>0?'late':'ok'}">${d>0?'+'+d:d}</span>`:''}`;
 const stops=(tlxSt.intermediateStops||[]).map(x=>({name:x.name,p:tsD(x.scheduledArrival||x.scheduledDeparture),r:tsD(x.realArrival||x.realDeparture)})).filter(x=>x.name&&(x.r||x.p)&&+(x.r||x.p)>now-60000);
 const li=(name,p,r,end)=>{const d=p&&r?mins(r-p):0;return`<li${end?' class="end"':''}><span class="tm">${esc(hmOf(r||p))}</span><span>${esc(name)}</span><span class="dl${d>0?' l':''}">${d?delTxt(d):''}</span></li>`};
 return`<div class="next tlxcard"><span class="lab">Eingecheckt${j.train?' · '+esc(j.train):''}</span><div class="cd">${esc(cd)}</div>
  <div class="rt"><h2>${esc(j.from)}</h2><div class="arrow"></div><h2 class="r">${esc(j.to||'?')}</h2></div>
  <div class="info"><span>ab ${tm(j.dr,j.dp,dDep)}</span>${j.to?`<span>an ${tm(j.ar,j.ap,dArr)}</span>`:''}${t&&t.seat?`<span>Platz <b>${esc(t.seat)}</b></span>`:''}</div>
  ${t?(t.files&&t.files.length?`<button type="button" class="show" data-tshow="${esc(t.id)}">${CLIP}Ticket zeigen</button>`:`<button type="button" class="show" data-topen="${esc(t.id)}">Ticket öffnen</button>`):''}</div>
  ${(()=>{const nx=nextLegNow();if(!nx||!tlxTrav)return'';const ch=nx.prev.arrTs&&nx.l.depTs?Math.round((nx.l.depTs-nx.prev.arrTs)/6e4):null;
   return`<section class="dbox nxleg"><h3>Nächster Zug · Teilstrecke ${nx.i+1} von ${nx.n}</h3><p><b>${esc(nx.l.train)}</b> ab ${esc(dSt(nx.l.from))} ${esc(nx.l.dep||'')} → ${esc(dSt(nx.l.to))} ${esc(nx.l.arr||'')}${ch!=null?`<br><small>Umstieg: ${ch} Min.</small>`:''}</p>
    <button type="button" class="btn pri full" data-cin="${esc(nx.t.id)}|${nx.i}">Umsteigen &amp; einchecken</button><p class="hint2" style="margin:8px 0 0">Checkt dich in ${esc(dSt(nx.prev.to))} aus ${esc(nx.prev.train)} aus und in ${esc(nx.l.train)} ein. Tippe erst, wenn du wirklich umsteigst.</p></section>`})()}
  ${stops.length||j.to?`<section class="dbox"><h3>Nächste Halte</h3><ul class="stops">${stops.slice(0,6).map(x=>li(x.name,x.p,x.r)).join('')}${stops.length>6?`<li><span></span><span class="mut">… ${stops.length-6} weitere</span><span></span></li>`:''}${j.to?li(j.to,j.ap&&new Date(j.ap),j.ar&&new Date(j.ar),true):''}</ul></section>`:''}${tlxActHtml(j)}`;
}
function tlxHistHtml(){
 const done=tlxLog.filter(j=>!j.inTrain&&j.to&&(j.ar||j.ap));
 if(!done.length)return`<h3 class="tlxh">Deine Fahrten</h3><p class="hint2">Noch keine. Die App merkt sich ab jetzt jede Travelynx-Fahrt, die sie mitbekommt – öffne sie am besten kurz nach der Ankunft.</p>`;
 const ds=done.map(j=>j.ar&&j.ap?mins(j.ar-j.ap):0),avg=Math.round(ds.reduce((a,b)=>a+Math.max(0,b),0)/ds.length);
 const punct=Math.round(ds.filter(d=>d<6).length/ds.length*100),max=Math.max(...ds);
 const ride=done.reduce((a,j)=>a+Math.max(0,(j.ar||j.ap)-(j.dr||j.dp||j.ap)),0),rh=Math.floor(ride/36e5),rm=Math.round(ride%36e5/6e4);
 return`<h3 class="tlxh">Deine Fahrten (${done.length})</h3>
  <div class="tlxstat"><div><b>${punct} %</b><span>pünktlich (unter 6 Min.)</span></div><div><b>${avg} Min.</b><span>Ø Verspätung</span></div><div><b>${max>0?'+'+max:'0'} Min.</b><span>längste Verspätung</span></div><div><b>${rh?rh+' Std. '+rm:rm} Min.</b><span>im Zug</span></div></div>
  <div class="jl">${done.slice(0,30).map((j,i)=>{const d=ds[i],t=tlxTicketFor(j);const st=tlxDone.includes(j.key)?(t&&stateOf(t)==='scanned'?'übernommen':'ignoriert'):t?'Vorschlag offen':'kein passendes Ticket';
   return`<div class="jrow"><b>${esc(j.from)} → ${esc(j.to)}</b><small>${esc(fmtD(ymdOf(new Date(j.dp||j.ap))))}${j.train?' · '+esc(j.train):''} · an ${esc(hmOf(new Date(j.ar||j.ap)))}</small><small class="jt">${esc(st)}</small><span class="jd ${d>=6?'l':'ok'}">${esc(d>0?'+'+d+' Min.':'pünktlich')}</span></div>`}).join('')}</div>`;
}
function renderTlxView(){
 const on=!!tlxTok,keep={},ids=['cinTrain','cinFrom','cinTo','tlxNewTo'],mo=!!$('#tlxLive .cinm[open]');
 ids.forEach(k=>{const el=$('#'+k);if(el)keep[k]=el.value});
 $('#tlxLive').innerHTML=on?tlxLiveHtml():'';
 ids.forEach(k=>{const el=$('#'+k);if(el&&keep[k])el.value=keep[k]});
 if(mo&&$('#tlxLive .cinm'))$('#tlxLive .cinm').open=true;
 $('#tlxs').innerHTML=on?tlxHtml():'';
 $('#tlxImpList').innerHTML=on?tlxImpHtml():'';
 $('#tlxHist').innerHTML=on?tlxHistHtml():'';
 if(on)fitRoute($('#tlxLive .tlxcard'));
}
$('#tlxLive').addEventListener('click',e=>{
 const b=e.target.closest('[data-tshow],[data-topen]');if(!b)return;
 const t=tickets.find(x=>x.id===(b.dataset.tshow||b.dataset.topen));if(!t)return;
 if(b.dataset.tshow)openViewer(t.files,0,null,t);else showTicket(t);
});

// ---- Einchecken aus der App (über den Supabase-Vermittler „travelynx“) ----
let tlxTrav=ls.get('zt.tlxTravel','');
const canTravel=()=>!!(tlxTrav&&sb&&user&&!user.offline);
const parseTrain=x=>{const m=String(x||'').trim().match(/^([A-Za-zÄÖÜäöü]{1,6})\s*(\d{1,6})$/);return m?{type:m[1].toUpperCase(),no:m[2]}:null};
function tlxErrDe(e){
 e=String(e||'');
 if(/Train not found/i.test(e))return'Travelynx findet diesen Zug über die Schnittstelle nicht. Das passiert vor allem bei Regionalzügen, weil Travelynx dafür eine veraltete Datenquelle der Bahn nutzt. Prüfe auch die Zugnummer (z. B. „RE 10213“ statt „RE 2“) und ob die Abfahrt höchstens 40 Min. entfernt ist.';
 if(/Unknown fromStation/i.test(e))return'Travelynx kennt den Startbahnhof nicht. Prüfe die Schreibweise.';
 if(/Unknown toStation/i.test(e))return'Travelynx kennt den Zielbahnhof nicht. Prüfe die Schreibweise.';
 if(/Invalid token|Malformed token|Travel-Token/i.test(e))return'Der Travel-Token ist ungültig. Erzeuge bei Travelynx einen neuen und trag ihn hier ein.';
 if(/^Checkin\/Checkout error/i.test(e))return'Eingecheckt – aber das Ziel konnte nicht gesetzt werden: '+e.replace(/^Checkin\/Checkout error:\s*/i,'');
 if(/not checked in|nicht eingecheckt/i.test(e))return'Du bist bei Travelynx gerade nicht eingecheckt.';
 return e||'Unbekannter Fehler.';
}
function applyTlxStatus(st){if(!st)return;if(st.checkedIn){tlxFail='';if(tlxProg&&tlxProg.state==='fail')tlxProg=null}tlxSt=st;tlxAt=Date.now();tlxErr='';tlxRemember(tlxJourney(st));renderTlxBox();renderTickets();renderTlxView()}
let tlxActing=false,tlxFail='',tlxProg=null,tlxProgTimer=0;
const TLX_TIMEOUT=30000;
// Fortschritt beim Einchecken: zeigt Schritt für Schritt, was gerade passiert
function tlxProgHtml(){
 const g=tlxProg;if(!g)return'';
 const ico={ok:'✓',fail:'✕',run:'',wait:'·'};
 const sec=Math.max(0,Math.round(((g.end||Date.now())-g.start)/1000));
 const li=x=>`<li class="pg-${x.s}"><span class="pi">${x.s==='run'?'<i class="spin"></i>':ico[x.s]}</span><span><b>${esc(x.t)}</b>${x.d?`<small>${esc(x.d)}</small>`:''}</span></li>`;
 const head=g.state==='run'?`Einchecken läuft … <span id="tlxProgT">${sec} s</span>`:g.state==='ok'?'Eingecheckt ✓':'Einchecken hat nicht geklappt';
 return`<div class="tlxprog pg-${g.state}" role="status" aria-live="polite"><b class="ph">${head}</b>
  <p class="psent">Gesendet: ${esc(g.sent)}</p><ul>${g.steps.map(li).join('')}</ul>
  ${g.state==='run'&&sec>=10?`<p class="hint2">Das dauert länger als üblich. Nach ${TLX_TIMEOUT/1000} Sekunden breche ich ab.</p>`:''}
  ${g.state==='fail'?`<a class="btn pri" href="https://travelynx.de/" target="_blank" rel="noopener">Stattdessen bei Travelynx einchecken ↗</a><p class="hint2">Danach erscheint deine Fahrt hier automatisch, sobald du zurück in die App wechselst.</p><button type="button" class="linkbtn" data-cfx>Hinweis ausblenden</button>`:''}</div>`;
}
function tlxProgTick(){
 clearInterval(tlxProgTimer);
 tlxProgTimer=setInterval(()=>{
  if(!tlxProg||tlxProg.state!=='run'){clearInterval(tlxProgTimer);return}
  const sec=Math.round((Date.now()-tlxProg.start)/1000),el=$('#tlxProgT');
  if(el)el.textContent=sec+' s';
  if(sec===10)renderTlxView(); // Hinweis „dauert länger“ einblenden
 },1000);
}
// Bahnhofsname in die Schreibweise übersetzen, die Travelynx kennt (z. B. „Frankfurt (Main) Hbf“ → „Frankfurt(Main)Hbf“)
let tlxStIdx=null;
const tlxFold=x=>String(x||'').toLowerCase().replace(/hauptbahnhof/g,'hbf').replace(/[^a-z0-9äöüß]/g,'');
const tlxFoldNP=x=>tlxFold(String(x||'').replace(/\([^)]*\)/g,''));
async function tlxStation(name){
 const n=String(name||'').trim();if(!n)return n;
 await loadStations();
 const D=window.ZT_IRIS||{};if(D[n])return D[n];
 if(!tlxStIdx){const a=new Map(),b=new Map();
  for(const {n:l} of stAll||[]){const ir=D[l]||l;
   for(const k of [l,ir]){if(!a.has(tlxFold(k)))a.set(tlxFold(k),ir);const kn=tlxFoldNP(k);if(!b.has(kn))b.set(kn,ir);else if(b.get(kn)!==ir)b.set(kn,null)}}
  tlxStIdx={a,b}}
 return tlxStIdx.a.get(tlxFold(n))||tlxStIdx.b.get(tlxFoldNP(n))||n;
}
async function tlxTravel(body,okMsg){
 if(tlxActing)return null;
 body={...body};
 if(body.fromStation)body.fromStation=await tlxStation(body.fromStation);
 if(body.toStation)body.toStation=await tlxStation(body.toStation);
 if(!tlxTrav){toast('Speichere zuerst unten deinen Travel-Token.');return null}
 if(!sb){toast('Dafür muss die App mit Supabase verbunden sein.');return null}
 if(!user||user.offline||!navigator.onLine){toast('Dafür musst du online und angemeldet sein.');return null}
 const cin=body.action==='checkin';
 if(cin){
  const tr=body.train||{};
  tlxFail='';
  tlxProg={state:'run',start:Date.now(),end:0,
   sent:[tr.type+' '+tr.no,'ab '+body.fromStation,body.toStation?'bis '+body.toStation:''].filter(Boolean).join(' · '),
   steps:[{t:'Online und angemeldet',s:'ok'},{t:'Anfrage läuft: Supabase-Vermittler → Travelynx',s:'run',d:'Travelynx sucht jetzt '+tr.type+' '+tr.no+' in den Abfahrten von '+body.fromStation+'.'}]};
  renderTlxView();tlxProgTick();
  const pg=$('#tlxLive .tlxprog');if(pg)pg.scrollIntoView({block:'nearest',behavior:'smooth'});
 }
 tlxActing=true;document.body.classList.add('tlxbusy');
 const ac=new AbortController();let timedOut=false;
 const to=setTimeout(()=>{timedOut=true;ac.abort()},TLX_TIMEOUT);
 let stage='relay'; // wo es hakt: relay = Supabase/Vermittler, tlx = Travelynx selbst
 try{
  const {data,error}=await sb.functions.invoke('travelynx',{body:{...body,token:tlxTrav},signal:ac.signal});
  if(timedOut)throw new Error('Keine Antwort nach '+TLX_TIMEOUT/1000+' Sekunden. Supabase oder Travelynx reagiert gerade nicht.');
  if(error){let msg='';try{msg=(await error.context.json()).error}catch(e){}
   if(msg&&/travelynx/i.test(msg))stage='tlx';
   if(!msg)msg=/FunctionsFetchError|FunctionsRelayError/.test(error.name)||/404|not found|Failed to send/i.test(error.message||'')?'Der Vermittler „travelynx“ bei Supabase antwortet nicht. Ist er eingerichtet?':error.message;
   throw new Error(msg)}
  stage='tlx';
  if(!data||!data.success){if(data&&data.status)applyTlxStatus(data.status);throw new Error(tlxErrDe(data&&data.error))}
  tlxFail='';
  if(cin){tlxProg.state='ok';tlxProg.end=Date.now();tlxProg.steps=[tlxProg.steps[0],{t:'Supabase-Vermittler erreicht',s:'ok'},{t:'Travelynx hat den Zug gefunden',s:'ok'},{t:'Check-in bestätigt',s:'ok'}];
   setTimeout(()=>{if(tlxProg&&tlxProg.state==='ok'){tlxProg=null;renderTlxView()}},6000)}
  applyTlxStatus(data.status);toast(okMsg);return data;
 }catch(e){
  const m=timedOut?'Keine Antwort nach '+TLX_TIMEOUT/1000+' Sekunden. Supabase oder Travelynx reagiert gerade nicht.':(e.message||String(e));
  if(cin){
   tlxFail=m;tlxProg.state='fail';tlxProg.end=Date.now();
   const sec=Math.round((tlxProg.end-tlxProg.start)/1000)+' s';
   tlxProg.steps=[tlxProg.steps[0],
    timedOut?{t:'Keine Antwort',s:'fail',d:m}:
    stage==='relay'?{t:'Supabase-Vermittler nicht erreicht',s:'fail',d:m}:{t:'Supabase-Vermittler erreicht',s:'ok'},
    ...(!timedOut&&stage==='tlx'?[{t:'Travelynx hat abgelehnt (nach '+sec+')',s:'fail',d:m}]:[]),
    {t:'Check-in bestätigt',s:'wait'}];
   renderTlxView();setTimeout(()=>tlxFetch(),1500)
  }else toast(m);
  return null}
 finally{clearTimeout(to);tlxActing=false;document.body.classList.remove('tlxbusy')}
}
// Vorschläge zum Einchecken: Teilstrecken der heutigen Tickets
function cinHtml(){
 if(!tlxTrav)return'';
 const td=today(),list=tickets.filter(t=>t.date===td&&stateOf(t)==='open').sort(asc);
 const rows=list.flatMap(t=>legs(t).map((l,i)=>({t,l,i})));
 const fail=tlxProg&&tlxProg.state!=='ok'?tlxProgHtml():tlxFail?`<div class="cinfail"><b>Einchecken hat nicht geklappt</b><p>${esc(tlxFail)}</p><a class="btn pri" href="https://travelynx.de/" target="_blank" rel="noopener">Stattdessen bei Travelynx einchecken ↗</a><button type="button" class="linkbtn" data-cfx>Hinweis ausblenden</button></div>`:'';
 return`<section class="cin"><h3>Einchecken</h3>${fail}${rows.length?'':'<p class="hint2">Heute steht kein Ticket an. Du kannst unten trotzdem jeden Zug eintragen.</p>'}
  ${rows.map(({t,l,i})=>{const tr=parseTrain(l.train),L=impLegs(t),dn=L[i]&&tlxLog.some(j=>tlxSameLeg(j,t,L[i])),n=legs(t).length;return`<button type="button" class="cinb${dn?' cindone':''}" data-cin="${esc(t.id)}|${i}" ${tr&&!dn?'':'disabled'}><span class="ft"><b>${esc(l.train||'Zug ohne Nummer')} · ${esc(dSt(l.from))} → ${esc(dSt(l.to))}</b><small>${n>1?(i+1)+'. von '+n+' Teilstrecken · ':''}${tr?(l.dep?'ab '+esc(l.dep)+' Uhr':'Abfahrtszeit fehlt'):'Trag im Ticket die Zugnummer ein, z. B. „ICE 845“.'}</small></span><span class="go">${dn?'✓ erledigt':tr?'Einchecken':''}</span></button>`}).join('')}
  <details class="cinm"><summary>Anderen Zug einchecken</summary><div class="fg">
   <label class="full">Zug (Typ + Nummer)<input id="cinTrain" placeholder="z. B. ICE 845 oder RE 10213" autocomplete="off"></label>
   <label>Ab<input id="cinFrom" data-st autocomplete="off"></label><label>Bis (optional)<input id="cinTo" data-st autocomplete="off"></label>
   <button type="button" class="btn pri full" id="cinGo">Einchecken</button></div></details></section>`;
}
function tlxActHtml(j){
 if(!tlxTrav)return'';
 const arrived=j.to&&(j.ar||j.ap)&&Date.now()>(j.ar||j.ap);
 return`<section class="dbox"><h3>Fahrt ändern</h3>
  <div class="tlxto"><input id="tlxNewTo" data-st placeholder="Anderes Ziel, z. B. Duisburg Hbf" autocomplete="off"><button type="button" class="btn" data-tto>Ziel setzen</button></div>
  <div class="tlxact">${arrived?`<button type="button" class="btn pri" data-tout>Jetzt auschecken</button>`:''}<button type="button" class="btn danger${arrived?'':' full'}" data-tundo>Check-in rückgängig</button></div>
  <p class="hint2" style="margin:8px 0 0">Travelynx checkt dich nach der Ankunft auch von selbst aus.</p></section>`;
}
let undoArmed=0;
$('#tlxLive').addEventListener('click',async e=>{
 if(e.target.closest('[data-cfx]')){tlxFail='';tlxProg=null;renderTlxView();return}
 const c=e.target.closest('[data-cin]');
 if(c){const[id,i]=c.dataset.cin.split('|'),t=tickets.find(x=>x.id===id);if(!t)return;await cinLeg(t,+i);return}
 if(e.target.closest('#cinGo')){const tr=parseTrain($('#cinTrain').value),from=$('#cinFrom').value.trim(),to=$('#cinTo').value.trim();
  if(!tr){toast('Zug bitte als Typ und Nummer eingeben, z. B. „ICE 845“.');return}if(!from){toast('Bitte den Startbahnhof eintragen.');return}
  await tlxTravel({action:'checkin',train:tr,fromStation:from,...(to?{toStation:to}:{})},'Eingecheckt in '+tr.type+' '+tr.no+'.');return}
 if(e.target.closest('[data-tto]')){const to=$('#tlxNewTo').value.trim();if(!to){toast('Bitte ein Ziel eintragen.');return}
  await tlxTravel({action:'checkout',toStation:to},'Ziel geändert: '+to+'.');return}
 if(e.target.closest('[data-tout]')){const j=tlxJourney(tlxSt);if(!j||!j.to)return;await tlxTravel({action:'checkout',toStation:j.to,force:true},'Ausgecheckt.');return}
 const u=e.target.closest('[data-tundo]');
 if(u){if(!await confirmDlg('Check-in rückgängig machen?','Die Fahrt wird bei Travelynx gelöscht, als hättest du nie eingecheckt.','Ja, rückgängig'))return;
  await tlxTravel({action:'undo'},'Check-in rückgängig gemacht.');return}
});
function renderTlxTrav(){
 const on=!!tlxTrav;$('#tlxTravOff').hidden=on;$('#tlxTravOn').hidden=!on;$('#tlxTravDel').hidden=!on;
 if(on)$('#tlxTravInfo').textContent=!sb?'Travel-Token gespeichert – zum Einchecken muss die App aber mit Supabase verbunden sein.':'Travel-Token gespeichert. Oben im Bereich kannst du jetzt direkt einchecken.';
}
$('#tlxTravSave').addEventListener('click',()=>{
 const v=$('#tlxTravTok').value.trim();
 if(!tlxOk(v)){toast('Das sieht nicht wie ein Travel-Token aus (Zahl-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).');return}
 if(v===tlxTok){toast('Das ist dein Status-Token. Hier gehört der Travel-Token hin.');return}
 tlxTrav=v;ls.set('zt.tlxTravel',v);$('#tlxTravTok').value='';renderTlxTrav();renderTlxView();toast('Travel-Token gespeichert.');
});
let travDelArmed=0;
$('#tlxTravDel').addEventListener('click',async()=>{if(!await confirmDlg('Travel-Token entfernen?','Danach kannst du nicht mehr aus der App einchecken, bis du ihn neu einträgst.','Ja, entfernen'))return;
tlxTrav='';ls.del('zt.tlxTravel');renderTlxTrav();renderTlxView();toast('Travel-Token entfernt.')});
renderTlxTrav();
$('#tlxHint').addEventListener('click',e=>{if(e.target.closest('[data-go-tlx]'))go('travelynx')});
setInterval(()=>{if(!document.hidden&&$('#v-travelynx').classList.contains('on')&&!$('#tlxLive').contains(document.activeElement)&&!$('#tlxLive details[open]'))renderTlxView()},30000);
$('#tlxs').addEventListener('click',e=>{
 const q=e.target.closest('.tlxq');if(!q||!store)return;
 const done=()=>{tlxDone.push(q.dataset.k);tlxDone=tlxDone.slice(-200);ls.set('zt.tlxDone',tlxDone)};
 if(e.target.closest('[data-tno]')){done();renderTickets();renderTlxView();return}
 if(!e.target.closest('[data-tok]'))return;
 const m=tlxMatches().find(x=>x.j.key===q.dataset.k);if(!m)return;
 store.save(withState({...m.t,actArr:m.act,arr:m.t.arr||m.plan,delay:m.d?String(m.d):''},'scanned'));
 done();renderTlxView();toast(m.d?'Übernommen: '+m.d+' Min. Verspätung.':'Übernommen: pünktlich angekommen.');
});

/* ---------- Gefahrene Fahrten automatisch bei Travelynx eintragen ----------
 Nutzt die Import-Schnittstelle von Travelynx (Import-Token, über den Supabase-Vermittler).
 Anders als das Einchecken braucht sie kein Zeitfenster und keine Abfahrtstafel – klappt also auch
 für Regionalzüge und im Nachhinein. Eingetragen werden Tickets mit Status „Gefahren“, frühestens
 30 Minuten nach der Ankunft. Fahrten, bei denen du selbst eingecheckt hast, werden erkannt und
 nicht doppelt eingetragen. Der Stand liegt im Ticket (tlxImp), damit zwei Geräte nicht doppelt eintragen. */
let tlxImpTok=ls.get('zt.tlxImp',''),tlxImpSince=ls.get('zt.tlxImpSince',''),tlxImpBusy=false,tlxImpWarn='',tlxImpWait=0;
const IMP_WAIT=30*6e4;
function impLegs(t){ // Teilstrecken mit fortlaufenden Zeitstempeln (auch über Mitternacht)
 const base=pd(t.date);if(!base)return[];
 let off=0,last=-1;
 const at=hm=>{const m=/^(\d{1,2}):(\d{2})$/.exec(hm||'');if(!m)return null;let v=(+m[1]*60+ +m[2])*6e4;if(v+off<last)off+=864e5;v+=off;last=v;return base.getTime()+v};
 const L=legs(t).map(l=>({...l,depTs:at(l.dep),arrTs:at(l.arr)}));
 const z=L[L.length-1];
 if(z&&z.arrTs){ // echte Ankunft am Ziel
  if(/^\d{1,2}:\d{2}$/.test(t.actArr||'')){const[h,m]=t.actArr.split(':');let r=base.getTime()+(+h*60+ +m)*6e4;while(r<z.arrTs-6*36e5)r+=864e5;z.realArr=r}
  else if(+t.delay>0)z.realArr=z.arrTs+t.delay*6e4;
 }
 return L;
}
const trKey=x=>String(x||'').toUpperCase().replace(/\s+/g,'');
function tlxSameLeg(j,t,l){
 if(!j||!j.dp||ymdOf(new Date(j.dp))!==t.date)return false;
 if(sameSt(j.from,l.from)&&sameSt(j.to,l.to))return true;
 const tr=parseTrain(l.train);return!!tr&&trKey(j.train)===trKey(tr.type+tr.no)&&(sameSt(j.from,l.from)||sameSt(j.to,l.to));
}
function impNeeded(t){
 if(t.deleted||stateOf(t)!=='scanned'||!tlxImpSince)return false;
 if(t.date<tlxImpSince&&!t.tlxImp)return false; // ältere Fahrten nur, wenn du sie ausgewählt hast
 if(editing&&editing.id===t.id)return false;
 const s=t.tlxImp;
 if(s&&(s.done||s.skip))return false;
 if(s&&s.err&&s.u===(t.updated||0))return false; // wartet auf „Nochmal versuchen“ oder eine Änderung am Ticket
 const L=impLegs(t),z=L[L.length-1],end=z&&(z.realArr||z.arrTs);
 if(end)return Date.now()>end+IMP_WAIT;
 return t.date<today();
}
const impFailed=()=>tlxImpTok?tickets.filter(t=>t.tlxImp&&t.tlxImp.err&&!t.tlxImp.done&&!t.tlxImp.skip):[];
const impOld=()=>tlxImpTok?tickets.filter(t=>!t.deleted&&stateOf(t)==='scanned'&&t.date<tlxImpSince&&!t.tlxImp).sort((a,b)=>-asc(a,b)):[];
function tlxImpLabel(t){
 const s=t.tlxImp;if(!s)return'';
 if(s.done)return Object.values(s.legs||{}).every(v=>v==='checkin')?'eingecheckt ✓':'eingetragen ✓';
 if(s.skip)return'nicht eintragen';
 if(s.err)return'<span class="late">nicht eingetragen</span>';
 if(s.want)return'wird eingetragen …';
 return'';
}
async function tlxCall(body,token){
 const ac=new AbortController(),to=setTimeout(()=>ac.abort(),TLX_TIMEOUT);
 try{
  const{data,error}=await sb.functions.invoke('travelynx',{body:{...body,token},signal:ac.signal});
  if(error){let msg='';try{msg=(await error.context.json()).error}catch(e){}
   const x=new Error(msg||'Der Vermittler „travelynx“ bei Supabase antwortet nicht.');x.setup=/Unbekannte Aktion/.test(msg);throw x}
  return data||{success:false,error:'Leere Antwort von Travelynx.'};
 }finally{clearTimeout(to)}
}
const sec=ms=>Math.round(ms/1000);
async function tlxImpRun(force){
 if(tlxImpBusy||!tlxImpTok||!sb||!user||user.offline||!navigator.onLine||encLocked()||!store)return;
 if(!force&&Date.now()<tlxImpWait)return;
 const list=tickets.filter(impNeeded).slice(0,10);if(!list.length)return;
 tlxImpBusy=true;let ok=0;
 try{
  if(tlxTok)await tlxFetch(); // neuesten Travelynx-Stand holen: selbst eingecheckte Fahrten erkennen
  for(const t0 of list){
   const t=tickets.find(x=>x.id===t0.id);if(!t||!impNeeded(t))continue;
   const L=impLegs(t),done={...((t.tlxImp||{}).legs||{})};let err='';
   for(let i=0;i<L.length;i++){
    if(done[i])continue;
    const l=L[i],what=L.length>1?'Teilstrecke '+(i+1)+' ('+l.from+' → '+l.to+'): ':'';
    if(tlxLog.some(j=>tlxSameLeg(j,t,l))){done[i]='checkin';continue}
    const tr=parseTrain(l.train);
    if(!tr){err=what+'Die Zugnummer fehlt. Trag sie im Ticket ein, z. B. „ICE 845“ oder „RE 10213“.';break}
    if(!l.depTs||!l.arrTs){err=what+'Abfahrts- oder Ankunftszeit fehlt. Trag sie im Ticket ein.';break}
    const r=await tlxCall({action:'import',train:tr,
     fromStation:{name:await tlxStation(l.from),scheduledTime:sec(l.depTs)},
     toStation:{name:await tlxStation(l.to),scheduledTime:sec(l.arrTs),...(l.realArr?{realTime:sec(l.realArr)}:{})}},tlxImpTok);
    if(!r.success){if(/Invalid token|Malformed token/i.test(r.error||'')){const x=new Error('Token');x.tok=true;throw x}err=what+tlxErrDe(r.error);break}
    done[i]=r.id||1;
   }
   const all=L.length&&L.every((_,i)=>done[i]);
   await store.save({...t,tlxImp:all?{done:Date.now(),legs:done}:{legs:done,err:err||'Unbekannter Fehler.',at:Date.now(),u:t.updated||0}});
   if(all&&Object.values(done).some(v=>v!=='checkin'))ok++;
  }
  tlxImpWarn='';
 }catch(e){ // Netz, Zeitüberschreitung oder Vermittler veraltet: später nochmal
  tlxImpWait=Date.now()+5*6e4;
  tlxImpWarn=e.tok?'Der Import-Token ist ungültig. Erzeuge bei Travelynx (Konto → API → „Import“) einen neuen und trag ihn unter Travelynx → Verbindung ein (vorher den alten unter „Tokens verwalten“ entfernen).':e.setup?'Der Vermittler „travelynx“ in Supabase ist noch die alte Fassung und kennt das Eintragen nicht. Bitte den neuen Code aus supabase/functions/travelynx/index.ts einfügen und neu deployen.':'Gerade nicht erreichbar ('+(e.name==='AbortError'?'keine Antwort':e.message)+'). Ich versuche es in ein paar Minuten wieder.';
 }
 tlxImpBusy=false;
 if(ok)toast(ok===1?'1 Fahrt bei Travelynx eingetragen.':ok+' Fahrten bei Travelynx eingetragen.');
 renderTickets();renderTlxImp();if($('#v-travelynx').classList.contains('on'))renderTlxView();
}
function tlxImpHtml(){
 if(!tlxImpTok)return'';
 const f=impFailed();
 if(!f.length&&!tlxImpWarn)return'';
 return`<section class="tlxs tlximp"><h3><span class="tlxlogo">T</span>${f.length?(f.length===1?'1 Fahrt':f.length+' Fahrten')+' nicht eingetragen':'Automatisch eintragen'}</h3>
  ${tlxImpWarn?`<p class="cinfail">${esc(tlxImpWarn)}</p>`:''}
  ${f.map(t=>`<div class="tlxq" data-iid="${esc(t.id)}"><b>${esc(t.from)} → ${esc(t.to)}</b><small>${esc(fmtD(t.date))}${t.train?' · '+esc(t.train):''}</small>
   <span class="tlxhint impErr">${esc(t.tlxImp.err)}</span>
   <div class="row"><button type="button" class="btn pri" data-iretry>Nochmal versuchen</button><button type="button" class="btn" data-iedit>Ticket bearbeiten</button></div>
   <button type="button" class="linkbtn" data-iskip>Diese Fahrt nicht eintragen</button></div>`).join('')}</section>`;
}
$('#tlxImpList').addEventListener('click',async e=>{
 const q=e.target.closest('[data-iid]');if(!q)return;
 const t=tickets.find(x=>x.id===q.dataset.iid);if(!t)return;
 if(e.target.closest('[data-iedit]')){edit(t);return}
 if(e.target.closest('[data-iskip]')){await store.save({...t,tlxImp:{...t.tlxImp,err:'',skip:Date.now()}});toast('Diese Fahrt wird nicht bei Travelynx eingetragen.');renderTlxView();return}
 if(e.target.closest('[data-iretry]')){
  const b=e.target.closest('[data-iretry]');b.disabled=true;b.textContent='Wird eingetragen …';
  await store.save({...t,tlxImp:{legs:(t.tlxImp||{}).legs||{}}});
  await tlxImpRun(true);
  const n=tickets.find(x=>x.id===t.id);
  if(n&&n.tlxImp&&n.tlxImp.err)toast('Hat wieder nicht geklappt: '+n.tlxImp.err);
  renderTlxView();
 }
});
function renderTlxImp(){
 const on=!!tlxImpTok;$('#tlxImpOff').hidden=on;$('#tlxImpOn').hidden=!on;$('#tlxImpDel').hidden=!on;
 if(!on)return;
 const n=tickets.filter(t=>t.tlxImp&&t.tlxImp.done&&Object.values(t.tlxImp.legs||{}).some(v=>v!=='checkin')).length,old=impOld().length;
 $('#tlxImpInfo').innerHTML=`<b>Eingeschaltet</b> für Fahrten ab ${esc(fmtD(tlxImpSince))}. Jede Fahrt mit Status „Gefahren“ wird etwa 30 Minuten nach der Ankunft eingetragen.`+(n?` Bisher eingetragen: ${n}.`:'')+(sb?'':' <b>Dafür muss die App mit Supabase verbunden sein.</b>');
 const ob=$('#tlxImpOld');ob.hidden=!old;ob.textContent=`Ältere gefahrene Fahrten auswählen (${old})`;if(!old)$('#tlxImpPick').hidden=true;else if(!$('#tlxImpPick').hidden)renderImpPick();
}
$('#tlxImpSave').addEventListener('click',()=>{
 const v=$('#tlxImpTok').value.trim();
 if(!tlxOk(v)){toast('Das sieht nicht wie ein Import-Token aus (Zahl-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).');return}
 if(v===tlxTok||v===tlxTrav){toast('Das ist dein Status- oder Travel-Token. Hier gehört der Import-Token hin.');return}
 tlxImpTok=v;ls.set('zt.tlxImp',v);if(!tlxImpSince){tlxImpSince=today();ls.set('zt.tlxImpSince',tlxImpSince)}
 $('#tlxImpTok').value='';renderTlxImp();renderTickets();toast('Automatisches Eintragen ist eingeschaltet.');tlxImpRun(true);
});
// Ältere Fahrten: selbst auswählen, welche bei Travelynx eingetragen werden
let impSel=new Set();
function renderImpPick(){
 const old=impOld(),box=$('#tlxImpPick');for(const id of [...impSel])if(!old.some(t=>t.id===id))impSel.delete(id);
 box.innerHTML=`<p class="hint2">Diese Fahrten hast du als „Gefahren“ markiert, sie liegen aber vor dem ${esc(fmtD(tlxImpSince))}. Hake nur die an, die noch <b>nicht</b> bei Travelynx stehen – sonst sind sie dort doppelt.</p>
  <div class="ipall"><button type="button" class="btn" data-ipall="1">Alle</button><button type="button" class="btn" data-ipall="0">Keine</button></div>
  <div class="iplist">${old.map(t=>`<label class="pdfleg"><input type="checkbox" data-ip="${esc(t.id)}"${impSel.has(t.id)?' checked':''}><span><b>${esc(fmtD(t.date))}</b> · ${esc(t.from)} → ${esc(t.to)}${t.train?' · '+esc(t.train):''}${viaList(t).length?' <small>'+viaList(t).length+' Umstieg'+(viaList(t).length>1?'e':'')+'</small>':''}</span></label>`).join('')}</div>
  <button type="button" class="btn pri" data-ipgo${impSel.size?'':' disabled'}>${impSel.size?'Ausgewählte eintragen ('+impSel.size+')':'Fahrten auswählen'}</button>
  <button type="button" class="btn" data-iphide${old.length-impSel.size?'':' disabled'}>${impSel.size?'Nicht ausgewählte':'Alle'} nie eintragen</button>`;
}
$('#tlxImpOld').addEventListener('click',()=>{const b=$('#tlxImpPick');b.hidden=!b.hidden;if(!b.hidden)renderImpPick()});
$('#tlxImpPick').addEventListener('change',e=>{const c=e.target.closest('[data-ip]');if(!c)return;c.checked?impSel.add(c.dataset.ip):impSel.delete(c.dataset.ip);renderImpPick()});
$('#tlxImpPick').addEventListener('click',async e=>{
 const a=e.target.closest('[data-ipall]');
 if(a){impSel=new Set(a.dataset.ipall==='1'?impOld().map(t=>t.id):[]);renderImpPick();return}
 if(e.target.closest('[data-iphide]')){
  const rest=impOld().filter(t=>!impSel.has(t.id));if(!rest.length)return;
  if(!await confirmDlg(rest.length===1?'1 Fahrt nie eintragen?':rest.length+' Fahrten nie eintragen?','Sie werden hier nicht mehr angeboten. Im Ticket steht dann „nicht eintragen“.','Ja'))return;
  for(const t of rest)await store.save({...t,tlxImp:{skip:true}});
  renderTlxImp();toast(rest.length===1?'1 Fahrt ausgeblendet.':rest.length+' Fahrten ausgeblendet.');return}
 if(e.target.closest('[data-ipgo]')){
  const sel=impOld().filter(t=>impSel.has(t.id));if(!sel.length)return;
  if(!await confirmDlg(sel.length===1?'1 Fahrt eintragen?':sel.length+' Fahrten eintragen?','Sie werden bei Travelynx eingetragen. Fahrten, die dort schon stehen, wären danach doppelt.','Ja, eintragen'))return;
  for(const t of sel)await store.save({...t,tlxImp:{want:1}});
  impSel.clear();renderTlxImp();toast('Wird eingetragen …');
  for(let i=0;i<20&&tickets.some(impNeeded);i++){await tlxImpRun(true);if(tlxImpWarn)break}
  renderTlxView();
 }
});
$('#tlxImpDel').addEventListener('click',async()=>{
 if(!await confirmDlg('Import-Token entfernen?','Danach trägt die App gefahrene Fahrten nicht mehr automatisch bei Travelynx ein.','Ja, entfernen'))return;
 tlxImpTok='';tlxImpSince='';tlxImpWarn='';ls.del('zt.tlxImp');ls.del('zt.tlxImpSince');renderTlxImp();renderTickets();renderTlxView();toast('Import-Token entfernt.');
});
renderTlxImp();
setInterval(()=>{if(!document.hidden)tlxImpRun()},5*6e4);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(tlxImpRun,3000)});
// Live-Zeile für die Karte „Nächste Fahrt“
function tlxLive(nx){
 if(!tlxSt||!tlxSt.checkedIn||!nx||Date.now()-tlxAt>15*6e4)return'';
 const j=tlxJourney(tlxSt);if(!j)return'';
 if(ymdOf(new Date(j.dp))!==nx.date||!(sameSt(nx.from,j.from)||sameSt(nx.to,j.to)||viaList(nx).some(v=>sameSt(v.st,j.from)||sameSt(v.st,j.to))))return'';
 const late=j.ar&&j.ap?Math.round((j.ar-j.ap)/6e4):j.dr&&j.dp?Math.round((j.dr-j.dp)/6e4):0;
 return`<div class="tlxlive"><span class="tlxlogo">T</span>Eingecheckt${j.train?' in '+esc(j.train):''}${j.to&&(j.ar||j.ap)?' · Ankunft '+esc(hmOf(new Date(j.ar||j.ap)))+(late>0?` <b class="late">+${late}</b>`:''):''}</div>`;
}
// Einstellungen
function renderTlxBox(){
 const on=!!tlxTok;$('#tlxOff').hidden=on;$('#tlxOn').hidden=!on;$('#tlxErr').textContent=tlxErr&&on?tlxErr:'';
 $('#tlxBoxT').textContent=on?'Verbindung':'Travelynx verbinden';$('#tlxIntro').hidden=on;
 if(!on)return;
 const j=tlxSt&&tlxJourney(tlxSt);
 $('#tlxState').innerHTML=!tlxAt?'Verbunden. Noch nicht abgerufen.':
  (tlxSt&&tlxSt.checkedIn&&j?`<b>Eingecheckt</b>${j.train?' in '+esc(j.train):''}: ${esc(j.from)}${j.to?' → '+esc(j.to):''}`:j?`Zuletzt: ${esc(j.from)} → ${esc(j.to||'?')}${j.train?' ('+esc(j.train)+')':''}`:'Verbunden. Noch keine Fahrt.')+
  `<br><small>Abgerufen um ${esc(hmOf(new Date(tlxAt)))} Uhr</small>`;
}
$('#tlxSave').addEventListener('click',()=>{
 const v=$('#tlxTok').value.trim();
 if(!tlxOk(v)){$('#tlxErr').textContent='Das sieht nicht wie ein Status-Token aus. Er hat die Form „Zahl-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx“.';return}
 tlxTok=v;ls.set('zt.tlx',v);$('#tlxTok').value='';tlxErr='';renderTlxBox();tlxFetch(true);
});
$('#tlxNow').addEventListener('click',()=>tlxFetch(true));
let tlxDelArmed=0;
$('#tlxDel').addEventListener('click',async()=>{
 if(!await confirmDlg('Travelynx trennen?','Alle Travelynx-Tokens und die gemerkten Fahrten werden von diesem Gerät gelöscht. Deine Tickets bleiben unverändert.','Ja, trennen'))return;
 tlxForget();toast('Travelynx getrennt.');
});
function tlxForget(){tlxTok='';tlxSt=null;tlxErr='';tlxAt=0;tlxLog=[];tlxDone=[];tlxTrav='';tlxImpTok='';tlxImpSince='';tlxImpWarn='';['zt.tlx','zt.tlxLog','zt.tlxDone','zt.tlxTravel','zt.tlxImp','zt.tlxImpSince'].forEach(ls.del);renderTlxTrav();renderTlxImp();renderTlxBox();renderTickets();renderTlxView()}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(tlxFail||Date.now()-tlxAt>60000))tlxFetch()});
setInterval(()=>{if(!document.hidden)tlxFetch()},2*60000);
window.addEventListener('online',()=>tlxFetch());
renderTlxBox();tlxFetch();

/* ---------- Gutscheine ----------
 Liegen verschlüsselt wie Dokumente (Tabelle „documents“, kind:'voucher'): Abgleich, ZIP-Sicherung und Papierkorb gelten auch hier. */
const vVal=v=>{const r=num(v.rest);return r!==''&&!Number.isNaN(r)?r:(+v.value||0)};
const vDays=v=>v.until?Math.round((pd(v.until)-pd(today()))/864e5):null;
const vExpired=v=>{const d=vDays(v);return d!=null&&d<0};
const vActive=v=>!v.used&&!vExpired(v);
function vCard(v){
 const d=vDays(v),soon=vActive(v)&&d!=null&&d<=30;
 const st=v.used?`eingelöst am ${esc(fmtD(v.used))}${v.usedFor?' · '+esc(v.usedFor):''}`:vExpired(v)?`abgelaufen am ${esc(fmtD(v.until))}`:v.until?(soon?`<span class="gsoon">läuft ${d===0?'heute':d===1?'morgen':'in '+d+' Tagen'} ab</span> · bis ${esc(fmtD(v.until))}`:`gültig bis ${esc(fmtD(v.until))}`):'ohne Ablaufdatum';
 return`<div class="gcard${v.used||vExpired(v)?' gold':''}${soon?' gwarn':''}" data-g="${esc(v.id)}">
  <div class="gtop"><b class="gt">${esc(v.title||'Gutschein')}</b><span class="gv">${vVal(v)?esc(eur(vVal(v))):''}</span></div>
  ${num(v.rest)!==''&&+v.value&&num(v.rest)!==+v.value?`<small class="gsub">von ursprünglich ${esc(eur(v.value))}</small>`:''}
  ${v.code?`<div class="gcode"><span class="mono">${esc(v.code)}</span><button type="button" class="copy" data-gcopy="${esc(v.code)}">Kopieren</button></div>`:''}
  <small class="gst">${st}${v.from?' · '+esc(v.from):''}${v.file?' · 📎':''}</small></div>`;
}
function renderVouchers(){
 const el=$('#gList');if(!el)return;
 const act=vouchers.filter(vActive).sort((a,b)=>(a.until||'9999').localeCompare(b.until||'9999'));
 const arc=vouchers.filter(v=>!vActive(v)).sort((a,b)=>(b.used||b.until||'').localeCompare(a.used||a.until||''));
 const sum=act.reduce((x,v)=>x+vVal(v),0);
 el.innerHTML=(act.length?`<p class="gsum">${act.length} ${act.length===1?'Gutschein':'Gutscheine'} · zusammen <b>${esc(eur(sum))}</b></p>${act.map(vCard).join('')}`
  :`<div class="empty"><h3>Noch keine Gutscheine</h3><p>Tippe oben auf „+“, um deinen ersten Gutschein einzutragen – mit Code, Wert und Ablaufdatum.</p></div>`)
  +(arc.length?`<details class="box hidbox garc"><summary><h3>Archiv (${arc.length})</h3><i>›</i></summary><p class="hint2">Eingelöste und abgelaufene Gutscheine.</p>${arc.map(vCard).join('')}</details>`:'');
}
$('#gList').addEventListener('click',async e=>{
 const c=e.target.closest('[data-gcopy]');
 if(c){try{await navigator.clipboard.writeText(c.dataset.gcopy);toast('Gutscheincode kopiert.')}catch(err){toast('Kopieren wurde vom Browser blockiert.')}return}
 const g=e.target.closest('[data-g]');if(g)go('gutschein/'+encodeURIComponent(g.dataset.g));
});
$('#gAdd').addEventListener('click',()=>go('gutschein/neu'));

// Formular
let gEdit=null,gFile=null,gAdded=[],gSnapV='',gHash='';
const GF=['title','value','rest','code','pin','until','from','note','used','usedFor'];
function gSnap(){return JSON.stringify([GF.map(k=>$('#g-'+k).value),$('#g-isUsed').checked,gFile&&gFile.id])}
const gDirty=()=>curView==='gutschein'&&!!gSnapV&&gSnap()!==gSnapV;
const askLeaveG=()=>confirmDlg(gEdit?'Änderungen verwerfen?':'Gutschein verwerfen?',gEdit?'Du hast den Gutschein geändert, aber noch nicht gespeichert.':'Der neue Gutschein ist noch nicht gespeichert.','Ja, verwerfen');
function gDropUnsaved(){if(gAdded.length){removeFiles(gAdded);gAdded=[]}}
function openVoucher(id){
 gDropUnsaved();
 gEdit=id&&id!=='neu'?allD.find(d=>d.id===id&&d.kind==='voucher')||null:null;
 const v=gEdit||{};
 for(const k of GF){let x=v[k]??'';if((k==='value'||k==='rest')&&x!=='')x=String(x).replace('.',',');$('#g-'+k).value=x}
 $('#g-isUsed').checked=!!v.used;gSyncUsed();
 gFile=v.file||null;gRenderFile();
 $('#gErr').textContent='';$('#gDel').hidden=!gEdit;$('#gSave').textContent=gEdit?'Änderungen speichern':'Gutschein speichern';
 $('#gTrashNote').hidden=!(gEdit&&gEdit.deleted);
 $('#title').textContent=gEdit?'Gutschein':'Neuer Gutschein';
 gHash=location.hash;gSnapV=gSnap();
}
function gSyncUsed(){const on=$('#g-isUsed').checked;$('#gUsedBox').hidden=!on;if(on&&!$('#g-used').value)$('#g-used').value=today()}
$('#g-isUsed').addEventListener('change',gSyncUsed);
function gRenderFile(){
 $('#gFileBox').innerHTML=gFile?`<div class="fitem"><button type="button" class="fopen" data-gf><span class="th">${thumbHtml(gFile)}</span><span class="fn"><b>${esc(gFile.name)}</b><small>${esc(fmtSize(gFile.size))}</small></span></button><button type="button" class="frm" data-gfrm aria-label="Datei entfernen">✕</button></div>`:'';
 $('#gFileL').hidden=!!gFile;
}
$('#gFileBox').addEventListener('click',e=>{
 if(e.target.closest('[data-gfrm]')){if(gAdded.includes(gFile)){removeFiles([gFile]);gAdded=gAdded.filter(x=>x!==gFile)}gFile=null;gRenderFile();return}
 if(e.target.closest('[data-gf]')&&gFile)openViewer([gFile],0,null,null);
});
$('#gIn').addEventListener('change',async e=>{$('#gBusy').hidden=false;await pickFiles(e.target,f=>{if(gFile&&gAdded.includes(gFile)){removeFiles([gFile]);gAdded=gAdded.filter(x=>x!==gFile)}gFile=f;gAdded.push(f);gRenderFile()});$('#gBusy').hidden=true});
$('#gFrm').addEventListener('submit',async e=>{
 e.preventDefault();if(!store)return;
 const v={};for(const k of GF)v[k]=$('#g-'+k).value.trim();
 if(!v.title){$('#gErr').textContent='Bitte eine Bezeichnung eintragen, z. B. „DB-Reisegutschein“.';return}
 v.value=num(v.value);v.rest=num(v.rest);
 if(Number.isNaN(v.value)||Number.isNaN(v.rest)){$('#gErr').textContent='Ein Betrag ist keine Zahl.';return}
 if(!$('#g-isUsed').checked){v.used='';v.usedFor=''}else if(!v.used)v.used=today();
 const old=gEdit,oldFile=old&&old.file;
 const d={...(old||{}),...v,kind:'voucher',file:gFile||null,id:old?old.id:uid(),created:old?.created||Date.now(),updated:Date.now()};
 if(!d.file)delete d.file;
 await docStore.save(d);
 if(oldFile&&(!gFile||oldFile.path!==gFile.path))removeFiles([oldFile]);
 gAdded=[];gSnapV=gSnap();
 toast(old?'Gutschein gespeichert.':'Gutschein hinzugefügt.');go('gutscheine');
});
$('#gDel').addEventListener('click',async()=>{
 if(!gEdit)return;
 if(!await confirmDlg('Gutschein löschen?','„'+(gEdit.title||'Gutschein')+'“ wandert in den Papierkorb und kann dort 30 Tage lang wiederhergestellt werden.','Ja, löschen'))return;
 const v=gEdit;gDropUnsaved();gSnapV='';toTrash('documents',[v]);go('gutscheine');toast('„'+(v.title||'Gutschein')+'“ liegt jetzt im Papierkorb.',true);
});
renderAll();route();initAuth();

/* ---------- Offline-Fähigkeit ---------- */
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

/* ---------- Automatisch: Verspätung von Travelynx, Erinnerungen, Ticket per „Teilen“ ---------- */
// Verspätung: Nur bei Tickets, die DU schon auf „Gefahren“ gesetzt hast, trägt die App Ankunft und
// Verspätung selbst ein. Den Status ändert die App nie von allein.
function tlxAutoDelay(){
 if(!store||!tlxTok)return;let n=0,last=null;
 for(const m of tlxMatches()){
  if(stateOf(m.t)!=='scanned'||m.t.actArr||(editing&&editing.id===m.t.id))continue;
  store.save({...m.t,actArr:m.act,arr:m.t.arr||m.plan,delay:m.d?String(m.d):'',updated:Date.now()});
  tlxDone.push(m.j.key);n++;last=m;
 }
 if(n){tlxDone=tlxDone.slice(-200);ls.set('zt.tlxDone',tlxDone);
  toast(n>1?n+' Ankunftszeiten von Travelynx eingetragen.':'Von Travelynx eingetragen: '+last.t.from+' → '+last.t.to+(last.d?', '+last.d+' Min. Verspätung.':', pünktlich.'))}
}
// Im Formular: Wenn du „Gefahren“ wählst, Ankunft von Travelynx vorschlagen (nur leere Felder)
document.querySelectorAll('#f-state').forEach(x=>x.addEventListener('change',()=>{
 if(curState()!=='scanned'||!editing||$('#f-actArr').value||typeof tlxMatches!=='function'||!tlxTok)return;
 const m=tlxMatches().find(x=>x.t.id===editing.id);if(!m)return;
 $('#f-actArr').value=m.act;if(m.d)$('#f-delay').value=String(m.d);syncDelay();
 $('#actHint').textContent='Ankunft von Travelynx übernommen – bitte prüfen.';
}));

// Erinnerungen oben in „Tickets“
const remDis=()=>ls.get('zt.remDis',{});
function remSnooze(k,ms){const d=remDis();d[k]=Date.now()+ms;for(const x in d)if(d[x]<Date.now())delete d[x];ls.set('zt.remDis',d)}
const remOff=k=>(remDis()[k]||0)>Date.now();
function cinDue(){ // nächster Zug zum Einchecken: 30 Min. vor bis 20 Min. nach Abfahrt – beim Umstieg schon ab dem Check-in in den Zug davor
 if(!(tlxTrav||tlxTok))return null;
 const now=Date.now(),cur=tlxSt&&tlxSt.checkedIn?tlxJourney(tlxSt):null;
 for(const t of tickets){
  if(stateOf(t)==='unused'||!t.date||Math.abs(pd(t.date)-now)>2*864e5)continue;
  const L=impLegs(t);
  for(let i=0;i<L.length;i++){const l=L[i];if(!l.depTs||!parseTrain(l.train))continue;
   const key='cin|'+t.id+'|'+i;if(remOff(key)||tlxLog.some(j=>tlxSameLeg(j,t,l)))continue;
   const prev=i>0?L[i-1]:null,prevDone=!!prev&&tlxLog.some(j=>tlxSameLeg(j,t,prev));
   const start=prevDone?l.depTs-6*36e5:l.depTs-30*6e4; // nach Check-in in den Zug davor gleich anzeigen
   if(now<start||now>l.depTs+20*6e4)continue;
   const inPrev=!!cur&&!!prev&&tlxSameLeg(cur,t,prev);
   if(cur&&!inPrev)continue; // gerade in einem anderen Zug eingecheckt
   return{t,l,i,key,n:L.length,prev:prevDone?prev:null,inPrev};}
 }
 return null;
}
// Einchecken in Teilstrecke i; sitzt du noch im Zug davor, wird dort zuerst ausgecheckt (Travelynx kennt nur einen Zug gleichzeitig)
async function cinLeg(t,i){
 const L=impLegs(t),lg=L[i],tr=parseTrain(lg&&lg.train);if(!tr){toast('Bei dieser Teilstrecke fehlt die Zugnummer.');return null}
 const prev=i>0?L[i-1]:null,cur=()=>tlxSt&&tlxSt.checkedIn?tlxJourney(tlxSt):null;
 if(prev&&cur()&&tlxSameLeg(cur(),t,prev)){
  await tlxTravel({action:'checkout',toStation:prev.to,force:true},'Aus '+prev.train+' ausgecheckt.');
  if(cur()&&tlxSameLeg(cur(),t,prev)){toast('Auschecken aus '+prev.train+' hat nicht geklappt – Check-in in '+lg.train+' abgebrochen.');return null}
 }
 const r=await tlxTravel({action:'checkin',train:tr,fromStation:lg.from,toStation:lg.to},'Eingecheckt in '+lg.train+(L.length>1?' (Teilstrecke '+(i+1)+' von '+L.length+')':'')+'.');
 try{renderRemind()}catch(e){}if(curView==='travelynx')try{renderTlxView()}catch(e){}
 return r;
}
function nextLegNow(){ // eingecheckt in Teilstrecke i eines Tickets → nächste Teilstrecke
 const j=tlxSt&&tlxSt.checkedIn?tlxJourney(tlxSt):null;if(!j)return null;
 for(const t of tickets){const L=impLegs(t);
  for(let i=0;i<L.length-1;i++)if(tlxSameLeg(j,t,L[i])){const n=L[i+1];if(tlxLog.some(x=>tlxSameLeg(x,t,n)))return null;return{t,i:i+1,l:n,prev:L[i],n:L.length}}}
 return null;
}
// Erinnerung als schmale Zeile; antippen klappt Erklärung und Knöpfe auf. Einchecken ist dringend und gleich offen.
const remBox=(cls,icon,title,short,text,btns,open)=>`<details class="rem ${cls}"${open?' open':''}><summary><span class="ri">${icon}</span><b>${title}</b>${short?`<span class="rs">${short}</span>`:''}<i class="rchev">›</i></summary><div class="rbody"><small>${text}</small><div class="rrow">${btns}</div></div></details>`;
function renderRemind(){
 const box=$('#remind');if(!box)return;const out=[],now=Date.now();
 // 1. Einchecken
 const c=cinDue();
 if(c){const m=Math.round((c.l.depTs-now)/6e4);
  const part=c.n>1?` <b>Teilstrecke ${c.i+1} von ${c.n}.</b>`:'';
  const txt=c.prev?`Umstieg in ${eSt(c.l.from)}: nach ${esc(c.prev.train)} weiter mit ${esc(c.l.train)} bis ${eSt(c.l.to)}.${part}${c.inPrev?' Ein Tipp checkt dich aus '+esc(c.prev.train)+' aus und in '+esc(c.l.train)+' ein.':''}`
   :`Ab ${eSt(c.l.from)}${c.n>1?' bis '+eSt(c.l.to):''}. Jetzt bei Travelynx einchecken?${part}${c.n>1?' Den nächsten Zug schlägt die App danach direkt vor.':''}`;
  out.push(remBox('rcin','🚆',`${c.prev?'Umstieg: ':''}${esc(c.l.train)} · ab ${esc(c.l.dep)}`,m>0?'in '+m+' Min.':m===0?'jetzt':'vor '+(-m)+' Min.',txt,
   (tlxTrav?`<button type="button" class="btn pri" data-rcin="${esc(c.t.id)}|${c.i}">${c.inPrev?'Umsteigen &amp; einchecken':'Jetzt einchecken'}</button>`:`<a class="btn pri" href="https://travelynx.de/" target="_blank" rel="noopener">Travelynx öffnen ↗</a>`)+`<button type="button" class="btn" data-rlater="${esc(c.key)}" data-rms="${24*36e5}">Nicht jetzt</button>`,true))}
 // 2. Entschädigung
 const comp=tickets.filter(t=>stateOf(t)==='scanned'&&!t.comp&&compRate(+t.delay||0)&&compDue(t)&&pd(t.date)>now-365*864e5);
 if(comp.length&&!remOff('comp')){const sum=comp.reduce((a,t)=>a+compDue(t),0);
  out.push(remBox('','💶','Entschädigung offen',esc(eur(sum)),`${comp.length===1?'1 Fahrt':comp.length+' Fahrten'} mit über 60 Min. Verspätung. Beantragen geht im DB Navigator unter „Fahrgastrechte“ (bis 1 Jahr nach der Fahrt). Danach im Ticket „Beantragt“ eintragen.`,
   `<button type="button" class="btn pri" data-ropen="${esc(comp[0].id)}">${comp.length>1?'Erste ansehen':'Ansehen'}</button><button type="button" class="btn" data-rlater="comp" data-rms="${7*864e5}">Später</button>`))}
 // Gutschein läuft bald ab
 for(const v of vouchers.filter(vActive)){const d=vDays(v);if(d==null||d>30||remOff('gx|'+v.id))continue;
  out.push(remBox('','🎟️','Gutschein läuft ab',d===0?'heute':d===1?'morgen':'in '+d+' Tagen',`„${esc(v.title||'Gutschein')}“${vVal(v)?' über '+esc(eur(vVal(v))):''} ist nur noch bis ${esc(fmtD(v.until))} gültig.`,
   `<button type="button" class="btn pri" data-rgut="${esc(v.id)}">Ansehen</button><button type="button" class="btn" data-rlater="gx|${esc(v.id)}" data-rms="${7*864e5}">Später</button>`))}
 // 3. Sicherung
 const lb=ls.get('zt.lastBackup',0),age=lb?Math.floor((now-lb)/864e5):null;
 if(tickets.length>=3&&(age==null||age>=30)&&!remOff('backup'))
  out.push(remBox('','💾',age==null?'Noch keine Sicherung':'Sicherung fällig',age==null?'':'vor '+age+' Tagen','Eine ZIP-Sicherung mit allen Tickets und Dateien – falls mal etwas schiefgeht.',
   `<button type="button" class="btn pri" data-rbackup>Jetzt sichern</button><button type="button" class="btn" data-rlater="backup" data-rms="${14*864e5}">Später</button>`));
 const h=out.join('');if(box.dataset.h!==h){const op=[...box.querySelectorAll('details')].map(d=>d.open);box.innerHTML=h;box.dataset.h=h;box.querySelectorAll('details').forEach((d,i)=>{if(op[i])d.open=true})}
}
$('#remind').addEventListener('click',async e=>{
 const l=e.target.closest('[data-rlater]');
 if(l){remSnooze(l.dataset.rlater,+l.dataset.rms);renderRemind();return}
 const o=e.target.closest('[data-ropen]');if(o){showTicket({id:o.dataset.ropen});return}
 const gu=e.target.closest('[data-rgut]');if(gu){go('gutschein/'+encodeURIComponent(gu.dataset.rgut));return}
 if(e.target.closest('[data-rbackup]')){go('einstellungen/daten');setTimeout(()=>{const d=$('#expZip').closest('details');if(d)d.open=true;$('#expZip').scrollIntoView({block:'center'})},80);return}
 const c=e.target.closest('[data-rcin]');
 if(c){const[id,i]=c.dataset.rcin.split('|'),t=tickets.find(x=>x.id===id);if(!t)return;
  go('travelynx');await cinLeg(t,+i);renderRemind()}
});
setInterval(()=>{if(!document.hidden)try{renderRemind()}catch(e){}},30000);

// Ticket-PDF über „Teilen“ (Android): Der Service Worker legt die Datei kurz ab, hier wird sie eingelesen.
let shareBusy=false;
async function takeShare(){
 if(shareBusy||!('caches' in window)||!store||!loaded)return;shareBusy=true;
 try{
  const c=await caches.open('zt-share'),r=await c.match('shared');if(!r)return;
  await c.delete('shared');
  const b=await r.blob(),name=decodeURIComponent(r.headers.get('X-Name')||'ticket.pdf');
  if(location.search)history.replaceState(null,'',location.pathname+location.hash);
  editing=null;go('neu');await importPdf(new File([b],name,{type:b.type||'application/pdf'}));
 }catch(e){console.error(e)}finally{shareBusy=false}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(takeShare,300)});



}
