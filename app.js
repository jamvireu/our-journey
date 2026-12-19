// 1) Isi dua nilai ini dari Supabase Project Settings > API
const SUPABASE_URL = "https://gyeanktoxvprzpbhbqpp.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZWFua3RveHZwcnpwYmhicXBwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0OTg1NDIsImV4cCI6MjExMzA3NDU0Mn0.br9dbP0Pr9eJECZpvXGivKkEqkYuyY8R_hb0cxup4wM";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.startsWith("PASTE_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

let user=null, workspace=null, page="dashboard", authMode="login", rows={};
const $=id=>document.getElementById(id);
const rupiah=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n||0));
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tables={
 budget:{title:"Budget planner",label:"Anggaran",fields:[["name","Nama kebutuhan","text",true],["category","Kategori","text",true],["planned","Anggaran (Rp)","number",true],["actual","Realisasi (Rp)","number",false],["due_date","Tanggal","date",false],["notes","Catatan","textarea",false]]},
 savings:{title:"Tabungan",label:"Setoran",fields:[["date","Tanggal","date",true],["contributor","Disetor oleh","text",true],["amount","Jumlah (Rp)","number",true],["notes","Catatan","text",false]]},
 vendors:{title:"Vendor",label:"Vendor",fields:[["name","Nama vendor","text",true],["category","Kategori","text",true],["contact","Kontak","text",false],["price","Harga deal (Rp)","number",false],["dp","DP (Rp)","number",false],["paid","Sudah dibayar (Rp)","number",false],["status","Status","select:Belum dihubungi,Diskusi,Booked,Selesai",false],["notes","Catatan","textarea",false]]},
 tasks:{title:"Checklist",label:"Tugas",fields:[["name","Nama tugas","text",true],["category","Tahap/kategori","text",false],["due_date","Deadline","date",false],["pic","PIC","text",false],["status","Status","select:Belum mulai,Proses,Selesai",false],["notes","Catatan","textarea",false]]},
 guests:{title:"Daftar tamu",label:"Tamu",fields:[["name","Nama tamu","text",true],["side","Keluarga","select:Keluarga Jamal,Keluarga Vira,Teman,Lainnya",false],["count","Jumlah orang","number",false],["rsvp","Konfirmasi","select:Belum dikonfirmasi,Hadir,Tidak hadir",false],["notes","Catatan","text",false]]},
 timeline:{title:"Timeline acara",label:"Agenda",fields:[["date","Tanggal","date",true],["time","Jam","time",false],["name","Agenda","text",true],["location","Lokasi","text",false],["pic","PIC","text",false],["notes","Catatan","textarea",false]]},
 notes:{title:"Catatan & inspirasi",label:"Catatan",fields:[["name","Judul","text",true],["category","Kategori","text",false],["url","Link referensi (opsional)","url",false],["notes","Isi catatan","textarea",false]]}
};
async function init(){
 $("configNotice").classList.toggle("hidden",configured);
 if(!configured){$("authSubmit").disabled=true;$("authMessage").textContent="Setup Supabase diperlukan sebelum login.";return}
 const {data:{session}}=await db.auth.getSession(); if(session){user=session.user;await enterApp()}
 db.auth.onAuthStateChange(async(_event,session)=>{if(session&&!user){user=session.user;await enterApp()}else if(!session&&user){user=null;$("app").classList.add("hidden");$("authScreen").classList.remove("hidden")}});
}
$("toggleAuth").onclick=()=>{authMode=authMode==="login"?"signup":"login";$("authSubmit").textContent=authMode==="login"?"Masuk":"Buat akun";$("toggleAuth").textContent=authMode==="login"?"Belum punya akun? Daftar":"Sudah punya akun? Masuk"};
$("authForm").onsubmit=async e=>{e.preventDefault();const email=$("email").value,password=$("password").value;$("authMessage").textContent="Memproses...";
 const result=authMode==="login"?await db.auth.signInWithPassword({email,password}):await db.auth.signUp({email,password});
 if(result.error){$("authMessage").textContent=result.error.message;return}
 if(authMode==="signup"&&!result.data.session){$("authMessage").textContent="Cek email untuk konfirmasi akun, lalu masuk."}else if(result.data.user){user=result.data.user;await enterApp()}
};
$("logout").onclick=()=>db.auth.signOut();
$("nav").onclick=e=>{const b=e.target.closest("[data-page]");if(b){page=b.dataset.page;render()}};
$("inviteBtn").onclick=showInvite;
$("modalClose").onclick=()=>$("modal").classList.add("hidden");
async function enterApp(){
 $("authScreen").classList.add("hidden");$("app").classList.remove("hidden");$("userEmail").textContent=user.email;
 await loadWorkspace();render();
}
async function loadWorkspace(){
 const {data:members,error}=await db.from("workspace_members").select("workspace_id,workspaces(id,name,invite_code)").eq("user_id",user.id).limit(1);
 if(error){toast("Database belum siap. Jalankan schema.sql.");return}
 workspace=members?.[0]?.workspaces||null;
 if(!workspace){
 $("workspaceSetup").classList.remove("hidden");
 $("workspaceSetup").innerHTML=`<h3>Mulai perjalanan Vira &amp; Jamal</h3><p class="muted">Buat ruang bersama atau gabung menggunakan kode undangan pasangan.</p><div class="grid two-col"><div><button class="btn primary" id="createWorkspace">Buat workspace baru</button></div><div style="display:flex;gap:8px"><input id="joinCode" placeholder="Kode undangan" style="min-width:0;flex:1;border:1px solid var(--line);border-radius:10px;padding:10px"><button class="btn soft" id="joinWorkspace">Gabung</button></div></div>`;
 $("createWorkspace").onclick=createWorkspace;$("joinWorkspace").onclick=joinWorkspace;
 }else{$("workspaceSetup").classList.add("hidden");$("workspaceName").textContent=workspace.name}
}
async function createWorkspace(){const name=prompt("Nama workspace pasangan:","Vira & Jamal");if(!name)return;const code=Math.random().toString(36).slice(2,8).toUpperCase();
 let {data,error}=await db.from("workspaces").insert({name,invite_code:code,owner_id:user.id}).select().single();if(error)return toast(error.message);
 const r=await db.from("workspace_members").insert({workspace_id:data.id,user_id:user.id});if(r.error)return toast(r.error.message);
 workspace=data;$("workspaceSetup").classList.add("hidden");$("workspaceName").textContent=data.name;render();showInvite();
}
async function joinWorkspace(){const code=$("joinCode").value.trim().toUpperCase();if(!code)return;const {data,error}=await db.rpc("join_workspace_by_code",{invite_code_input:code});if(error)return toast(error.message);await loadWorkspace();render();toast("Berhasil bergabung!")}
function showInvite(){if(!workspace)return toast("Buat workspace terlebih dahulu.");$("modalTitle").textContent="Undang pasangan";$("dataForm").innerHTML=`<p class="muted">Minta pasangan membuat akun, lalu masukkan kode ini di halaman awal.</p><div class="invite-code">${escapeHtml(workspace.invite_code)}</div><p class="small muted">Kode ini dapat digunakan pasangan untuk bergabung ke workspace yang sama.</p><button type="button" class="btn primary full" id="copyCode">Salin kode undangan</button>`;$("modal").classList.remove("hidden");$("copyCode").onclick=()=>{navigator.clipboard.writeText(workspace.invite_code);toast("Kode disalin")}}
async function getRows(table){const {data,error}=await db.from(table).select("*").eq("workspace_id",workspace.id).order("created_at",{ascending:false});if(error){toast(error.message);return[]}return data||[]}
async function render(){
 if(!workspace)return;
 $("pageTitle").textContent=page==="dashboard"?"Dashboard":tables[page]?.title;
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 const content=$("pageContent");
 if(page==="dashboard"){await renderDashboard();return}
 const def=tables[page];rows[page]=await getRows(page);
 const guestSummary=page==="guests"?renderGuestSummary(rows[page]):"";
 content.innerHTML=`<div class="panel"><div class="toolbar"><div><h3>${def.title}</h3><p class="muted small">Data tersimpan dan dibagikan dengan pasangan.</p></div><button class="btn primary" id="addRow">Tambah ${def.label}</button></div>${guestSummary}${renderTable(page,rows[page])}</div>`;
 $("addRow").onclick=()=>openForm(page);
 content.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openForm(page,rows[page].find(r=>r.id===b.dataset.edit)));
 content.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteRow(page,b.dataset.delete));
 content.querySelectorAll("[data-toggle]").forEach(b=>b.onchange=()=>toggleTask(b.dataset.toggle,b.checked));
}
function renderTable(key,data){
 if(!data.length)return `<div class="empty">Belum ada data. Klik “Tambah” untuk mulai mengisi.</div>`;
 const cols=tables[key].fields.filter(f=>!["notes","url"].includes(f[0])).slice(0,6);
 return `<div class="table-wrap"><table><thead><tr>${cols.map(f=>`<th>${f[1]}</th>`).join("")}<th>Aksi</th></tr></thead><tbody>${data.map(r=>`<tr>${cols.map(f=>`<td>${f[0]==="planned"||f[0]==="actual"||f[0]==="amount"||f[0]==="price"||f[0]==="dp"||f[0]==="paid"?rupiah(r[f[0]]):escapeHtml(f[0]==="side"?guestSideLabel(r[f[0]]):r[f[0]]||"-")}</td>`).join("")}<td class="actions"><button data-edit="${r.id}">Edit</button><button class="del" data-delete="${r.id}">Hapus</button></td></tr>`).join("")}</tbody></table></div>`;
}
function guestSideLabel(side){
 if(side==="Keluarga pria")return "Keluarga Jamal";
 if(side==="Keluarga wanita")return "Keluarga Vira";
 return side||"-";
}
function guestCountForRow(row){
 return row.count===null||row.count===undefined||row.count===""?1:Number(row.count)||0;
}
function renderGuestSummary(data){
 const jamal=data.filter(r=>r.side==="Keluarga Jamal"||r.side==="Keluarga pria").reduce((total,r)=>total+guestCountForRow(r),0);
 const vira=data.filter(r=>r.side==="Keluarga Vira"||r.side==="Keluarga wanita").reduce((total,r)=>total+guestCountForRow(r),0);
 const others=data.filter(r=>!["Keluarga Jamal","Keluarga pria","Keluarga Vira","Keluarga wanita"].includes(r.side)).reduce((total,r)=>total+guestCountForRow(r),0);
 return `<div class="grid stats guest-summary"><div class="stat"><div class="stat-label">Jamal</div><div class="stat-value">${jamal}</div></div><div class="stat"><div class="stat-label">Vira</div><div class="stat-value">${vira}</div></div><div class="stat"><div class="stat-label">Teman &amp; lainnya</div><div class="stat-value">${others}</div></div><div class="stat"><div class="stat-label">Total</div><div class="stat-value">${jamal+vira+others}</div></div></div>`;
}
let countdownTimer=null;
function countdownMarkup(date,label,kind){
 if(!date)return `<div class="countdown-empty">Tanggal ${label.lower} belum ditentukan.</div>`;
 return `<div class="countdown-clock" data-countdown="${date}" data-kind="${kind}"><div class="countdown-days">--</div><div class="countdown-caption">HARI LAGI</div><div class="countdown-detail">-- hari · -- jam · -- menit · -- detik</div><div class="countdown-date">${new Date(date+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</div></div>`;
}
function updateCountdowns(){
 document.querySelectorAll("[data-countdown]").forEach(el=>{
  const target=new Date(el.dataset.countdown+"T00:00:00").getTime(),diff=target-Date.now();
  const days=el.querySelector(".countdown-days"),detail=el.querySelector(".countdown-detail");
  if(diff<=0){days.textContent=diff>-86400000?"Hari ini":"Selesai";detail.textContent=diff<=-86400000?"Semoga menjadi kenangan terindah.":"Selamat menjalani hari istimewa!";return}
  const d=Math.floor(diff/86400000),h=Math.floor(diff%86400000/3600000),m=Math.floor(diff%3600000/60000),s=Math.floor(diff%60000/1000);
  days.textContent=d;detail.textContent=`${d} hari · ${h} jam · ${m} menit · ${s} detik`;
 });
}
async function editEventDates(){
 const {data,error}=await db.from("event_dates").select("*").eq("workspace_id",workspace.id).maybeSingle();
 if(error)return toast(error.message);
 const d=data||{};
 $("modalTitle").textContent="Atur tanggal istimewa";
 $("dataForm").innerHTML=`<p class="muted small">Tanggal ini akan terlihat oleh kamu dan pasangan.</p><label class="field">Tanggal tunangan<input name="engagement_date" type="date" value="${d.engagement_date||""}"></label><label class="field">Tanggal pernikahan<input name="wedding_date" type="date" value="${d.wedding_date||""}"></label><button class="btn primary full" type="submit">Simpan tanggal</button>`;
 $("modal").classList.remove("hidden");
 $("dataForm").onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.target));const payload={workspace_id:workspace.id,engagement_date:values.engagement_date||null,wedding_date:values.wedding_date||null};
  const result=d.id?await db.from("event_dates").update(payload).eq("id",d.id):await db.from("event_dates").insert(payload);
  if(result.error)return toast(result.error.message);$("modal").classList.add("hidden");toast("Tanggal berhasil disimpan");render();
 };
}
async function renderDashboard(){
 if(countdownTimer)clearInterval(countdownTimer);
 const [budget,savings,vendors,tasks,guests,eventResult]=await Promise.all([...["budget","savings","vendors","tasks","guests"].map(getRows),db.from("event_dates").select("*").eq("workspace_id",workspace.id).maybeSingle()]);
 if(eventResult.error){toast(eventResult.error.message);return}
 const eventDates=eventResult.data||{};
 const planned=budget.reduce((a,r)=>a+Number(r.planned||0),0),spent=budget.reduce((a,r)=>a+Number(r.actual||0),0),saved=savings.reduce((a,r)=>a+Number(r.amount||0),0),done=tasks.filter(r=>r.status==="Selesai").length;
 const guestCount=guests.reduce((total,r)=>total+guestCountForRow(r),0);
 const pct=tasks.length?Math.round(done/tasks.length*100):0;
 $("pageContent").innerHTML=`<div class="countdown-heading"><div><p class="eyebrow">COUNTDOWN TO VIRA &amp; JAMAL'S SPECIAL DAYS</p><h3>Menuju hari istimewa Vira &amp; Jamal</h3><p class="muted small">Setiap hari adalah satu langkah menuju cerita baru.</p></div><button class="btn primary" id="editEventDates">Atur tanggal</button></div><div class="grid countdown-grid"><div class="countdown-card engagement"><div class="countdown-title">Hari Tunangan</div>${countdownMarkup(eventDates.engagement_date,"tunangan","engagement")}</div><div class="countdown-card wedding"><div class="countdown-title">Hari Pernikahan</div>${countdownMarkup(eventDates.wedding_date,"pernikahan","wedding")}</div></div>
 <div class="grid stats"><div class="stat"><div class="stat-label">Total anggaran</div><div class="stat-value">${rupiah(planned)}</div><div class="small muted">Rencana biaya</div></div><div class="stat"><div class="stat-label">Pengeluaran</div><div class="stat-value">${rupiah(spent)}</div><div class="small muted">Realisasi biaya</div></div><div class="stat"><div class="stat-label">Total tabungan</div><div class="stat-value">${rupiah(saved)}</div><div class="small muted">Akumulasi setoran</div></div><div class="stat"><div class="stat-label">Estimasi tamu</div><div class="stat-value">${guestCount}</div><div class="small muted">Orang</div></div></div>
 <div class="grid two-col"><div class="panel"><div class="section-head"><h3>Progress persiapan</h3><span class="pill">${pct}% selesai</span></div><div class="progress"><span style="width:${pct}%"></span></div><p class="muted small">${done} dari ${tasks.length} tugas telah diselesaikan.</p><button class="btn soft" onclick="page='tasks';render()">Buka checklist</button></div><div class="panel"><div class="section-head"><h3>Ringkasan budget</h3><span class="pill pink">Keuangan</span></div><p class="muted small">Realisasi dibandingkan anggaran.</p><h3>${rupiah(Math.max(planned-spent,0))}</h3><p class="muted small">Sisa anggaran berdasarkan data saat ini.</p><div class="progress"><span style="width:${planned?Math.min(100,spent/planned*100):0}%"></span></div></div></div>
 <div class="panel" style="margin-top:16px"><div class="section-head"><h3>Mulai dari sini</h3></div><div class="grid stats"><button class="btn soft" onclick="page='budget';render()">Atur budget</button><button class="btn soft" onclick="page='vendors';render()">Tambah vendor</button><button class="btn soft" onclick="page='tasks';render()">Buat checklist</button><button class="btn soft" onclick="page='savings';render()">Catat tabungan</button></div></div>`;
 $("editEventDates").onclick=editEventDates;updateCountdowns();countdownTimer=setInterval(updateCountdowns,1000);
}
function openForm(key,row=null){
 const def=tables[key];$("modalTitle").textContent=(row?"Edit ":"Tambah ")+def.label;
 $("dataForm").innerHTML=def.fields.map(([name,label,type,required])=>{const selectedValue=name==="side"&&row?guestSideLabel(row[name]):row?.[name];let input=type.startsWith("select:")?`<select name="${name}">${type.slice(7).split(",").map(v=>`<option ${selectedValue===v?"selected":""}>${v}</option>`).join("")}</select>`:type==="textarea"?`<textarea name="${name}">${escapeHtml(row?.[name]||"")}</textarea>`:`<input name="${name}" type="${type}" value="${escapeHtml(row?.[name]??"")}" ${required?"required":""} ${type==="number"?'min="0"':''}>`;return `<label class="field">${label}${input}</label>`}).join("")+`<button class="btn primary full" type="submit">Simpan</button>`;
 $("modal").classList.remove("hidden");$("dataForm").onsubmit=async e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(e.target));for(const k of Object.keys(obj))if(["planned","actual","amount","price","dp","paid","count"].includes(k))obj[k]=Number(obj[k]||0);obj.workspace_id=workspace.id;
 const result=row?await db.from(key).update(obj).eq("id",row.id):await db.from(key).insert(obj);if(result.error)return toast(result.error.message);$("modal").classList.add("hidden");toast("Data berhasil disimpan");render()};
}
async function deleteRow(key,id){if(!confirm("Hapus data ini?"))return;const {error}=await db.from(key).delete().eq("id",id);if(error)return toast(error.message);toast("Data dihapus");render()}
async function toggleTask(id,checked){const {error}=await db.from("tasks").update({status:checked?"Selesai":"Belum mulai"}).eq("id",id);if(error)toast(error.message);render()}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
init();
