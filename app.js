// 1) Isi dua nilai ini dari Supabase Project Settings > API
const SUPABASE_URL = "https://gyeanktoxvprzpbhbqpp.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZWFua3RveHZwcnpwYmhicXBwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0OTg1NDIsImV4cCI6MjExMzA3NDU0Mn0.br9dbP0Pr9eJECZpvXGivKkEqkYuyY8R_hb0cxup4wM";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.startsWith("PASTE_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

let user=null, workspace=null, page="dashboard", authMode="login", rows={};
const $=id=>document.getElementById(id);
const rupiah=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n||0));
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalizeAssignee=value=>value==="Keduanya"?"Both":value||"Both";
function buildMapEmbedUrl(location,mapUrl){
 const link=String(mapUrl||"").trim();
 if(link){
  try{
   if(link.includes("google.com/maps/embed"))return link;
   const url=new URL(link);
   let query=url.searchParams.get("q")||url.searchParams.get("query")||url.searchParams.get("destination");
   if(!query){
    const coordinateMatch=url.href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if(coordinateMatch)query=`${coordinateMatch[1]},${coordinateMatch[2]}`;
   }
   if(!query){
    const segments=url.pathname.split("/").filter(Boolean);
    const placeIndex=segments.findIndex(part=>part==="place");
    const searchIndex=segments.findIndex(part=>part==="search");
    const dirIndex=segments.findIndex(part=>part==="dir");
    const contentIndex=placeIndex>=0?placeIndex+1:searchIndex>=0?searchIndex+1:dirIndex>=0?dirIndex+1:-1;
    if(contentIndex>=0)query=decodeURIComponent(segments.slice(contentIndex).join(" ").replace(/\+/g," ").trim());
   }
   if(query)return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
  }catch(_error){}
  if(link.includes("maps.app.goo.gl"))return "";
 }
 const cleanLocation=String(location||"").trim();
 if(cleanLocation)return `https://www.google.com/maps?q=${encodeURIComponent(cleanLocation)}&z=15&output=embed`;
 return "";
}
const tables={
 budget:{title:"Budget planner",label:"Anggaran",fields:[["name","Nama kebutuhan","text",true],["category","Kategori","text",true],["planned","Anggaran (Rp)","number",true],["actual","Realisasi (Rp)","number",false],["paid","Sudah dibayar","boolean",false],["due_date","Tanggal","date",false],["notes","Catatan","textarea",false]]},
 savings:{title:"Tabungan",label:"Setoran",fields:[["date","Tanggal","date",true],["contributor","Disetor oleh","text",true],["amount","Jumlah (Rp)","number",true],["notes","Catatan","text",false]]},
 vendors:{title:"Vendor",label:"Vendor",fields:[["name","Nama vendor","text",true],["category","Kategori","text",true],["contact","Kontak","text",false],["price","Harga deal (Rp)","number",false],["dp","DP (Rp)","number",false],["paid","Sudah dibayar (Rp)","number",false],["status","Status","select:Belum dihubungi,Diskusi,Booked,Selesai",false],["notes","Catatan","textarea",false]]},
 tasks:{title:"Checklist",label:"Tugas",fields:[["name","Nama tugas","text",true],["category","Tahap/kategori","text",false],["due_date","Deadline","date",false],["pic","Ditugaskan kepada","select:Jamal,Vira,Both",false],["status","Status","select:Belum mulai,Proses,Selesai",false],["notes","Catatan","textarea",false]]},
 guests:{title:"Daftar tamu",label:"Tamu",fields:[["name","Nama tamu","text",true],["side","Keluarga","select:Keluarga Jamal,Keluarga Vira,Teman,Lainnya",false],["count","Jumlah orang","number",false],["rsvp","Konfirmasi","select:Belum dikonfirmasi,Hadir,Tidak hadir",false],["notes","Catatan","text",false]]},
 timeline:{title:"Timeline acara",label:"Agenda",fields:[["date","Tanggal","date",true],["time","Jam","time",false],["name","Agenda","text",true],["location","Lokasi","text",false],["pic","PIC","text",false],["notes","Catatan","textarea",false]]},
 notes:{title:"Catatan & inspirasi",label:"Referensi",fields:[["name","Judul","text",true],["category","Kategori","text",false],["image_url","Link gambar","url",false],["image_file","Unggah gambar","file",false],["url","Link sosial/media","url",false],["notes","Isi catatan","textarea",false]]},
 seserahan:{title:"Seserahan",label:"Seserahan",fields:[["name","Nama item","text",true],["occasion","Antaran","select:Tunangan,Pernikahan",true],["category","Kategori","text",false],["quantity","Jumlah","number",false],["store_url","Link toko","url",false],["status","Status","select:Belum dibeli,Dibeli,Siap",false],["notes","Catatan","textarea",false]]}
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
async function renderSettings(){
 const [{data:settings,error:settingsError},{data:eventDates,error:eventError}]=await Promise.all([
  db.from("wedding_settings").select("*").eq("workspace_id",workspace.id).maybeSingle(),
  db.from("event_dates").select("*").eq("workspace_id",workspace.id).maybeSingle()
 ]);
 const settingsTableMissing=settingsError&&(settingsError.code==="PGRST205"||settingsError.message?.toLowerCase().includes("could not find the table"));
 if(settingsError&&!settingsTableMissing){/* keep page usable */ }
 if(eventError&&eventError.code!=="PGRST205"&&!eventError.message?.toLowerCase().includes("could not find")){toast(eventError.message)}
 let localSettings={};
 try{localSettings=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}")}catch(_error){localSettings={}}
 const s={...localSettings,...(settings||{})},e=eventDates||{};
 const weddingDate=e.wedding_date||s.wedding_date||"";
 const engagementDate=e.engagement_date||"";
 const engagementTime=s.engagement_time||"09:00";
 const weddingTime=s.wedding_time||"09:00";
 const mapLocation=s.location||"";
 const mapUrl=s.map_url||"";
 let previewUrl=buildMapEmbedUrl(mapLocation,mapUrl);
 $("pageContent").innerHTML=`<div class="settings-page"><div class="settings-header"><h3>Pengaturan</h3><p class="muted small">Profil, anggota, dan pembayaran.</p></div>
  <form id="settingsForm" class="settings-card">
   <h4>Profil wedding</h4>
   <div class="settings-grid">
    <label class="settings-field">Nama mempelai wanita<input name="bride_name" type="text" value="${escapeHtml(s.bride_name||"Vira Rachma Fadila")}" placeholder="Nama mempelai wanita"></label>
    <label class="settings-field">Nama mempelai pria<input name="groom_name" type="text" value="${escapeHtml(s.groom_name||"Jamaludin")}" placeholder="Nama mempelai pria"></label>
    <label class="settings-field">Tanggal tunangan<input name="engagement_date" type="date" value="${escapeHtml(engagementDate)}"></label>
    <label class="settings-field">Tanggal pernikahan<input name="wedding_date" type="date" value="${escapeHtml(weddingDate)}"></label>
    <label class="settings-field">Jam tunangan<input name="engagement_time" type="time" value="${escapeHtml(engagementTime)}"></label>
    <label class="settings-field">Jam pernikahan<input name="wedding_time" type="time" value="${escapeHtml(weddingTime)}"></label>
    <label class="settings-field settings-span">Lokasi acara (opsional)<input name="location" type="text" value="${escapeHtml(mapLocation)}" placeholder="Kuningan"></label>
    <label class="settings-field settings-span">Link Google Maps lokasi (opsional)<input name="map_url" type="url" value="${escapeHtml(mapUrl)}" placeholder="https://maps.google.com/..."></label>
    <label class="settings-field settings-span">Tagar pernikahan (opsional)<input name="hashtag" type="text" value="${escapeHtml(s.hashtag||"#JyaRakaWedding")}" placeholder="#JyaRakaWedding"></label>
    <label class="settings-field settings-span">Zona waktu acara<select name="time_zone"><option value="WIB" ${s.time_zone==="WIB"||!s.time_zone?"selected":""}>WIB - Jawa, Sumatra, Kalimantan Barat &amp; Tengah</option><option value="WITA" ${s.time_zone==="WITA"?"selected":""}>WITA - Sulawesi, Bali, Nusa Tenggara, Kalimantan Selatan &amp; Timur</option><option value="WIT" ${s.time_zone==="WIT"?"selected":""}>WIT - Maluku &amp; Papua</option></select></label>
    <label class="settings-field settings-span">Perkiraan jumlah tamu (opsional)<input name="guest_estimate" type="number" min="0" value="${escapeHtml(s.guest_estimate||"")}" placeholder="0"></label>
   </div>
   <button class="btn primary settings-submit" type="submit">Simpan</button>
   <div class="settings-map-block"><h4>Pratinjau peta lokasi undangan</h4><div class="settings-map">${previewUrl?`<iframe src="${escapeHtml(previewUrl)}" title="Peta lokasi acara" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`:`<div class="settings-map-empty">Tambahkan lokasi atau link Google Maps untuk melihat peta.</div>`}</div></div>
 </form></div>`;
 const mapContainer=$("settingsForm").querySelector(".settings-map");
 let mapUpdateTimer=null;
 const updateSettingsMap=()=>{
  const location=$("settingsForm").elements.location?.value||"";
  const mapUrlValue=$("settingsForm").elements.map_url?.value||"";
  clearTimeout(mapUpdateTimer);
  mapUpdateTimer=setTimeout(()=>{
   const url=buildMapEmbedUrl(location,mapUrlValue);
   mapContainer.innerHTML=url?`<iframe src="${escapeHtml(url)}" title="Peta lokasi acara" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`:`<div class="settings-map-empty">Tambahkan lokasi atau link Google Maps untuk melihat peta.</div>`;
  },300);
 };
 $("settingsForm").elements.location?.addEventListener("input",updateSettingsMap);
 $("settingsForm").elements.map_url?.addEventListener("input",updateSettingsMap);
 updateSettingsMap();
 $("settingsForm").onsubmit=async event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(event.currentTarget));
  values.guest_estimate=values.guest_estimate?Number(values.guest_estimate):null;
  values.engagement_date=values.engagement_date||null;
  values.wedding_date=values.wedding_date||null;
  values.workspace_id=workspace.id;
  const engagementDate=values.engagement_date;
  const weddingDate=values.wedding_date;
  delete values.engagement_date;
  values.wedding_date=weddingDate;
  localStorage.setItem(`weddingSettings:${workspace.id}`,JSON.stringify(values));
  const result=await db.from("wedding_settings").upsert(values,{onConflict:"workspace_id"});
  if(result.error){
   if(result.error.code==="PGRST205"||result.error.message?.toLowerCase().includes("could not find")){
    toast("Pengaturan disimpan di perangkat.");
   }else{
    toast(result.error.message);
    return;
   }
  }
  {
   const existing=await db.from("event_dates").select("id").eq("workspace_id",workspace.id).maybeSingle();
   const eventPayload={workspace_id:workspace.id,engagement_date:engagementDate,wedding_date:weddingDate};
   const eventResult=existing.data?await db.from("event_dates").update(eventPayload).eq("id",existing.data.id):await db.from("event_dates").insert(eventPayload);
   if(eventResult.error)return toast(eventResult.error.message);
  }
  toast("Pengaturan berhasil disimpan");
  await renderSettings();
 };
}
async function render(){
 if(!workspace)return;
 $("pageTitle").textContent=page==="dashboard"?"Dashboard":page==="settings"?"Pengaturan":page==="seserahan"?"Seserahan":tables[page]?.title;
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 const content=$("pageContent");
 if(page==="dashboard"){await renderDashboard();return}
 const def=tables[page];rows[page]=await getRows(page);
 if(page==="budget"){renderBudget(rows[page]);return}
 if(page==="tasks"){await renderTasks(rows[page]);return}
 if(page==="notes"){renderNotes(rows[page]);return}
 if(page==="seserahan"){renderSeserahan(rows[page]);return}
 if(page==="settings"){await renderSettings();return}
 const guestSummary=page==="guests"?renderGuestSummary(rows[page]):"";
 content.innerHTML=`<div class="panel"><div class="toolbar"><div><h3>${def.title}</h3><p class="muted small">Data tersimpan dan dibagikan dengan pasangan.</p></div><button class="btn primary" id="addRow">Tambah ${def.label}</button></div>${guestSummary}${renderTable(page,rows[page])}</div>`;
 $("addRow").onclick=()=>openForm(page);
 content.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openForm(page,rows[page].find(r=>r.id===b.dataset.edit)));
 content.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteRow(page,b.dataset.delete));
 content.querySelectorAll("[data-toggle]").forEach(b=>b.onchange=()=>toggleTask(b.dataset.toggle,b.checked));
}
function renderBudget(data){
 const planned=data.reduce((total,row)=>total+Number(row.planned||0),0);
 const actual=data.reduce((total,row)=>total+Number(row.actual||0),0);
 const remaining=Math.max(planned-actual,0);
 $("pageContent").innerHTML=`<div class="budget-page"><div class="budget-header page-header"><div><h3>Budget planner</h3><p class="muted small">Catat estimasi, realisasi, dan status pembayaran.</p></div><button class="btn primary" id="addBudget">+ Tambah anggaran</button></div><div class="grid budget-summary"><div class="stat"><div class="stat-label">Total budget</div><div class="stat-value">${rupiah(planned)}</div><div class="budget-progress"><span style="width:${planned?Math.min(100,actual/planned*100):0}%"></span></div></div><div class="stat"><div class="stat-label">Sisa estimasi</div><div class="stat-value">${rupiah(remaining)}</div><div class="small muted">Belum digunakan</div></div><div class="stat"><div class="stat-label">Aktual spent</div><div class="stat-value">${rupiah(actual)}</div><div class="small muted">${rupiah(Math.max(planned-actual,0))} tersisa</div></div></div><div class="budget-list">${data.length?data.map(row=>`<div class="budget-row"><div class="budget-name"><strong>${escapeHtml(row.name||"-")}</strong><span>${escapeHtml(row.category||"Tanpa kategori")}</span></div><div class="budget-amount"><div><small>Estimasi</small><b>${rupiah(row.planned)}</b></div><div><small>Aktual</small><b>${rupiah(row.actual)}</b></div></div><label class="paid-control" title="Sudah dibayar"><input type="checkbox" data-paid="${row.id}" ${row.paid?"checked":""}><span>Sudah dibayar</span></label><button class="icon-btn" data-edit-budget="${row.id}" title="Edit">✎</button><button class="icon-btn danger" data-delete-budget="${row.id}" title="Hapus">🗑</button></div>`).join(""):`<div class="empty">Belum ada anggaran.</div>`}</div></div>`;
 $("addBudget").onclick=()=>openForm("budget");
 $("pageContent").querySelectorAll("[data-edit-budget]").forEach(button=>button.onclick=()=>openForm("budget",data.find(row=>row.id===button.dataset.editBudget)));
 $("pageContent").querySelectorAll("[data-delete-budget]").forEach(button=>button.onclick=()=>deleteRow("budget",button.dataset.deleteBudget));
 $("pageContent").querySelectorAll("[data-paid]").forEach(input=>input.onchange=async()=>{const {error}=await db.from("budget").update({paid:input.checked}).eq("id",input.dataset.paid);if(error)return toast(error.message);toast(input.checked?"Ditandai sudah dibayar":"Status pembayaran diperbarui")});
}
let taskFilter="All";
let seserahanFilter="Tunangan";
async function getCategoryOrder(){
 const {data,error}=await db.from("task_category_order").select("name,sort_order").eq("workspace_id",workspace.id).order("sort_order",{ascending:true});
 if(error){toast(error.message);return[]}
 return data||[];
}
async function saveCategoryOrder(categories){
 const payload=categories.map((name,index)=>({workspace_id:workspace.id,name,sort_order:index}));
 const {error}=await db.from("task_category_order").upsert(payload,{onConflict:"workspace_id,name"});
 if(error)return toast(error.message);
 await renderTasks(rows.tasks||[]);
 toast("Urutan kategori disimpan");
}
function showCategoryOrder(categories){
 let list=[...categories];
 const renderOrder=()=>{
  $("dataForm").innerHTML=`<p class="muted small">Susun kategori dari atas ke bawah.</p><div class="category-order-list">${list.map((name,index)=>`<div class="category-order-row"><span>${escapeHtml(name)}</span><div><button type="button" class="icon-btn" data-category-up="${index}" title="Naik" ${index===0?"disabled":""}>↑</button><button type="button" class="icon-btn" data-category-down="${index}" title="Turun" ${index===list.length-1?"disabled":""}>↓</button></div></div>`).join("")}</div><button type="button" class="btn primary full" id="saveCategoryOrder">Simpan urutan</button>`;
  $("dataForm").querySelectorAll("[data-category-up]").forEach(button=>button.onclick=()=>{const index=Number(button.dataset.categoryUp);[list[index-1],list[index]]=[list[index],list[index-1]];renderOrder()});
  $("dataForm").querySelectorAll("[data-category-down]").forEach(button=>button.onclick=()=>{const index=Number(button.dataset.categoryDown);[list[index+1],list[index]]=[list[index],list[index+1]];renderOrder()});
  $("saveCategoryOrder").onclick=async()=>{await saveCategoryOrder(list);$("modal").classList.add("hidden")};
 };
 $("modalTitle").textContent="Urutan kategori";
 renderOrder();
 $("modal").classList.remove("hidden");
}
async function renderTasks(data){
 const filters=["All","Jamal","Vira","Both"];
 const filtered=data.filter(row=>taskFilter==="All"||normalizeAssignee(row.pic)===taskFilter||(taskFilter==="Both"&&normalizeAssignee(row.pic)==="Both"));
 const categoryRows=await getCategoryOrder();
 const existingCategories=[...new Set(filtered.map(row=>row.category||"Umum"))];
 const savedNames=categoryRows.map(row=>row.name).filter(name=>existingCategories.includes(name));
 const unknownCategories=existingCategories.filter(name=>!savedNames.includes(name)).sort((a,b)=>a.localeCompare(b,"id",{sensitivity:"base"}));
 const categoryOrder=[...savedNames,...unknownCategories];
 const sorted=[...filtered].sort((a,b)=>{
  if(!a.due_date&&!b.due_date)return 0;
  if(!a.due_date)return 1;
  if(!b.due_date)return -1;
  return a.due_date.localeCompare(b.due_date);
 });
 const grouped=sorted.reduce((groups,row)=>{
  const category=row.category||"Umum";
  if(!groups[category])groups[category]=[];
  groups[category].push(row);
  return groups;
 },{});
 const taskList=categoryOrder.length?categoryOrder.map(category=>{
 const rows=grouped[category]||[];
  const rowsMarkup=rows.map(row=>{const assignee=normalizeAssignee(row.pic);const assigneeLabel=assignee==="Both"?"Keduanya":assignee;const assigneeClass=assignee==="Jamal"?"jamal":assignee==="Vira"?"vira":"both";return `<div class="task-row ${row.status==="Selesai"?"done":""}"><input type="checkbox" data-task-toggle="${row.id}" ${row.status==="Selesai"?"checked":""}><span class="task-copy"><strong>${escapeHtml(row.name||"-")}</strong>${row.notes?`<p class="task-note">${escapeHtml(row.notes)}</p>`:""}<span><i class="task-assignee ${assigneeClass}">${escapeHtml(assigneeLabel)}</i>${row.due_date?`<i class="task-deadline">Deadline ${new Date(row.due_date+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})}</i>`:""}</span></span><button type="button" class="icon-btn" data-edit-task="${row.id}" title="Edit">✎</button><button type="button" class="icon-btn danger" data-delete-task="${row.id}" title="Hapus">🗑</button></div>`}).join("");
  return `<section class="task-category-group"><div class="task-category-heading"><h4>${escapeHtml(category)}</h4><span>${rows.length} tugas</span></div>${rowsMarkup}</section>`;
 }).join(""):`<div class="empty">Belum ada tugas untuk filter ini.</div>`;
 $("pageContent").innerHTML=`<div class="task-page"><div class="task-header page-header"><div><h3>Checklist</h3><p class="muted small">Kelola langkah persiapan bersama pasangan.</p></div><div class="task-header-actions"><button class="btn soft" id="setCategoryOrder">Atur urutan kategori</button><button class="btn primary" id="addTask">+ Tambah tugas</button></div></div><div class="task-filters">${filters.map(filter=>`<button class="${taskFilter===filter?"active":""}" data-task-filter="${filter}">${filter==="All"?"Semua":filter==="Jamal"?"Jamal":filter==="Vira"?"Vira":"Keduanya"}</button>`).join("")}</div><div class="task-list">${taskList}</div></div>`;
 $("addTask").onclick=()=>openForm("tasks");
 $("setCategoryOrder").onclick=()=>showCategoryOrder(categoryOrder);
 $("pageContent").querySelectorAll("[data-task-filter]").forEach(button=>button.onclick=()=>{taskFilter=button.dataset.taskFilter;renderTasks(data)});
 $("pageContent").querySelectorAll("[data-task-toggle]").forEach(input=>input.onchange=()=>toggleTask(input.dataset.taskToggle,input.checked));
 $("pageContent").querySelectorAll("[data-edit-task]").forEach(button=>button.onclick=()=>openForm("tasks",data.find(row=>row.id===button.dataset.editTask)));
 $("pageContent").querySelectorAll("[data-delete-task]").forEach(button=>button.onclick=()=>deleteRow("tasks",button.dataset.deleteTask));
}
function renderSeserahan(data){
 const filtered=data.filter(row=>row.occasion===seserahanFilter);
 const ready=filtered.filter(row=>row.status==="Siap").length;
 const bought=filtered.filter(row=>row.status==="Dibeli"||row.status==="Siap").length;
 const cardMarkup=filtered.length?filtered.map(row=>{
  const quantity=row.quantity?Number(row.quantity):1;
  const statusClass=row.status==="Siap"?"ready":row.status==="Dibeli"?"bought":"planned";
   const cardTop=`<div class="seserahan-card-top"><span class="seserahan-status ${statusClass}">${escapeHtml(row.status||"Belum dibeli")}</span><span class="seserahan-actions"><button type="button" data-edit-seserahan="${row.id}" title="Edit">✎</button><button type="button" data-delete-seserahan="${row.id}" title="Hapus">🗑</button></span></div>`;
   const cardBody=`<div class="seserahan-card-body"><div class="seserahan-icon">🎁</div><small>${escapeHtml(row.category||"Seserahan")}</small><strong>${escapeHtml(row.name||"Nama item")}</strong><p>${quantity} item${row.notes?` · ${escapeHtml(row.notes)}`:""}</p></div>`;
   return `<article class="seserahan-card">${cardTop}${row.store_url?`<a class="seserahan-link" href="${escapeHtml(row.store_url)}" target="_blank" rel="noopener noreferrer">${cardBody}</a>`:`<div>${cardBody}</div>`}</article>`;
 }).join(""):`<div class="seserahan-empty">Belum ada seserahan ${seserahanFilter.toLowerCase()}.</div>`;
 $("pageContent").innerHTML=`<div class="seserahan-page"><div class="seserahan-header page-header"><div><h3>Seserahan</h3><p class="muted small">Daftar antaran untuk hari tunangan dan pernikahan.</p></div><button class="btn primary" id="addSeserahan">+ Tambah item</button></div><div class="seserahan-filters"><button class="${seserahanFilter==="Tunangan"?"active":""}" data-seserahan-filter="Tunangan">Tunangan</button><button class="${seserahanFilter==="Pernikahan"?"active":""}" data-seserahan-filter="Pernikahan">Pernikahan</button></div><div class="seserahan-summary"><div class="stat"><div class="stat-label">Total item</div><div class="stat-value">${filtered.length}</div></div><div class="stat"><div class="stat-label">Sudah dibeli</div><div class="stat-value">${bought}</div></div><div class="stat"><div class="stat-label">Siap diberikan</div><div class="stat-value">${ready}</div></div></div><div class="seserahan-grid">${cardMarkup}</div></div>`;
 $("addSeserahan").onclick=()=>openForm("seserahan",null,{occasion:seserahanFilter});
 $("pageContent").querySelectorAll("[data-seserahan-filter]").forEach(button=>button.onclick=()=>{seserahanFilter=button.dataset.seserahanFilter;renderSeserahan(data)});
 $("pageContent").querySelectorAll("[data-edit-seserahan]").forEach(button=>button.onclick=()=>openForm("seserahan",data.find(row=>row.id===button.dataset.editSeserahan)));
 $("pageContent").querySelectorAll("[data-delete-seserahan]").forEach(button=>button.onclick=()=>deleteRow("seserahan",button.dataset.deleteSeserahan));
}
function renderNotes(data){
 $("pageContent").innerHTML=`<div class="moodboard-page"><div class="moodboard-header page-header"><div><h3>Catatan & inspirasi</h3><p class="muted small">Simpan warna, referensi, dan ide yang kalian sukai.</p></div><button class="btn primary" id="addNote">+ Tambah referensi</button></div><div class="moodboard-grid">${data.length?data.map(row=>{const image=escapeHtml(row.image_url||"");const link=escapeHtml(row.url||"");const imageMarkup=image?`<img src="${image}" alt="${escapeHtml(row.name||"Referensi")}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'moodboard-placeholder'}))">`:`<div class="moodboard-placeholder"></div>`;const media=link?`<a class="moodboard-image" href="${link}" target="_blank" rel="noopener noreferrer">${imageMarkup}</a>`:`<div class="moodboard-image">${imageMarkup}</div>`;return `<article class="moodboard-card">${media}<div class="moodboard-copy"><small>${escapeHtml(row.category||"Inspirasi")}</small><strong>${escapeHtml(row.name||"Tanpa judul")}</strong>${row.notes?`<p>${escapeHtml(row.notes)}</p>`:""}<span class="moodboard-actions"><button type="button" data-edit-note="${row.id}" title="Edit">✎</button><button type="button" data-delete-note="${row.id}" title="Hapus">🗑</button></span></div></article>`}).join(""):`<div class="empty">Belum ada referensi.</div>`}</div></div>`;
 $("addNote").onclick=()=>openForm("notes");
 $("pageContent").querySelectorAll("[data-edit-note]").forEach(button=>button.onclick=()=>openForm("notes",data.find(row=>row.id===button.dataset.editNote)));
 $("pageContent").querySelectorAll("[data-delete-note]").forEach(button=>button.onclick=()=>deleteRow("notes",button.dataset.deleteNote));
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
async function renderDashboard(){
 if(countdownTimer)clearInterval(countdownTimer);
 const [budget,savings,vendors,tasks,guests,eventResult]=await Promise.all([...["budget","savings","vendors","tasks","guests"].map(getRows),db.from("event_dates").select("*").eq("workspace_id",workspace.id).maybeSingle()]);
 if(eventResult.error){toast(eventResult.error.message);return}
 const eventDates=eventResult.data||{};
 const planned=budget.reduce((a,r)=>a+Number(r.planned||0),0),spent=budget.reduce((a,r)=>a+Number(r.actual||0),0),saved=savings.reduce((a,r)=>a+Number(r.amount||0),0),done=tasks.filter(r=>r.status==="Selesai").length;
 const guestCount=guests.reduce((total,r)=>total+guestCountForRow(r),0);
 const pct=tasks.length?Math.round(done/tasks.length*100):0;
 const upcomingTasks=tasks.filter(task=>task.due_date&&task.status!=="Selesai").sort((a,b)=>a.due_date.localeCompare(b.due_date)).slice(0,5);
 const upcomingMarkup=upcomingTasks.length?upcomingTasks.map(task=>{
  const deadline=new Date(task.due_date+"T00:00:00");
  const today=new Date();today.setHours(0,0,0,0);
  const diff=Math.ceil((deadline-today)/86400000);
  const status=diff<0?{label:`${Math.abs(diff)} hari terlambat`,className:"overdue"}:diff===0?{label:"Deadline hari ini",className:"today"}:{label:`${diff} hari lagi`,className:"upcoming"};
  const assignee=normalizeAssignee(task.pic);
  const assigneeLabel=assignee==="Both"?"Keduanya":assignee;
  const assigneeClass=assignee==="Jamal"?"jamal":assignee==="Vira"?"vira":"both";
  return `<button class="deadline-row" onclick="page='tasks';render()"><span class="deadline-date ${status.className}"><strong>${deadline.toLocaleDateString("id-ID",{day:"2-digit"})}</strong><small>${deadline.toLocaleDateString("id-ID",{month:"short"}).toUpperCase()}</small></span><span class="deadline-info"><strong>${escapeHtml(task.name||"-")}</strong><span>${escapeHtml(task.category||"Umum")}<b class="deadline-status ${status.className}">${status.label}</b></span></span><span class="task-assignee ${assigneeClass}">${escapeHtml(assigneeLabel)}</span></button>`;
 }).join(""):`<div class="deadline-empty">Tidak ada deadline mendatang.</div>`;
 $("pageContent").innerHTML=`<div class="countdown-heading"><div><p class="eyebrow">COUNTDOWN TO VIRA &amp; JAMAL'S SPECIAL DAYS</p><h3>Menuju hari istimewa Vira &amp; Jamal</h3><p class="muted small">Setiap hari adalah satu langkah menuju cerita baru.</p></div></div><div class="grid countdown-grid"><div class="countdown-card engagement"><div class="countdown-title">Hari Tunangan</div>${countdownMarkup(eventDates.engagement_date,"tunangan","engagement")}</div><div class="countdown-card wedding"><div class="countdown-title">Hari Pernikahan</div>${countdownMarkup(eventDates.wedding_date,"pernikahan","wedding")}</div></div>
 <div class="grid stats"><div class="stat"><div class="stat-label">Total anggaran</div><div class="stat-value">${rupiah(planned)}</div><div class="small muted">Rencana biaya</div></div><div class="stat"><div class="stat-label">Pengeluaran</div><div class="stat-value">${rupiah(spent)}</div><div class="small muted">Realisasi biaya</div></div><div class="stat"><div class="stat-label">Total tabungan</div><div class="stat-value">${rupiah(saved)}</div><div class="small muted">Akumulasi setoran</div></div><div class="stat"><div class="stat-label">Estimasi tamu</div><div class="stat-value">${guestCount}</div><div class="small muted">Orang</div></div></div>
 <div class="grid two-col"><div class="panel"><div class="section-head"><h3>Progress persiapan</h3><span class="pill">${pct}% selesai</span></div><div class="progress"><span style="width:${pct}%"></span></div><p class="muted small">${done} dari ${tasks.length} tugas telah diselesaikan.</p></div><div class="panel"><div class="section-head"><h3>Ringkasan budget</h3><span class="pill pink">Keuangan</span></div><p class="muted small">Realisasi dibandingkan anggaran.</p><h3>${rupiah(Math.max(planned-spent,0))}</h3><p class="muted small">Sisa anggaran berdasarkan data saat ini.</p><div class="progress"><span style="width:${planned?Math.min(100,spent/planned*100):0}%"></span></div></div></div>
 <div class="panel upcoming-deadlines"><div class="section-head"><div><h3>Upcoming deadlines</h3><p class="muted small">Deadline checklist yang perlu dipantau.</p></div><button class="btn soft" onclick="page='tasks';render()">Lihat checklist</button></div><div class="deadline-list">${upcomingMarkup}</div></div>
 <div class="panel" style="margin-top:16px"><div class="section-head"><h3>Mulai dari sini</h3></div><div class="grid stats"><button class="btn soft" onclick="page='budget';render()">Atur budget</button><button class="btn soft" onclick="page='vendors';render()">Tambah vendor</button><button class="btn soft" onclick="page='tasks';render()">Buat checklist</button><button class="btn soft" onclick="page='savings';render()">Catat tabungan</button></div></div>`;
 updateCountdowns();countdownTimer=setInterval(updateCountdowns,1000);
}
function openForm(key,row=null,initialValues=null){
 const def=tables[key];$("modalTitle").textContent=(row?"Edit ":"Tambah ")+def.label;
 $("dataForm").innerHTML=def.fields.map(([name,label,type,required])=>{const currentValue=row?.[name]??initialValues?.[name];const selectedValue=name==="side"&&row?guestSideLabel(row[name]):name==="pic"&&row?normalizeAssignee(row[name]):currentValue;let input=type.startsWith("select:")?`<select name="${name}">${type.slice(7).split(",").map(v=>{const optionLabel=name==="pic"&&v==="Both"?"Keduanya":v;return `<option value="${v}" ${selectedValue===v?"selected":""}>${optionLabel}</option>`}).join("")}</select>`:type==="textarea"?`<textarea name="${name}">${escapeHtml(row?.[name]||"")}</textarea>`:type==="boolean"?`<label class="boolean-field"><input name="${name}" type="checkbox" ${row?.[name]?"checked":""}><span>${label}</span></label>`:type==="file"?`<input name="${name}" type="file" accept="image/jpeg,image/png,image/webp,image/gif">`:`<input name="${name}" type="${type}" value="${escapeHtml(row?.[name]??"")}" ${required?"required":""} ${type==="number"?'min="0"':''}>`;return type==="boolean"?input:`<label class="field">${label}${input}</label>`}).join("")+(key==="notes"&&row?.image_url?`<div class="upload-preview"><img src="${escapeHtml(row.image_url)}" alt="Pratinjau gambar"></div>`:"")+`<button class="btn primary full" type="submit">Simpan</button>`;
 $("modal").classList.remove("hidden");
 if(key==="notes"){
  const fileInput=$("dataForm").elements.image_file;
  fileInput.onchange=()=>{const file=fileInput.files[0];if(!file)return;const preview=$("dataForm").querySelector(".upload-preview")||document.createElement("div");preview.className="upload-preview";preview.innerHTML=`<img alt="Pratinjau gambar">`;if(!preview.parentNode)$("dataForm").insertBefore(preview,$("dataForm").querySelector("button"));preview.querySelector("img").src=URL.createObjectURL(file)};
 }
 $("dataForm").onsubmit=async e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(e.target));def.fields.filter(([, ,type])=>type==="boolean").forEach(([name])=>obj[name]=$("dataForm").elements[name].checked);delete obj.image_file; for(const k of Object.keys(obj))if(["planned","actual","amount","price","dp","paid","count","quantity"].includes(k)&&typeof obj[k]!=="boolean")obj[k]=Number(obj[k]||0);obj.workspace_id=workspace.id;
 if(key==="notes"){
  const file=$("dataForm").elements.image_file?.files[0];
  if(file){
   if(file.size>5242880)return toast("Ukuran gambar maksimal 5 MB");
   const safeName=file.name.replace(/[^a-zA-Z0-9.-]/g,"-");
   const path=`${workspace.id}/${Date.now()}-${safeName}`;
   const upload=await db.storage.from("wedding-assets").upload(path,file,{cacheControl:"3600",upsert:false});
   if(upload.error)return toast("Gagal unggah gambar: "+upload.error.message);
   obj.image_url=db.storage.from("wedding-assets").getPublicUrl(path).data.publicUrl;
  }else if(!obj.image_url&&row?.image_url){obj.image_url=row.image_url}
 }
 const result=row?await db.from(key).update(obj).eq("id",row.id):await db.from(key).insert(obj);if(result.error)return toast(result.error.message);$("modal").classList.add("hidden");toast("Data berhasil disimpan");render()};
}
async function deleteRow(key,id){if(!confirm("Hapus data ini?"))return;const {error}=await db.from(key).delete().eq("id",id);if(error)return toast(error.message);toast("Data dihapus");render()}
async function toggleTask(id,checked){const {error}=await db.from("tasks").update({status:checked?"Selesai":"Belum mulai"}).eq("id",id);if(error)toast(error.message);render()}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
init();
