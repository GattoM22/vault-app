const $=id=>document.getElementById(id);
const DB="vault-local-v1", STORE="vault";
let db, dataKey=null, notes=[], editing=null, recoveryKey="";
const enc=new TextEncoder(), dec=new TextDecoder();
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function getRecord(){return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get("main");r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}
function putRecord(v){return new Promise((resolve,reject)=>{const t=db.transaction(STORE,"readwrite");t.objectStore(STORE).put(v,"main");t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}
function bytes(n){return crypto.getRandomValues(new Uint8Array(n))}
function b64(a){return btoa(String.fromCharCode(...new Uint8Array(a)))}
function un64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function derive(secret,salt){const material=await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function wrap(raw,secret,salt){const key=await derive(secret,salt),iv=bytes(12),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,raw);return {salt:b64(salt),iv:b64(iv),cipher:b64(cipher)}}
async function unwrap(box,secret){const key=await derive(secret,un64(box.salt));return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(box.iv)},key,un64(box.cipher)))}
async function encryptNotes(){const iv=bytes(12),plain=enc.encode(JSON.stringify(notes)),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},dataKey,plain);const rec=await getRecord();rec.notes={iv:b64(iv),cipher:b64(cipher)};await putRecord(rec)}
async function decryptNotes(){const rec=await getRecord();if(!rec.notes){notes=[];return}const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(rec.notes.iv)},dataKey,un64(rec.notes.cipher));notes=JSON.parse(dec.decode(plain))}
function show(id){["setup","unlock","recoveryScreen","app"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function setStatus(s){$("status").textContent=s}
function randomRecovery(){return b64(bytes(32)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function init(){if(!window.isSecureContext||!crypto.subtle){document.body.innerHTML="<main><section class='panel'><h1>VAULT necesita un contexto seguro</h1><p>Abre la aplicación desde localhost o una dirección HTTPS. No uses un archivo HTML abierto directamente.</p></section></main>";return}db=await openDB();const rec=await getRecord();if(!rec){show("setup");setStatus("Sin configurar")}else{show("unlock");setStatus("Bloqueado")}}
async function create(){const p=$("newPassword").value;if(p.length<12)return alert("Usa al menos 12 caracteres.");if(p!==$("repeatPassword").value)return alert("Las contraseñas no coinciden.");const raw=bytes(32);dataKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"]);recoveryKey=randomRecovery();const passBox=await wrap(raw,p,bytes(16)),recBox=await wrap(raw,recoveryKey,bytes(16));await putRecord({version:1,passBox,recBox,notes:null});notes=[];$("recoveryDisplay").textContent=recoveryKey;show("recoveryScreen");setStatus("Configurando")}
async function unlockWith(secret,type){try{const rec=await getRecord(),raw=await unwrap(type==="recovery"?rec.recBox:rec.passBox,secret);dataKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"]);await decryptNotes();render();show("app");setStatus("Desbloqueado");$("password").value="";$("recoveryInput").value="";$("unlockError").textContent=""}catch(e){$("unlockError").textContent="No se pudo desbloquear. Comprueba la clave e inténtalo de nuevo."}}
function render(){const q=$("search").value.toLowerCase();const list=$("notesList");list.innerHTML="";const visible=notes.filter(n=>(n.title+" "+n.body).toLowerCase().includes(q)).sort((a,b)=>b.updated-a);if(!visible.length){list.innerHTML='<div class="empty">No hay notas todavía. Pulsa «Nueva nota» para crear la primera.</div>';return}for(const n of visible){const el=document.createElement("article");el.className="note";const title=document.createElement("b");title.textContent=n.title||"Sin título";const body=document.createElement("p");body.textContent=n.body.slice(0,180);const time=document.createElement("time");time.textContent=new Date(n.updated).toLocaleString("es-ES");el.append(title,body,time);el.onclick=()=>edit(n.id);list.append(el)}}
function edit(id){editing=id;const n=notes.find(x=>x.id===id);$("noteTitle").value=n?.title||"";$("noteBody").value=n?.body||"";$("deleteBtn").classList.toggle("hidden",!n);$("editor").classList.remove("hidden");$("noteTitle").focus()}
function closeEditor(){$("editor").classList.add("hidden");editing=null}
async function save(){const title=$("noteTitle").value.trim(),body=$("noteBody").value;if(!title&&!body)return alert("Escribe un título o un texto.");if(editing){const n=notes.find(x=>x.id===editing);n.title=title;n.body=body;n.updated=Date.now()}else notes.push({id:crypto.randomUUID(),title,body,updated:Date.now()});await encryptNotes();closeEditor();render()}
async function lock(){dataKey=null;notes=[];show("unlock");setStatus("Bloqueado");$("search").value="";closeEditor()}
$("createBtn").onclick=()=>create().catch(e=>alert("No se pudo crear VAULT: "+e.message));
$("unlockBtn").onclick=()=>unlockWith($("password").value,"password");
$("recoveryToggle").onclick=()=>$("recoveryArea").classList.toggle("hidden");
$("recoverBtn").onclick=()=>unlockWith($("recoveryInput").value.trim(),"recovery");
$("confirmRecovery").onclick=()=>{show("app");render();setStatus("Desbloqueado")};
$("copyRecovery").onclick=async()=>{await navigator.clipboard.writeText(recoveryKey);$("copyRecovery").textContent="Copiada"};
$("addBtn").onclick=()=>edit(null);$("saveBtn").onclick=()=>save().catch(e=>alert("Error al guardar: "+e.message));$("cancelBtn").onclick=closeEditor;
$("deleteBtn").onclick=async()=>{if(!editing||!confirm("¿Eliminar esta nota definitivamente?"))return;notes=notes.filter(n=>n.id!==editing);await encryptNotes();closeEditor();render()};
$("search").oninput=render;$("lockBtn").onclick=lock;
$("confirmRecovery").addEventListener("click",()=>{recoveryKey="";$("recoveryDisplay").textContent=""});
init().catch(e=>alert("Error al iniciar VAULT: "+e.message));
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
