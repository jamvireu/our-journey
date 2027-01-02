// 1) Isi dua nilai ini dari Supabase Project Settings > API
const SUPABASE_URL = "https://gyeanktoxvprzpbhbqpp.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZWFua3RveHZwcnpwYmhicXBwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0OTg1NDIsImV4cCI6MjExMzA3NDU0Mn0.br9dbP0Pr9eJECZpvXGivKkEqkYuyY8R_hb0cxup4wM";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.startsWith("PASTE_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY,{
 auth:{
  flowType:"pkce",
  persistSession:true,
  autoRefreshToken:true,
  detectSessionInUrl:true
 }
}) : null;

let user=null, workspace=null, page="dashboard", authMode="login", rows={};
let dashboardMusicAudio=null,dashboardMusicUrl="";
let dashboardMusicCollapseTimer=null;
let deferredInstallPrompt=null;
let roleGateActive=false;
let weddingNotifications=[];
let notificationFilter="all";
let activeWeddingProfile={role:"",bride:"",groom:""};
let notificationPollTimer=null;
let notificationBroadcastChannel=null;
let recentActivities=[];
const $=id=>document.getElementById(id);
const themeFonts={
 ivory:{serif:"'Playfair Display',Georgia,serif",sans:"'Inter',ui-sans-serif,system-ui,sans-serif"},
 sage:{serif:"'Cormorant Garamond',Georgia,serif",sans:"'Inter',ui-sans-serif,system-ui,sans-serif"},
 rose:{serif:"'DM Serif Display',Georgia,serif",sans:"'Inter',ui-sans-serif,system-ui,sans-serif"}
};
function applyWeddingTheme(theme){
 const normalized=["ivory","sage","rose"].includes(theme)?theme:"ivory";
 document.documentElement.dataset.theme=normalized;
 const fonts=themeFonts[normalized];
 document.documentElement.style.setProperty("--serif",fonts.serif);
 document.documentElement.style.setProperty("--sans",fonts.sans);
}
const rupiah=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n||0));
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalizeAssignee=value=>value==="Keduanya"?"Both":value||"Both";
function activeRoleKey(){
 if(activeWeddingProfile.role==="wanita")return "bride";
 if(activeWeddingProfile.role==="pria")return "groom";
 return "";
}
function activeRoleName(){
 return activeRoleKey()==="bride"?activeWeddingProfile.bride:activeRoleKey()==="groom"?activeWeddingProfile.groom:"";
}
function legacyRoleName(value){
 if(value==="Jamal"||value==="pria"||value==="groom")return activeWeddingProfile.groom||"Jamal";
 if(value==="Vira"||value==="wanita"||value==="bride")return activeWeddingProfile.bride||"Vira";
 if(value==="Both"||value==="Keduanya")return "Keduanya";
 return value||"";
}
function brideRoleKey(name){
 if(!name)return "";
 if(activeWeddingProfile.bride&&name===activeWeddingProfile.bride)return "bride";
 if(name==="Vira"||name==="Vira Rachma Fadila")return "bride";
 return "";
}
function groomRoleKey(name){
 if(!name)return "";
 if(activeWeddingProfile.groom&&name===activeWeddingProfile.groom)return "groom";
 if(name==="Jamal"||name==="Jamaludin")return "groom";
 return "";
}
const generateShortCode=()=>Array.from(crypto.getRandomValues(new Uint32Array(2)),value=>value.toString(36)).join("").replace(/[^a-zA-Z0-9]/g,"").slice(0,6).toUpperCase();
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
 guests:{title:"Daftar tamu",label:"Tamu",fields:[["name","Nama tamu","text",true],["side","Tamu dari","select:Jamal,Vira",true],["category","Kategori","select:Keluarga,Teman,Kantor,Tetangga,Lain-lain",true],["event_type","Jenis undangan","select:Tunangan,Pernikahan",true],["whatsapp","Nomor WhatsApp","tel",false],["count","Jumlah orang","number",false],["rsvp","Konfirmasi","select:Belum dikonfirmasi,Hadir,Tidak hadir",false],["notes","Ucapan & doa / Catatan","textarea",false]]},
 timeline:{title:"Timeline acara",label:"Agenda",fields:[["date","Tanggal","date",true],["time","Jam","time",false],["name","Agenda","text",true],["location","Lokasi","text",false],["pic","PIC","text",false],["notes","Catatan","textarea",false]]},
 notes:{title:"Catatan & inspirasi",label:"Referensi",fields:[["name","Judul","text",true],["category","Kategori","text",false],["image_url","Link gambar","url",false],["image_file","Unggah gambar","file",false],["url","Link sosial/media","url",false],["notes","Isi catatan","textarea",false]]},
 gallery:{title:"Galeri",label:"Foto",fields:[["date","Tanggal","date",true],["name","Nama tempat","text",true],["image_file","Unggah foto","file",false],["image_url","Link foto","hidden",false]]},
 seserahan:{title:"Seserahan",label:"Seserahan",fields:[["name","Nama item","text",true],["occasion","Antaran","select:Tunangan,Pernikahan",true],["category","Kategori","text",false],["quantity","Jumlah","number",false],["store_url","Link toko","url",false],["status","Status","select:Belum dibeli,Dibeli,Siap",false],["notes","Catatan","textarea",false]]},
 "marriage-docs":{title:"Berkas Nikah",label:"Berkas"}
};
async function init(){
 $("configNotice").classList.toggle("hidden",configured);
 if(!configured){$("authSubmit").disabled=true;$("authMessage").textContent="Setup Supabase diperlukan sebelum login.";return}
 try{
  const {data:{session},error}=await db.auth.getSession();
  if(error)throw error;
  if(session){user=session.user;await enterApp()}
 }catch(error){
  console.error("Gagal memulihkan sesi:",error);
  $("authMessage").textContent="Sesi tidak dapat dipulihkan. Coba masuk kembali.";
 }
 db.auth.onAuthStateChange(async(_event,session)=>{if(session&&!user){user=session.user;await enterApp()}else if(!session&&user){roleGateActive=false;$("modal").classList.add("hidden");$("modalClose").classList.remove("hidden");stopDashboardMusic();user=null;closeMobileSidebar();$("app").classList.add("hidden");$("authScreen").classList.remove("hidden");$("mobileBottomNav").classList.add("hidden")}});
}
$("toggleAuth").onclick=()=>{
 authMode=authMode==="login"?"signup":"login";
 $("authSubmit").textContent=authMode==="login"?"Masuk":"Buat akun";
 $("toggleAuth").textContent=authMode==="login"?"Daftar gratis":"Masuk";
 $("authFooterText").textContent=authMode==="login"?"Belum punya akun?":"Sudah punya akun?";
 $("forgotPasswordBtn").classList.toggle("hidden",authMode==="signup");
 $("googleAuthLabel").textContent=authMode==="login"?"Masuk dengan Google":"Daftar dengan Google";
};
$("authForm").onsubmit=async e=>{e.preventDefault();const email=$("email").value,password=$("password").value;$("authMessage").textContent="Memproses...";
 const result=authMode==="login"?await db.auth.signInWithPassword({email,password}):await db.auth.signUp({email,password});
 if(result.error){$("authMessage").textContent=result.error.message;return}
 if(authMode==="signup"&&!result.data.session){$("authMessage").textContent="Cek email untuk konfirmasi akun, lalu masuk."}else if(result.data.user){user=result.data.user;await enterApp()}
};
$("googleAuthBtn").onclick=async()=>{
 $("authMessage").textContent="Fitur masuk dan daftar dengan Google sedang dikembangkan.";
};
$("forgotPasswordBtn").onclick=async()=>{
 const email=$("email").value.trim();
 if(!email){
  $("authMessage").textContent="Masukkan email terlebih dahulu.";
  $("email").focus();
  return;
 }
 const redirectTo=`${window.location.origin}${window.location.pathname}`;
 const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo});
 $("authMessage").textContent=error?error.message:"Tautan reset password telah dikirim ke email.";
};
$("logout").onclick=()=>{
 closeMobileSidebar();
 stopDashboardMusic();
 db.auth.signOut();
};
$("nav").onclick=e=>{const b=e.target.closest("[data-page]");if(b){page=b.dataset.page;render()}};
$("mobileBottomNav").onclick=e=>{
 const b=e.target.closest("[data-page]");
 if(!b)return;
 closeMobileSidebar();
 page=b.dataset.page;
 $("mobileBottomNav").querySelectorAll("[data-page]").forEach(item=>item.classList.toggle("active",item===b));
 render();
};
const closeMobileSidebar=()=>{
 document.querySelector(".sidebar")?.classList.remove("mobile-open");
 $("mobileSidebarBackdrop")?.classList.remove("show");
 $("mobileMenuSheet")?.classList.remove("open");
 $("mobileMenuSheet")?.setAttribute("aria-hidden","true");
 $("mobileBottomNav")?.classList.remove("sheet-open");
 if($("mobileMenuFooterBtn")){
  $("mobileMenuFooterBtn").innerHTML=`<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>Menu</span>`;
  $("mobileMenuFooterBtn").setAttribute("aria-label","Buka menu");
 }
 $("mobileBottomNav")?.querySelectorAll("[data-page]").forEach(item=>item.classList.toggle("active",item.dataset.page===page));
 document.body.classList.remove("mobile-menu-open");
 if(document.body.dataset.sheetScrollY){
  const scrollY=Number(document.body.dataset.sheetScrollY);
  document.body.style.position="";
  document.body.style.top="";
  document.body.style.width="";
  delete document.body.dataset.sheetScrollY;
  window.scrollTo(0,scrollY);
 }
};
$("mobileMenuFooterBtn").onclick=()=>{
 const sheet=$("mobileMenuSheet");
 if(sheet?.classList.contains("open")){
  closeMobileSidebar();
  return;
 }
 const open=sheet?.classList.toggle("open");
 $("mobileSidebarBackdrop")?.classList.toggle("show",!!open);
 document.body.classList.toggle("mobile-menu-open",!!open);
 sheet?.setAttribute("aria-hidden",open?"false":"true");
 $("mobileBottomNav")?.classList.toggle("sheet-open",!!open);
 $("mobileBottomNav")?.querySelectorAll("button").forEach(item=>item.classList.remove("active"));
 if(open){
  document.body.dataset.sheetScrollY=String(window.scrollY);
  document.body.style.position="fixed";
  document.body.style.top=`-${window.scrollY}px`;
  document.body.style.width="100%";
  $("mobileMenuFooterBtn").innerHTML=`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg><span>Tutup</span>`;
  $("mobileMenuFooterBtn").setAttribute("aria-label","Tutup menu");
 }
};
$("mobileSidebarBackdrop").onclick=closeMobileSidebar;
$("mobileMenuDashboardBtn").onclick=()=>{
 page="dashboard";
 closeMobileSidebar();
 render();
};
document.querySelectorAll("[data-mobile-page]").forEach(button=>{
 button.onclick=()=>{
  page=button.dataset.mobilePage;
  closeMobileSidebar();
  render();
 };
});
$("nav").addEventListener("click",closeMobileSidebar);
document.addEventListener("keydown",event=>{
 if(event.key==="Escape"){
  if(roleGateActive)return;
  closeMobileSidebar();
 }
});
$("notificationBell").onclick=()=>{
 if($("notificationPanel").classList.contains("open"))closeNotificationPanel();
 else openNotificationPanel();
};
$("notificationBackdrop").onclick=closeNotificationPanel;
$("markAllReadBtn").onclick=()=>{
 markAllNotificationsRead();
 renderNotifications();
 document.querySelectorAll("[data-menu-badge]").forEach(badge=>badge.classList.add("hidden"));
};
document.querySelectorAll("[data-notification-filter]").forEach(button=>{
 button.onclick=()=>{
  notificationFilter=button.dataset.notificationFilter;
  document.querySelectorAll("[data-notification-filter]").forEach(item=>item.classList.toggle("active",item===button));
  renderNotifications();
 };
});
$("notificationPushBtn").onclick=async()=>{
 if(!("Notification" in window)){toast("Pengingat PWA belum didukung browser ini.");return}
 const permission=await Notification.requestPermission();
 if(permission==="granted"){
  $("notificationPushBtn").querySelector("b").textContent="Aktif";
  toast("Pengingat PWA diaktifkan.");
  if(weddingNotifications.length)new Notification("Pengingat wedding",{
   body:weddingNotifications[0].message,
   icon:"icon-192.png"
  });
 }else{
  toast("Izin pengingat belum diberikan.");
 }
};
$("modalClose").onclick=()=>{
 if(roleGateActive)return;
 $("modal").classList.add("hidden");
};
$("mobileLogoutBtn").onclick=()=>{
 closeMobileSidebar();
 stopDashboardMusic();
 db.auth.signOut();
};
$("mobileInstallBtn").onclick=async()=>{
 if(!deferredInstallPrompt){
  toast("Gunakan menu browser untuk menambahkan ke layar utama.");
  return;
 }
 deferredInstallPrompt.prompt();
 await deferredInstallPrompt.userChoice;
 deferredInstallPrompt=null;
};
window.addEventListener("beforeinstallprompt",event=>{
 event.preventDefault();
 deferredInstallPrompt=event;
});
function notificationTime(value){
 if(!value)return "Baru saja";
 const date=new Date(value);
 if(Number.isNaN(date.getTime()))return "Baru saja";
 const diff=Math.max(0,Date.now()-date.getTime());
 const minutes=Math.floor(diff/60000);
 if(minutes<1)return "Baru saja";
 if(minutes<60)return `${minutes} menit lalu`;
 const hours=Math.floor(minutes/60);
 if(hours<24)return `${hours} jam lalu`;
 const days=Math.floor(hours/24);
 return `${days} hari lalu`;
}
function notificationStorageKey(){
 return `weddingNotifications:${workspace?.id||"none"}:${user?.id||"none"}`;
}
function notificationSignature(){
 return weddingNotifications.map(item=>`${item.id}:${item.title}:${item.message}`).sort().join("|");
}
function readNotificationIds(){
 try{return new Set(JSON.parse(localStorage.getItem(notificationStorageKey())||"[]"))}catch(_error){return new Set()}
}
function saveNotificationIds(){
 localStorage.setItem(notificationStorageKey(),JSON.stringify([...readNotificationIds()]));
}
function notificationUnread(item){
 const seenSignature=localStorage.getItem(`${notificationStorageKey()}:signature`)||"";
 const currentSignature=notificationSignature();
 return seenSignature!==currentSignature&&!readNotificationIds().has(item.id);
}
function markAllNotificationsRead(){
 if(!workspace)return;
 localStorage.setItem(notificationStorageKey(),JSON.stringify(weddingNotifications.map(item=>item.id)));
 localStorage.setItem(`${notificationStorageKey()}:signature`,notificationSignature());
 $("notificationDot")?.classList.add("hidden");
 document.querySelectorAll("[data-menu-badge]").forEach(badge=>badge.classList.add("hidden"));
}
function recentActivityKey(){
 return `recentActivity:${workspace?.id||"none"}`;
}
function activityRoleName(){
 return activeWeddingProfile.role==="wanita"
  ?activeWeddingProfile.bride
  :activeWeddingProfile.role==="pria"
   ?activeWeddingProfile.groom
   :"Pasangan";
}
function formatActivityTime(value){
 const date=new Date(value);
 if(Number.isNaN(date.getTime()))return "";
 return date.toLocaleString("id-ID",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
}
function compactRecentActivities(items){
 const compacted=[];
 const seen=new Map();
 [...(items||[])].sort((a,b)=>new Date(b.time||0)-new Date(a.time||0)).forEach(item=>{
  let group="other";
  if(String(item.label||"").toLowerCase().includes("rsvp"))group="rsvp";
  else if(String(item.label||"").toLowerCase().includes("tamu"))group="tamu";
  else if(String(item.label||"").toLowerCase().includes("checklist"))group="checklist";
  else if(String(item.label||"").toLowerCase().includes("vendor"))group="vendor";
  else if(String(item.label||"").toLowerCase().includes("budget"))group="budget";
  else if(String(item.label||"").toLowerCase().includes("tabungan"))group="tabungan";
  const role=String(item.role||"Pasangan");
  const key=`${role}:${group}`;
  if(seen.has(key))return;
  seen.set(key,true);
  compacted.push(item);
 });
 return compacted.slice(0,10);
}
function loadRecentActivities(){
 try{recentActivities=JSON.parse(localStorage.getItem(recentActivityKey())||"[]")}catch(_error){recentActivities=[]}
 recentActivities=compactRecentActivities(recentActivities).slice(0,10);
 localStorage.setItem(recentActivityKey(),JSON.stringify(recentActivities));
 return recentActivities;
}
function recordRecentActivity(action,label){
 if(!workspace)return;
 const item={
  id:`${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
  role:activityRoleName(),
  action,
  label,
  time:new Date().toISOString()
 };
 loadRecentActivities();
 recentActivities=compactRecentActivities([item,...recentActivities]).slice(0,10);
 localStorage.setItem(recentActivityKey(),JSON.stringify(recentActivities));
 renderRecentActivities();
 db?.from("activity_logs").insert({
  workspace_id:workspace.id,
  role_name:item.role,
  action:item.action,
  label:item.label
 }).then(()=>{});
}
function activityMarkup(items){
 return items.length
  ?items.map(item=>`<article class="recent-activity-item"><strong>${escapeHtml(item.role)} ${escapeHtml(item.action)} ${escapeHtml(item.label)}</strong><time>${escapeHtml(formatActivityTime(item.time))}</time></article>`).join("")
  :`<div class="notification-empty">Belum ada aktivitas terbaru.</div>`;
}
function renderRecentActivitiesIntoList(){
 loadRecentActivities();
 $("notificationList").innerHTML=activityMarkup(recentActivities);
 if(workspace&&configured){
  db.from("activity_logs").select("role_name,action,label,created_at").eq("workspace_id",workspace.id).order("created_at",{ascending:false}).limit(50).then(({data,error})=>{
   if(error||!data)return;
   const dbItems=data.map(item=>({role:item.role_name||"Pasangan",action:item.action||"updated",label:item.label||"",time:item.created_at}));
   const merged=compactRecentActivities([...recentActivities,...dbItems]).slice(0,10);
   recentActivities=merged;
   localStorage.setItem(recentActivityKey(),JSON.stringify(merged));
   if(notificationFilter==="activity")$("notificationList").innerHTML=activityMarkup(merged);
   const keepLabels=new Set(merged.map(item=>`${item.role}|${item.action}|${item.label}|${item.time}`));
   const staleIds=data.filter(item=>{
    const key=`${item.role_name||"Pasangan"}|${item.action||"updated"}|${item.label||""}|${item.created_at}`;
    return !keepLabels.has(key);
   }).map(item=>item.id).filter(Boolean);
   if(staleIds.length)db.from("activity_logs").delete().in("id",staleIds);
  });
 }
}
function renderRecentActivities(){
 loadRecentActivities();
 if(notificationFilter==="activity")renderRecentActivitiesIntoList();
}
function notifyWeddingDataChanged(){
 const timestamp=String(Date.now());
 localStorage.setItem("wedding-rsvp:last-change",timestamp);
 if(workspace)localStorage.setItem(`wedding-rsvp:${workspace.id}`,timestamp);
 if("BroadcastChannel" in window){
  try{
   const channel=new BroadcastChannel(`wedding-rsvp:${workspace?.id||"none"}`);
   channel.postMessage({type:"data-changed",timestamp});
   channel.close();
  }catch(_error){}
 }
 refreshNotifications();
}
let notificationRealtimeChannel=null;
function setupNotificationRealtime(){
 if(!workspace)return;
 if(configured&&!notificationRealtimeChannel){
  notificationRealtimeChannel=db.channel(`wedding-notifications:${workspace.id}`)
   .on("postgres_changes",{event:"*",schema:"public",table:"guests",filter:`workspace_id=eq.${workspace.id}`},()=>refreshNotifications())
   .on("postgres_changes",{event:"*",schema:"public",table:"tasks",filter:`workspace_id=eq.${workspace.id}`},()=>refreshNotifications())
   .on("postgres_changes",{event:"*",schema:"public",table:"vendors",filter:`workspace_id=eq.${workspace.id}`},()=>refreshNotifications())
   .on("postgres_changes",{event:"*",schema:"public",table:"budget",filter:`workspace_id=eq.${workspace.id}`},()=>refreshNotifications())
   .on("postgres_changes",{event:"*",schema:"public",table:"activity_logs",filter:`workspace_id=eq.${workspace.id}`},()=>renderRecentActivities())
   .subscribe();
 }
 if(notificationPollTimer)clearInterval(notificationPollTimer);
 notificationPollTimer=setInterval(()=>{if(document.visibilityState==="visible")refreshNotifications()},10000);
 if("BroadcastChannel" in window){
  if(notificationBroadcastChannel)notificationBroadcastChannel.close();
  notificationBroadcastChannel=new BroadcastChannel(`wedding-rsvp:${workspace.id}`);
  notificationBroadcastChannel.onmessage=()=>refreshNotifications();
 }
 document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible")refreshNotifications();
 });
 window.addEventListener("storage",event=>{
  if(event.key===`wedding-rsvp:${workspace.id}`)refreshNotifications();
 });
}
function closeNotificationPanel(){
 $("notificationPanel")?.classList.remove("open");
 $("notificationBackdrop")?.classList.remove("show");
 $("notificationPanel")?.setAttribute("aria-hidden","true");
}
function openNotificationPanel(){
 closeMobileSidebar();
 markAllNotificationsRead();
 renderNotifications();
 renderRecentActivities();
 $("notificationPanel")?.classList.add("open");
 $("notificationBackdrop")?.classList.add("show");
 $("notificationPanel")?.setAttribute("aria-hidden","false");
}
function renderNotifications(){
 const readIds=readNotificationIds();
 if(notificationFilter==="activity"){
  $("notificationList").classList.add("activity-mode");
  renderRecentActivitiesIntoList();
  return;
 }
 $("notificationList").classList.remove("activity-mode");
 const visible=weddingNotifications.filter(item=>notificationFilter==="all"||!readIds.has(item.id));
 $("notificationList").innerHTML=visible.length?visible.map(item=>{
  const unread=!readIds.has(item.id);
  return `<button type="button" class="notification-card ${unread?"unread":""}" data-notification-id="${escapeHtml(item.id)}" data-notification-page="${escapeHtml(item.page)}">
   <span class="notification-icon ${escapeHtml(item.category)}">${item.icon}</span>
   <span class="notification-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.message)}</small></span>
   <span class="notification-meta">${unread?'<i class="notification-unread-dot"></i>':""}<time>${escapeHtml(notificationTime(item.time))}</time></span>
  </button>`;
 }).join(""):`<div class="notification-empty">Belum ada notifikasi untuk saat ini.</div>`;
 $("notificationList").querySelectorAll("[data-notification-id]").forEach(button=>{
  button.onclick=()=>{
   const ids=readNotificationIds();
   ids.add(button.dataset.notificationId);
   localStorage.setItem(notificationStorageKey(),JSON.stringify([...ids]));
   closeNotificationPanel();
   page=button.dataset.notificationPage;
   render();
  };
 });
}
async function refreshNotifications(){
 if(!workspace||!user)return;
 const role=localStorage.getItem(`weddingRole:${workspace.id}`)||"";
 const [guests,tasks,vendors,budget]=await Promise.all([
  getRows("guests"),
  getRows("tasks"),
  getRows("vendors"),
  getRows("budget")
 ]);
 const now=new Date();
 const items=[];
 const roleGuests=guests.filter(row=>{
  if(!role||role==="both")return true;
  const side=normalizeGuestSide(row.side);
  if(role==="wanita")return side===activeWeddingProfile.bride;
  if(role==="pria")return side===activeWeddingProfile.groom;
  return true;
 });
 const attending=roleGuests.filter(row=>row.rsvp==="Hadir").reduce((total,row)=>total+guestCountForRow(row),0);
 const pending=roleGuests.filter(row=>!row.rsvp||row.rsvp==="Belum dikonfirmasi").reduce((total,row)=>total+guestCountForRow(row),0);
 if(attending){
  items.push({id:`rsvp-attending:${attending}`,category:"rsvp",icon:"♡",title:`${attending} tamu konfirmasi hadir`,message:"RSVP terbaru sudah masuk.",page:"guests",time:guests.find(row=>row.rsvp==="Hadir")?.created_at||now.toISOString()});
 }
 if(pending){
  items.push({id:`rsvp-pending:${pending}`,category:"guest",icon:"○",title:`${pending} tamu belum menjawab`,message:"Tinjau daftar konfirmasi tamu.",page:"guests",time:now.toISOString()});
 }
 const roleTasks=tasks.filter(task=>{
  if(!role)return true;
  const pic=normalizeAssignee(task.pic);
  if(pic==="Both")return true;
  if(role==="wanita")return pic==="Vira";
  if(role==="pria")return pic==="Jamal";
  return true;
 });
 const overdueTasks=roleTasks.filter(task=>task.due_date&&task.status!=="Selesai"&&new Date(`${task.due_date}T23:59:59`)<now);
 if(overdueTasks.length){
  items.push({id:"tasks-overdue",category:"deadline",icon:"✓",title:`${overdueTasks.length} checklist melewati tenggat`,message:overdueTasks.slice(0,2).map(task=>task.name).join(", "),page:"tasks",time:overdueTasks[0].created_at||now.toISOString()});
 }
 const upcomingBudget=budget.filter(row=>row.due_date&&!row.paid&&new Date(`${row.due_date}T23:59:59`)>=now).sort((a,b)=>a.due_date.localeCompare(b.due_date));
 if(upcomingBudget.length){
  const due=upcomingBudget[0];
  items.push({id:`budget-${due.id}`,category:"budget",icon:"Rp",title:"Pembayaran mendekati tenggat",message:`${due.name||"Anggaran"} jatuh tempo ${new Date(`${due.due_date}T00:00:00`).toLocaleDateString("id-ID",{day:"2-digit",month:"short"})}.`,page:"budget",time:due.created_at||now.toISOString()});
 }
 const unpaidVendor=vendors.filter(row=>Number(row.price||0)>Number(row.paid||0));
 if(unpaidVendor.length){
  items.push({id:"vendors-unpaid",category:"vendor",icon:"◆",title:`${unpaidVendor.length} pembayaran vendor belum lunas`,message:"Cek status DP dan pelunasan vendor.",page:"vendors",time:unpaidVendor[0].created_at||now.toISOString()});
 }
 const rsvpSignature=`${attending}:${pending}`;
 const rsvpActivityKey=`recent-rsvp:${workspace.id}`;
 if(localStorage.getItem(rsvpActivityKey)!==rsvpSignature&&attending>=0){
  const previous=localStorage.getItem(rsvpActivityKey);
  if(previous!==null){
   recordRecentActivity("updated",`status RSVP (${attending} hadir, ${pending} belum menjawab)`);
  }
  localStorage.setItem(rsvpActivityKey,rsvpSignature);
 }
 weddingNotifications=items;
 const seenSignature=localStorage.getItem(`${notificationStorageKey()}:signature`)||"";
 const currentSignature=notificationSignature();
 const unreadCount=seenSignature===currentSignature?0:items.length;
 $("notificationDot").classList.toggle("hidden",unreadCount===0);
 document.querySelectorAll("[data-menu-badge]").forEach(badge=>{
  const count=seenSignature===currentSignature?0:items.filter(item=>{
   if(badge.dataset.menuBadge==="tasks")return item.page==="tasks";
   if(badge.dataset.menuBadge==="guests")return item.page==="guests";
   if(badge.dataset.menuBadge==="vendors")return item.page==="vendors";
   if(badge.dataset.menuBadge==="budget")return item.page==="budget";
   return false;
  }).length;
  badge.textContent=count;
  badge.classList.toggle("hidden",count===0);
 });
}
async function setupAccountRole(){
 let bride="",groom="";
 if(workspace){
  let data=null;
  try{
   const result=await db.from("wedding_settings").select("bride_name,groom_name").eq("workspace_id",workspace.id).maybeSingle();
   data=result.data||null;
   if(result.error&&result.error.code!=="PGRST205"&&!result.error.message?.toLowerCase().includes("could not find"))console.error("Gagal memuat profil wedding:",result.error);
  }catch(error){
   console.error("Gagal memuat profil wedding:",error);
  }
  let localSettings={};
  try{localSettings=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}")}catch(_error){localSettings={}}
  bride=(data?.bride_name||localSettings.bride_name||"").trim();
  groom=(data?.groom_name||localSettings.groom_name||"").trim();
 }
 if(!bride||!groom){
  roleGateActive=true;
  $("modalTitle").textContent="Lengkapi profil wedding";
  $("modalClose").classList.add("hidden");
  $("dataForm").innerHTML=`<p class="muted">Masukkan nama kedua mempelai, lalu pilih nama Anda.</p><label class="field">Nama mempelai wanita<input id="profileBrideName" type="text" value="${escapeHtml(bride)}" placeholder="Nama mempelai wanita" required></label><label class="field">Nama mempelai pria<input id="profileGroomName" type="text" value="${escapeHtml(groom)}" placeholder="Nama mempelai pria" required></label><div class="account-role-modal"><button type="button" data-profile-role="wanita"><strong id="profileBrideLabel">${escapeHtml(bride||"Mempelai wanita")}</strong></button><button type="button" data-profile-role="pria"><strong id="profileGroomLabel">${escapeHtml(groom||"Mempelai pria")}</strong></button></div>`;
  const brideInput=$("profileBrideName");
  const groomInput=$("profileGroomName");
  brideInput.oninput=()=>{$("profileBrideLabel").textContent=brideInput.value.trim()||"Mempelai wanita"};
  groomInput.oninput=()=>{$("profileGroomLabel").textContent=groomInput.value.trim()||"Mempelai pria"};
  document.querySelectorAll("[data-profile-role]").forEach(button=>{
   button.onclick=async()=>{
    const brideName=brideInput.value.trim();
    const groomName=groomInput.value.trim();
    if(!brideName||!groomName){toast("Lengkapi nama mempelai wanita dan pria");return}
    const role=button.dataset.profileRole;
    if(!workspace){
     const code=generateShortCode();
     const name=`${brideName} & ${groomName}`;
     const {data:newWorkspace,error}=await db.from("workspaces").insert({name,invite_code:code,owner_id:user.id}).select().single();
     if(error){toast(error.message);return}
     const membership=await db.from("workspace_members").insert({workspace_id:newWorkspace.id,user_id:user.id});
     if(membership.error){toast(membership.error.message);return}
     workspace=newWorkspace;
     $("workspaceSetup").classList.add("hidden");
     $("workspaceName").textContent=newWorkspace.name;
    }
    const {error}=await db.from("wedding_settings").upsert({workspace_id:workspace.id,bride_name:brideName,groom_name:groomName,web_theme:"ivory"},{onConflict:"workspace_id"});
    if(error){toast(error.message);return}
    localStorage.setItem(`weddingRole:${workspace.id}`,role);
    activeWeddingProfile={role,bride:brideName,groom:groomName};
    taskFilter=role==="wanita"?brideName:role==="pria"?groomName:"All";
    guestFilter=`${taskFilter==="All"?"Semua tamu":taskFilter}`;
    $("workspaceName").textContent=`${brideName} & ${groomName}`;
    $("mobileCoupleName").innerHTML=`${escapeHtml(brideName)} <em>&amp;</em> ${escapeHtml(groomName)}`;
    roleGateActive=false;
    $("modalClose").classList.remove("hidden");
    $("modal").classList.add("hidden");
    toast(`Masuk sebagai ${role==="wanita"?brideName:groomName}`);
    await refreshNotifications();
    await render();
   };
  });
  $("modal").classList.remove("hidden");
  return;
 }
  const savedRole=localStorage.getItem(`weddingRole:${workspace.id}`);
  if(savedRole==="wanita"||savedRole==="pria"){
   activeWeddingProfile={role:savedRole,bride,groom};
   taskFilter=savedRole==="wanita"?bride:groom;
   guestFilter=savedRole==="wanita"?bride:groom;
   $("workspaceName").textContent=`${bride} & ${groom}`;
   $("mobileCoupleName").innerHTML=`${escapeHtml(bride)} <em>&amp;</em> ${escapeHtml(groom)}`;
   roleGateActive=false;
   return;
  }
 roleGateActive=true;
 $("modalTitle").textContent="Masuk sebagai";
 $("modalClose").classList.add("hidden");
 $("dataForm").innerHTML=`<p class="muted">Pilih nama untuk melanjutkan ke aplikasi.</p><div class="account-role-modal"><button type="button" data-role-choice="wanita"><strong>${escapeHtml(bride)}</strong></button><button type="button" data-role-choice="pria"><strong>${escapeHtml(groom)}</strong></button></div>`;
 document.querySelectorAll("[data-role-choice]").forEach(button=>{
  button.onclick=async()=>{
   const role=button.dataset.roleChoice;
   localStorage.setItem(`weddingRole:${workspace.id}`,role);
   activeWeddingProfile={role,bride,groom};
   taskFilter=role==="wanita"?bride:role==="pria"?groom:"All";
   guestFilter=role==="wanita"?bride:role==="pria"?groom:"Semua tamu";
   $("workspaceName").textContent=`${bride} & ${groom}`;
   $("mobileCoupleName").innerHTML=`${escapeHtml(bride)} <em>&amp;</em> ${escapeHtml(groom)}`;
   roleGateActive=false;
   $("modalClose").classList.remove("hidden");
   $("modal").classList.add("hidden");
   toast(`Masuk sebagai ${role==="wanita"?bride:groom}`);
   await refreshNotifications();
   await render();
  };
 });
 $("modal").classList.remove("hidden");
}
async function enterApp(){
 $("authScreen").classList.add("hidden");$("app").classList.remove("hidden");$("userEmail").textContent=user.email;
 const accountName=user.email?.split("@")[0]||"Pengguna";
 $("mobileAccountName").textContent=accountName;
 $("mobileAccountEmail").textContent=user.email||"";
 $("mobileBottomNav").classList.remove("hidden");
 try{
  await loadWorkspace().catch(error=>console.error("Gagal memuat workspace:",error));
  await setupAccountRole().catch(error=>console.error("Gagal memuat profil akun:",error));
  await render().catch(error=>console.error("Gagal merender halaman:",error));
 }catch(error){
  console.error("Gagal memulihkan aplikasi:",error);
 }
 try{await refreshNotifications()}catch(error){console.error("Gagal memuat notifikasi:",error)}
 try{setupNotificationRealtime()}catch(error){console.error("Gagal mengaktifkan realtime:",error)}
}
async function loadWorkspace(){
 let members=null,error=null;
 try{
  const result=await db.from("workspace_members").select("workspace_id,workspaces(id,name,invite_code)").eq("user_id",user.id).limit(1);
  members=result.data;error=result.error;
 }catch(caughtError){
  error=caughtError;
 }
 if(error){toast("Database belum siap. Jalankan schema.sql.");return}
 workspace=members?.[0]?.workspaces||null;
 if(!workspace){
 const brideName=user.user_metadata?.bride_name?.trim();
 const groomName=user.user_metadata?.groom_name?.trim();
 if(brideName||groomName){
  const code=generateShortCode();
  const name=brideName&&groomName?`${brideName} & ${groomName}`:(brideName||groomName);
  const {data:newWorkspace, error:createError}=await db.from("workspaces").insert({name,invite_code:code,owner_id:user.id}).select().single();
  if(!createError&&newWorkspace){
   const membership=await db.from("workspace_members").insert({workspace_id:newWorkspace.id,user_id:user.id});
   if(!membership.error){
    workspace=newWorkspace;
    await db.from("wedding_settings").upsert({
     workspace_id:newWorkspace.id,
     bride_name:brideName||"",
     groom_name:groomName||"",
     web_theme:"ivory"
    },{onConflict:"workspace_id"});
    $("workspaceSetup").classList.add("hidden");
    $("workspaceName").textContent=newWorkspace.name;
    return;
   }
  }
 }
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
async function getRows(table){
 const query=db.from(table).select("*").eq("workspace_id",workspace.id);
 const {data,error}=table==="notes"
  ?await query.order("sort_order",{ascending:true}).order("created_at",{ascending:false})
  :await query.order("created_at",{ascending:false});
 if(error){toast(error.message);return[]}
 return data||[];
}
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
 const engagementMusicUrl=s.engagement_music_url||"";
 const weddingMusicUrl=s.wedding_music_url||"";
 const countdownBackgroundUrl=s.countdown_background_url||"";
 const countdownPosition=s.countdown_background_position||"center";
 const countdownSize=s.countdown_background_size||"cover";
 const countdownOverlay=Number(s.countdown_background_overlay??58);
 const countdownHeight=Number(s.countdown_background_height??220);
 const countdownPositionX=Number(s.countdown_background_position_x??50);
 const countdownPositionY=Number(s.countdown_background_position_y??50);
 const weddingTheme=["ivory","sage","rose"].includes(s.web_theme)?s.web_theme:"ivory";
 applyWeddingTheme(weddingTheme);
 let previewUrl=buildMapEmbedUrl(mapLocation,mapUrl);
 $("pageContent").innerHTML=`<div class="settings-page"><div class="settings-header"><h3>Pengaturan</h3><p class="muted small">Profil, anggota, dan pembayaran.</p></div>
  <section class="settings-card settings-invite-card">
   <div><h4>Undang pasangan</h4><p class="muted small">Bagikan workspace agar pasangan dapat mengelola data bersama.</p></div>
   <button type="button" class="btn soft" id="settingsInviteBtn">Undang pasangan</button>
  </section>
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
   </div>
    <div class="settings-theme-block">
     <h4>Tema website</h4>
     <p class="muted small">Pilih tampilan yang digunakan untuk dashboard dan halaman undangan.</p>
     <div class="theme-options">
      <label class="theme-option theme-option-ivory ${weddingTheme==="ivory"?"selected":""}">
       <input type="radio" name="web_theme" value="ivory" ${weddingTheme==="ivory"?"checked":""}>
       <span class="theme-preview"><b>Aa</b><i></i><em></em></span>
       <strong>Ivory Elegance</strong><small>Ivory, emas, Playfair</small>
      </label>
      <label class="theme-option theme-option-sage ${weddingTheme==="sage"?"selected":""}">
       <input type="radio" name="web_theme" value="sage" ${weddingTheme==="sage"?"checked":""}>
       <span class="theme-preview"><b>Aa</b><i></i><em></em></span>
       <strong>Sage Garden</strong><small>Sage, hijau, Cormorant</small>
      </label>
      <label class="theme-option theme-option-rose ${weddingTheme==="rose"?"selected":""}">
       <input type="radio" name="web_theme" value="rose" ${weddingTheme==="rose"?"checked":""}>
       <span class="theme-preview"><b>Aa</b><i></i><em></em></span>
       <strong>Rose Romance</strong><small>Mauve, blush, DM Serif</small>
      </label>
     </div>
    </div>
    <div class="settings-background-block">
     <h4>Foto latar countdown</h4>
     <p class="muted small">Pilih satu foto untuk latar belakang countdown di dashboard. Format JPG, PNG, WEBP, atau GIF. Maksimal 100 MB.</p>
     <div class="settings-background-preview ${countdownBackgroundUrl?"has-image":""}" id="countdownBackgroundPreview" ${countdownBackgroundUrl?`style="background-image:url('${escapeHtml(countdownBackgroundUrl).replace(/'/g,"%27")}')"`:""}>
      ${countdownBackgroundUrl?"":"Belum ada foto latar"}
     </div>
     <label class="settings-field">
      <input name="countdown_background" type="file" accept="image/jpeg,image/png,image/webp,image/gif">
      <span class="settings-selected-file"></span>
      ${countdownBackgroundUrl?`<span class="settings-current-file">Foto saat ini: <a href="${escapeHtml(countdownBackgroundUrl)}" target="_blank" rel="noopener noreferrer">Lihat foto</a></span>`:`<span class="settings-current-file">Belum ada foto dipilih</span>`}
     </label>
     <div class="settings-grid settings-background-controls">
      <div class="settings-field settings-drag-field">
       <span>Geser foto</span>
       <div class="settings-drag-hint">Tekan dan geser foto pada pratinjau di atas.</div>
      </div>
      <input name="countdown_background_position_x" type="hidden" value="${countdownPositionX}">
      <input name="countdown_background_position_y" type="hidden" value="${countdownPositionY}">
      <label class="settings-field">Ukuran foto
       <select name="countdown_background_size">
        <option value="cover" ${countdownSize==="cover"?"selected":""}>Isi penuh (crop)</option>
        <option value="contain" ${countdownSize==="contain"?"selected":""}>Utuh tanpa crop</option>
       </select>
      </label>
      <label class="settings-field settings-span">Kegelapan latar
       <input name="countdown_background_overlay" type="range" min="0" max="85" value="${countdownOverlay}">
       <span class="settings-range-value">${countdownOverlay}%</span>
      </label>
      <label class="settings-field settings-span">Tinggi tampilannya
       <input name="countdown_background_height" type="range" min="160" max="400" step="10" value="${countdownHeight}">
       <span class="settings-height-value">${countdownHeight}px</span>
      </label>
      <div class="settings-background-actions settings-span">
       <button type="button" class="btn ghost" id="resetCountdownBackground" ${countdownBackgroundUrl?"":"disabled"}>Hapus latar &amp; kembali ke default</button>
      </div>
     </div>
    </div>
   <div class="settings-music-block">
    <h4>Musik undangan</h4>
    <p class="muted small">Unggah satu file musik untuk setiap jenis undangan. Format MP3, MP4, OGG, WAV, atau M4A. Maksimal 100 MB.</p>
    <div class="settings-grid">
     <label class="settings-field">Musik undangan tunangan
      <input name="engagement_music" type="file" accept="audio/mpeg,audio/mp4,audio/mp3,audio/ogg,audio/wav,audio/x-m4a,video/mp4">
      <span class="settings-selected-file"></span>
      ${engagementMusicUrl?`<span class="settings-current-file">Musik saat ini: <a href="${escapeHtml(engagementMusicUrl)}" target="_blank" rel="noopener noreferrer">Dengar / buka musik</a></span>`:`<span class="settings-current-file">Belum ada musik dipilih</span>`}
     </label>
     <label class="settings-field">Musik undangan pernikahan
      <input name="wedding_music" type="file" accept="audio/mpeg,audio/mp4,audio/mp3,audio/ogg,audio/wav,audio/x-m4a,video/mp4">
      <span class="settings-selected-file"></span>
      ${weddingMusicUrl?`<span class="settings-current-file">Musik saat ini: <a href="${escapeHtml(weddingMusicUrl)}" target="_blank" rel="noopener noreferrer">Dengar / buka musik</a></span>`:`<span class="settings-current-file">Belum ada musik dipilih</span>`}
     </label>
    </div>
   </div>
   <button class="btn primary settings-submit" type="submit">Simpan</button>
   <div class="settings-map-block"><h4>Pratinjau peta lokasi undangan</h4><div class="settings-map">${previewUrl?`<iframe src="${escapeHtml(previewUrl)}" title="Peta lokasi acara" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`:`<div class="settings-map-empty">Tambahkan lokasi atau link Google Maps untuk melihat peta.</div>`}</div></div>
 </form></div>`;
 $("settingsInviteBtn")?.addEventListener("click",showInvite);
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
 document.querySelectorAll('input[name="web_theme"]').forEach(radio=>{
  radio.addEventListener("change",()=>{
   document.querySelectorAll(".theme-option").forEach(option=>option.classList.remove("selected"));
   radio.closest(".theme-option")?.classList.add("selected");
   applyWeddingTheme(radio.value);
  });
 });
 for(const fieldName of ["engagement_music","wedding_music"]){
  $("settingsForm").elements[fieldName]?.addEventListener("change",event=>{
   const file=event.target.files?.[0];
   if(!file)return;
   if(file.size>104857600){
    toast("Ukuran musik maksimal 100 MB");
    event.target.value="";
    return;
   }
   const name=event.target.closest(".settings-field")?.querySelector(".settings-selected-file");
   if(name)name.textContent=`Dipilih: ${file.name}`;
  });
 }
 $("settingsForm").elements.countdown_background?.addEventListener("change",event=>{
  const file=event.target.files?.[0];
  if(!file)return;
  if(file.size>104857600){
   toast("Ukuran foto maksimal 100 MB");
   event.target.value="";
   return;
  }
  const name=event.target.closest(".settings-field")?.querySelector(".settings-selected-file");
  if(name)name.textContent=`Dipilih: ${file.name}`;
  const preview=$("countdownBackgroundPreview");
  if(preview){
   preview.classList.add("has-image");
   preview.style.backgroundImage=`url('${URL.createObjectURL(file)}')`;
   preview.textContent="";
    $("resetCountdownBackground")?.removeAttribute("disabled");
    const currentFile=preview.closest(".settings-background-block")?.querySelector(".settings-current-file");
    if(currentFile)currentFile.textContent=`Foto dipilih: ${file.name}`;
  }
 });
 const countdownPreview=$("countdownBackgroundPreview");
 let dragStart=null;
 const updateCountdownPreview=()=>{
  if(!countdownPreview)return;
  const size=$("settingsForm").elements.countdown_background_size?.value||"cover";
  const overlay=Number($("settingsForm").elements.countdown_background_overlay?.value||58);
   const height=Number($("settingsForm").elements.countdown_background_height?.value||220);
  const x=Number($("settingsForm").elements.countdown_background_position_x?.value||50);
  const y=Number($("settingsForm").elements.countdown_background_position_y?.value||50);
  countdownPreview.style.backgroundPosition=`${x}% ${y}%`;
  countdownPreview.style.backgroundSize=size;
   countdownPreview.style.height=`${Math.round(height*.68)}px`;
  countdownPreview.style.boxShadow=`inset 0 0 0 999px rgba(69,72,63,${overlay/100})`;
  const rangeValue=$("settingsForm").querySelector(".settings-range-value");
  if(rangeValue)rangeValue.textContent=`${overlay}%`;
   const heightValue=$("settingsForm").querySelector(".settings-height-value");
   if(heightValue)heightValue.textContent=`${height}px`;
 };
 $("settingsForm").elements.countdown_background_size?.addEventListener("change",updateCountdownPreview);
 $("settingsForm").elements.countdown_background_overlay?.addEventListener("input",updateCountdownPreview);
 $("settingsForm").elements.countdown_background_height?.addEventListener("input",updateCountdownPreview);
  countdownPreview.addEventListener("pointerdown",event=>{
   if(!countdownPreview.classList.contains("has-image"))return;
   countdownPreview.setPointerCapture(event.pointerId);
   dragStart={
    pointerX:event.clientX,
    pointerY:event.clientY,
    x:Number($("settingsForm").elements.countdown_background_position_x?.value||50),
    y:Number($("settingsForm").elements.countdown_background_position_y?.value||50)
   };
   countdownPreview.classList.add("dragging");
  });
  countdownPreview.addEventListener("pointermove",event=>{
   if(!dragStart)return;
   const rect=countdownPreview.getBoundingClientRect();
   const x=Math.round(Math.max(0,Math.min(100,dragStart.x+((event.clientX-dragStart.pointerX)/rect.width)*100)));
   const y=Math.round(Math.max(0,Math.min(100,dragStart.y+((event.clientY-dragStart.pointerY)/rect.height)*100)));
   $("settingsForm").elements.countdown_background_position_x.value=x;
   $("settingsForm").elements.countdown_background_position_y.value=y;
   updateCountdownPreview();
  });
  const endCountdownDrag=event=>{
   if(!dragStart)return;
   if(countdownPreview.hasPointerCapture?.(event.pointerId))countdownPreview.releasePointerCapture(event.pointerId);
   dragStart=null;
   countdownPreview.classList.remove("dragging");
  };
  countdownPreview.addEventListener("pointerup",endCountdownDrag);
  countdownPreview.addEventListener("pointercancel",endCountdownDrag);
  $("resetCountdownBackground")?.addEventListener("click",async()=>{
   if(!confirm("Hapus foto latar countdown dan kembalikan tampilan default?"))return;
   const resetValues={
    workspace_id:workspace.id,
    countdown_background_url:"",
    countdown_background_position:"center",
    countdown_background_size:"cover",
    countdown_background_overlay:58,
    countdown_background_height:220,
    countdown_background_position_x:50,
    countdown_background_position_y:50
   };
   const resetResult=await db.from("wedding_settings").upsert(resetValues,{onConflict:"workspace_id"});
   if(resetResult.error&&resetResult.error.code!=="PGRST205"&&!resetResult.error.message?.toLowerCase().includes("could not find")){
    toast(resetResult.error.message);
    return;
   }
   let localValues={};
   try{localValues=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}")}catch(_error){localValues={}}
   localStorage.setItem(`weddingSettings:${workspace.id}`,JSON.stringify({...localValues,...resetValues,workspace_id:workspace.id}));
   countdownPreview.classList.remove("has-image","dragging");
   countdownPreview.style.backgroundImage="";
   countdownPreview.style.backgroundSize="cover";
   countdownPreview.style.backgroundPosition="center";
   countdownPreview.style.boxShadow="none";
   countdownPreview.textContent="Belum ada foto latar";
   $("settingsForm").elements.countdown_background.value="";
   $("settingsForm").elements.countdown_background_size.value="cover";
   $("settingsForm").elements.countdown_background_overlay.value="58";
   $("settingsForm").elements.countdown_background_height.value="220";
   $("settingsForm").elements.countdown_background_position_x.value="50";
   $("settingsForm").elements.countdown_background_position_y.value="50";
   $("settingsForm").querySelector(".settings-range-value").textContent="58%";
   $("settingsForm").querySelector(".settings-height-value").textContent="220px";
   $("resetCountdownBackground").disabled=true;
   toast("Latar countdown dikembalikan ke default");
  });
 updateCountdownPreview();
 updateSettingsMap();
 $("settingsForm").onsubmit=async event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(event.currentTarget));
  values.countdown_background_overlay=values.countdown_background_overlay?Number(values.countdown_background_overlay):58;
  values.countdown_background_height=values.countdown_background_height?Number(values.countdown_background_height):220;
  values.countdown_background_position_x=values.countdown_background_position_x?Number(values.countdown_background_position_x):50;
  values.countdown_background_position_y=values.countdown_background_position_y?Number(values.countdown_background_position_y):50;
  values.engagement_date=values.engagement_date||null;
  values.wedding_date=values.wedding_date||null;
  values.workspace_id=workspace.id;
  const engagementDate=values.engagement_date;
  const weddingDate=values.wedding_date;
  delete values.engagement_date;
  values.wedding_date=weddingDate;
  delete values.engagement_music;
  delete values.wedding_music;
  values.engagement_music_url=s.engagement_music_url||"";
  values.wedding_music_url=s.wedding_music_url||"";
  values.countdown_background_url=s.countdown_background_url||"";
  delete values.countdown_background;
  const countdownFile=$("settingsForm").elements.countdown_background?.files?.[0];
  if(countdownFile){
   if(countdownFile.size>104857600)return toast("Ukuran foto maksimal 100 MB");
   const safeName=countdownFile.name.replace(/[^a-zA-Z0-9.-]/g,"-");
   const path=`${workspace.id}/countdown/background-${Date.now()}-${safeName}`;
   const upload=await db.storage.from("wedding-assets").upload(path,countdownFile,{cacheControl:"3600",upsert:false,contentType:countdownFile.type||"image/jpeg"});
   if(upload.error)return toast(`Gagal unggah foto countdown: ${upload.error.message}`);
   values.countdown_background_url=db.storage.from("wedding-assets").getPublicUrl(path).data.publicUrl;
  }
  for(const [fieldName,columnName] of [["engagement_music","engagement_music_url"],["wedding_music","wedding_music_url"]]){
   const file=$("settingsForm").elements[fieldName]?.files?.[0];
   if(file){
    if(file.size>104857600)return toast("Ukuran musik maksimal 100 MB");
    const safeName=file.name.replace(/[^a-zA-Z0-9.-]/g,"-");
    const path=`${workspace.id}/music/${columnName}-${Date.now()}-${safeName}`;
    const uploadContentType=file.type||"video/mp4";
    const upload=await db.storage.from("wedding-assets").upload(path,file,{cacheControl:"3600",upsert:false,contentType:uploadContentType});
    if(upload.error)return toast(`Gagal unggah musik: ${upload.error.message}`);
    values[columnName]=db.storage.from("wedding-assets").getPublicUrl(path).data.publicUrl;
   }
  }
  {
   const existing=await db.from("event_dates").select("id").eq("workspace_id",workspace.id).maybeSingle();
   const eventPayload={workspace_id:workspace.id,engagement_date:engagementDate,wedding_date:weddingDate};
   const eventResult=existing.data?await db.from("event_dates").update(eventPayload).eq("id",existing.data.id):await db.from("event_dates").insert(eventPayload);
   if(eventResult.error)return toast(`Gagal menyimpan tanggal acara: ${eventResult.error.message}`);
  }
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
  toast("Pengaturan berhasil disimpan");
  await renderSettings();
 };
}
const marriageDocumentDefaults={
 Vira:[
  ["Surat pengantar RT/RW",""],
  ["Surat pengantar nikah dari kelurahan/desa (formulir N1)",""],
  ["Formulir permohonan kehendak nikah (N2)",""],
  ["Surat persetujuan calon pengantin (N4)",""],
  ["Surat izin orang tua (N5)","Hanya jika calon pengantin berusia 21 tahun"],
  ["Fotokopi KTP",""],
  ["Fotokopi Kartu Keluarga",""],
  ["Fotokopi akta kelahiran / ijazah",""],
  ["Pas foto 2x3 dan 4x6 latar biru","Jumlah lembar sesuai ketentuan KUA setempat"],
  ["Surat keterangan sehat / Sertifikat vaksin","Jika diminta KUA setempat"],
  ["Akta cerai / surat kematian pasangannya","Hanya untuk duda/janda"]
 ],
 Jamal:[
  ["Surat pengantar RT/RW",""],
  ["Surat pengantar nikah dari kelurahan/desa (formulir N1)",""],
  ["Formulir permohonan kehendak nikah (N2)",""],
  ["Surat persetujuan calon pengantin (N4)",""],
  ["Surat izin orang tua (N5)","Hanya jika calon pengantin berusia 21 tahun"],
  ["Fotokopi KTP",""],
  ["Fotokopi Kartu Keluarga",""],
  ["Fotokopi akta kelahiran / ijazah",""],
  ["Pas foto 2x3 dan 4x6 latar biru","Jumlah lembar sesuai ketentuan KUA setempat"],
  ["Surat keterangan sehat / Sertifikat vaksin","Jika diminta KUA setempat"],
  ["Akta cerai / surat kematian pasangannya","Hanya untuk duda/janda"]
 ],
 Bersama:[
  ["Daftar nikah online di SIMKAH","SIMKAH diisi calon pengantin melalui layanan setempat KUA"],
  ["Surat rekomendasi nikah dari KUA domisili","Jika akad di luar kecamatan tempat tinggal pengantin"],
  ["Bayar PNBP nikah Rp600.000 ke bank","Hanya jika akad di luar wilayah atau di luar jam kerja; D.KUA juga jam kerja, gratis"],
  ["Ikut bimbingan perkawinan (Bimwin)","Jika diwajibkan KUA setempat"],
  ["Fotokopi KTP 2 orang saksi",""],
  ["Data wali nikah & fotokopi KTP wali",""]
 ]
};
function marriageStorageKey(){
 return `marriageDocuments:${workspace.id}`;
}
async function renderMarriageDocuments(){
 const localKey=marriageStorageKey();
 let data=[];
 let tableAvailable=true;
 const {data:tableData,error}=await db.from("marriage_documents").select("*").eq("workspace_id",workspace.id).order("created_at",{ascending:true});
 if(error&&error.code==="PGRST205"){
  tableAvailable=false;
  try{data=JSON.parse(localStorage.getItem(localKey)||"[]")}catch(_error){data=[]}
 }else if(error){
  toast(error.message);
 }else{
  data=tableData||[];
  if(!data.length){
   const payload=[];
   Object.entries(marriageDocumentDefaults).forEach(([owner,items])=>items.forEach(([name,description])=>payload.push({workspace_id:workspace.id,name,owner,description,done:false})));
   const {data:inserted,error:insertError}=await db.from("marriage_documents").insert(payload).select("*");
   if(insertError){
    if(insertError.code==="PGRST205"){
     data=payload;
    }else{
     toast(insertError.message);
    }
   }else{
    data=inserted||payload;
   }
  }
 }
 if(!data.length){
  data=[];
  Object.entries(marriageDocumentDefaults).forEach(([owner,items])=>items.forEach(([name,description])=>data.push({id:`local-${owner}-${name}`,name,owner,description,done:false})));
  localStorage.setItem(localKey,JSON.stringify(data));
 }
 const {data:eventDates}=await db.from("event_dates").select("wedding_date").eq("workspace_id",workspace.id).maybeSingle();
 const weddingDate=eventDates?.wedding_date||"";
 const total=28;
 const ready=data.filter(row=>row.done).length;
 const remaining=Math.max(total-ready,0);
 const daysRemaining=weddingDate?Math.max(0,Math.ceil((new Date(weddingDate+"T00:00:00").getTime()-Date.now())/86400000)):null;
 const weddingLabel=weddingDate?new Date(weddingDate+"T00:00:00").toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"Tanggal pernikahan belum ditentukan";
 let deadlineText="Lengkapi tanggal pernikahan di Pengaturan.";
 if(weddingDate){
  const weddingTime=new Date(weddingDate+"T00:00:00");
  const registrationTime=new Date(weddingTime);
  registrationTime.setDate(registrationTime.getDate()-14);
  const registrationLabel=registrationTime.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const calendarRemaining=Math.max(0,Math.ceil((weddingTime.getTime()-Date.now())/86400000));
  deadlineText=`Daftarkan ke KUA paling lambat ${registrationLabel}. 10 hari kerja sebelum akad. ${calendarRemaining} hari lagi. Belum termasuk libur nasional.`;
 }
 const role=localStorage.getItem(`weddingRole:${workspace.id}`)||"";
 const owners=role==="wanita"?["Vira","Bersama"]:role==="pria"?["Jamal","Bersama"]:["Vira","Jamal","Bersama"];
 const cards=owners.map(owner=>{
  const items=data.filter(row=>row.owner===owner);
  const readyCount=items.filter(row=>row.done).length;
  const ownerName=owner==="Vira"?(activeWeddingProfile.bride||"Mempelai wanita"):owner==="Jamal"?(activeWeddingProfile.groom||"Mempelai pria"):"Bersama";
  return `<section class="marriage-doc-card"><div class="marriage-doc-card-head"><h3>${escapeHtml(ownerName)}</h3><span class="marriage-doc-count ${readyCount===items.length&&items.length?"done":""}">${readyCount?readyCount+"/":""}${items.length?items.length+" siap":items.length+" dokumen"}</span></div><div class="marriage-doc-list">${items.map(row=>{
   return `<label class="marriage-doc-row ${row.done?"done":""}"><input type="checkbox" data-marriage-toggle="${escapeHtml(row.id)}" ${row.done?"checked":""}><span class="marriage-doc-copy"><strong>${escapeHtml(row.name)}</strong>${row.description?`<small>${escapeHtml(row.description)}</small>`:""}</span><button type="button" class="marriage-doc-remove" data-marriage-delete="${escapeHtml(row.id)}" title="Hapus berkas">×</button></label>`;
  }).join("")}</div></section>`;
 }).join("");
 const ownerOptions=owners.map(owner=>`<option value="${owner}">${owner==="Bersama"?"Bersama":escapeHtml(owner==="Vira"?activeWeddingProfile.bride||"Mempelai wanita":activeWeddingProfile.groom||"Mempelai pria")}</option>`).join("");
 $("pageContent").innerHTML=`<div class="marriage-docs-page"><header class="marriage-docs-header"><h3>Berkas nikah</h3><p>Pencatatan di KUA. Persyaratan bisa berbeda per daerah, pastikan ke kantor setempat.</p></header><section class="marriage-progress"><div class="marriage-progress-title"><strong>${ready}</strong><span>dari ${total} berkas siap</span></div><div class="marriage-progress-track"><span style="width:${Math.min(100,ready/total*100)}%"></span></div><p>${deadlineText}</p></section><div class="marriage-doc-grid">${cards}</div><section class="marriage-add-card"><h3>Tambah berkas</h3><form id="marriageAddForm"><div class="marriage-add-fields"><label>Nama berkas<input name="name" required placeholder="mis. Surat izin atasan"></label><label>Untuk<select name="owner">${ownerOptions}</select></label></div><label>Catatan (opsional)<input name="description" placeholder=""></label><button class="btn soft" type="submit">Tambah berkas</button></form><div class="marriage-reset-row"><span>Sudah pilih KUA/Catatan Sipil? Mulai ulang daftar (semua centang ikut terhapus).</span><button type="button" class="text-danger" id="resetMarriageDocs">Mulai ulang daftar berkas</button></div></section></div>`;
 $("pageContent").querySelectorAll("[data-marriage-toggle]").forEach(input=>input.onchange=async()=>{
  const id=input.dataset.marriageToggle;
  const row=data.find(item=>String(item.id)===id);
  if(row)row.done=input.checked;
  if(!tableAvailable){
   localStorage.setItem(localKey,JSON.stringify(data));
   renderMarriageDocuments();
   return;
  }
  const {error}=await db.from("marriage_documents").update({done:input.checked}).eq("id",id);
  if(error&&error.code!=="PGRST205")toast(error.message);
  if(error?.code==="PGRST205"){
   localStorage.setItem(localKey,JSON.stringify(data));
  }
  renderMarriageDocuments();
 });
 $("pageContent").querySelectorAll("[data-marriage-delete]").forEach(button=>button.onclick=async()=>{
  if(!confirm("Hapus berkas ini?"))return;
  const id=button.dataset.marriageDelete;
  if(!tableAvailable){
   data=data.filter(row=>String(row.id)!==id);
   localStorage.setItem(localKey,JSON.stringify(data));
   renderMarriageDocuments();
   return;
  }
  const {error}=await db.from("marriage_documents").delete().eq("id",id);
  if(error&&error.code!=="PGRST205")return toast(error.message);
  if(error?.code==="PGRST205"){
   data=data.filter(row=>String(row.id)!==id);
   localStorage.setItem(localKey,JSON.stringify(data));
  }
  renderMarriageDocuments();
 });
 $("marriageAddForm").onsubmit=async event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(event.currentTarget));
  const payload={workspace_id:workspace.id,name:values.name.trim(),owner:values.owner,description:values.description?.trim()||"",done:false};
  if(!payload.name)return;
  if(!tableAvailable){
   const localRow={id:`local-${Date.now()}`,...payload};
   data.push(localRow);
   localStorage.setItem(localKey,JSON.stringify(data));
   toast("Berkas berhasil ditambahkan");
   renderMarriageDocuments();
   return;
  }
  const {data:inserted,error}=await db.from("marriage_documents").insert(payload).select("*").single();
  if(error&&error.code==="PGRST205"){
   const localRow={id:`local-${Date.now()}`,...payload};
   data.push(localRow);
   localStorage.setItem(localKey,JSON.stringify(data));
  }else if(error){
   return toast(error.message);
  }else if(inserted){
   data.push(inserted);
  }
  toast("Berkas berhasil ditambahkan");
  renderMarriageDocuments();
 };
 $("resetMarriageDocs").onclick=async()=>{
  if(!confirm("Mulai ulang semua daftar berkas?"))return;
  if(!tableAvailable){
   data.forEach(row=>row.done=false);
   localStorage.setItem(localKey,JSON.stringify(data));
   toast("Daftar berkas direset");
   renderMarriageDocuments();
   return;
  }
  const {error}=await db.from("marriage_documents").update({done:false}).eq("workspace_id",workspace.id);
  if(error&&error.code==="PGRST205"){
   data.forEach(row=>row.done=false);
   localStorage.setItem(localKey,JSON.stringify(data));
  }else if(error){
   return toast(error.message);
  }
  toast("Daftar berkas direset");
  renderMarriageDocuments();
 };
}
async function render(){
 if(!workspace)return;
 refreshNotifications();
 if(page!=="dashboard"){pauseDashboardMusic();$("dashboardMusicToggle")?.setAttribute("hidden","")}
 $("mobileBottomNav")?.querySelectorAll("[data-page]").forEach(button=>button.classList.toggle("active",button.dataset.page===page));
 $("pageTitle").textContent=page==="dashboard"?"Dashboard":page==="settings"?"Pengaturan":page==="seserahan"?"Seserahan":tables[page]?.title;
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 const content=$("pageContent");
 if(page==="dashboard"){
  try{
   await renderDashboard();
  }catch(error){
   console.error("Gagal render dashboard:",error);
   content.innerHTML=`<div class="panel empty">Dashboard belum dapat dimuat.<br><span class="small">Coba refresh halaman atau periksa koneksi database.</span></div>`;
  }
  return
 }
 const def=tables[page];rows[page]=await getRows(page);
 if(page==="budget"){
  const savings=await getRows("savings");
  renderBudget(rows[page],savings);
  return
 }
 if(page==="tasks"){await renderTasks(rows[page]);return}
 if(page==="notes"){renderNotes(rows[page]);return}
 if(page==="gallery"){renderGallery(rows[page]);return}
 if(page==="seserahan"){renderSeserahan(rows[page]);return}
 if(page==="marriage-docs"){await renderMarriageDocuments();return}
 if(page==="settings"){await renderSettings();return}
 if(page==="guests"){
  const {data:couple}=await db.from("wedding_settings").select("bride_name,groom_name").eq("workspace_id",workspace.id).maybeSingle();
  let localSettings={};
  try{localSettings=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}")}catch(_error){localSettings={}}
  const bride=(couple?.bride_name||localSettings.bride_name||"Vira Rachma Fadila").trim();
  const groom=(couple?.groom_name||localSettings.groom_name||"Jamaludin").trim();
  const role=localStorage.getItem(`weddingRole:${workspace.id}`)||activeWeddingProfile.role||"";
  activeWeddingProfile={role,bride,groom};
 }
 const guestSummary=page==="guests"?renderGuestSummary(rows[page]):"";
 const guestTools=page==="guests"?renderGuestTools(rows[page]):"";
 const displayedGuests=page==="guests"?getDisplayedGuests(rows[page]):rows[page];
 content.innerHTML=`<div class="panel guest-panel"><div class="toolbar"><div><h3>${def.title}</h3><p class="muted small">Data tersimpan dan dibagikan dengan pasangan.</p></div><button class="btn primary" id="addRow">Tambah ${def.label}</button></div>${guestSummary}${guestTools}${page==="guests"?`<div id="guestTableSection">${renderGuestTable(displayedGuests)}</div>`:renderTable(page,displayedGuests)}</div>`;
 $("addRow").onclick=()=>openForm(page,null,page==="savings"?{contributor:activeRoleName()||activeWeddingProfile.bride||activeWeddingProfile.groom||""}:null);
 content.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openForm(page,rows[page].find(r=>r.id===b.dataset.edit)));
 content.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteRow(page,b.dataset.delete));
 content.querySelectorAll("[data-whatsapp]").forEach(b=>b.onclick=()=>sendGuestWhatsApp(rows[page].find(r=>r.id===b.dataset.whatsapp)));
 content.querySelectorAll("[data-copy-invitation]").forEach(b=>b.onclick=()=>copyGuestInvitation(rows[page].find(r=>r.id===b.dataset.copyInvitation)));
 content.querySelectorAll("[data-copy-link]").forEach(b=>b.onclick=()=>copyGuestInvitationLink(rows[page].find(r=>r.id===b.dataset.copyLink)));
 content.querySelectorAll("[data-toggle]").forEach(b=>b.onchange=()=>toggleTask(b.dataset.toggle,b.checked));
 content.querySelectorAll("[data-guest-filter]").forEach(b=>b.onclick=()=>{guestFilter=b.dataset.guestFilter;render()});
 if(page==="guests"&&$("guestSearch")){
  const searchInput=$("guestSearch");
  const clearButton=$("clearGuestSearch");
  const updateGuestTable=()=>{
   const section=$("guestTableSection");
   if(section)section.innerHTML=renderGuestTable(getDisplayedGuests(rows.guests||[]));
   section?.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openForm("guests",(rows.guests||[]).find(r=>r.id===b.dataset.edit)));
   section?.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteRow("guests",b.dataset.delete));
   section?.querySelectorAll("[data-whatsapp]").forEach(b=>b.onclick=()=>sendGuestWhatsApp((rows.guests||[]).find(r=>r.id===b.dataset.whatsapp)));
   section?.querySelectorAll("[data-copy-invitation]").forEach(b=>b.onclick=()=>copyGuestInvitation((rows.guests||[]).find(r=>r.id===b.dataset.copyInvitation)));
   section?.querySelectorAll("[data-copy-link]").forEach(b=>b.onclick=()=>copyGuestInvitationLink((rows.guests||[]).find(r=>r.id===b.dataset.copyLink)));
   if(clearButton)clearButton.hidden=!guestSearch;
  };
  searchInput.oninput=e=>{guestSearch=e.target.value;updateGuestTable()};
  if(clearButton)clearButton.onclick=()=>{guestSearch="";searchInput.value="";updateGuestTable();searchInput.focus()};
 }
 if(page==="guests"&&$("saveGuestTemplate")){
  $("saveGuestTemplate").onclick=()=>{localStorage.setItem(guestTemplateKey(),$("guestWhatsappTemplate").value);toast("Template pesan disimpan")};
  if($("copyGuestTemplate"))$("copyGuestTemplate").onclick=()=>copyText($("guestWhatsappTemplate").value);
 }
}
function renderBudget(data,savingsData=[]){
 const planned=data.reduce((total,row)=>total+Number(row.planned||0),0);
 const actual=data.reduce((total,row)=>total+Number(row.actual||0),0);
 const remaining=Math.max(planned-actual,0);
 const savings=savingsData.reduce((total,row)=>total+Number(row.amount||0),0);
 const savingsCount=savingsData.length;
 $("pageContent").innerHTML=`<div class="budget-page"><div class="budget-header page-header"><div><h3>Budget planner</h3><p class="muted small">Catat estimasi, realisasi, dan status pembayaran.</p></div><button class="btn primary" id="addBudget">+ Tambah anggaran</button></div><div class="grid budget-summary"><div class="stat"><div class="stat-label">Total budget</div><div class="stat-value">${rupiah(planned)}</div><div class="budget-progress"><span style="width:${planned?Math.min(100,actual/planned*100):0}%"></span></div></div><div class="stat"><div class="stat-label">Sisa estimasi</div><div class="stat-value">${rupiah(remaining)}</div><div class="small muted">Belum digunakan</div></div><div class="stat"><div class="stat-label">Aktual spent</div><div class="stat-value">${rupiah(actual)}</div><div class="small muted">${rupiah(Math.max(planned-actual,0))} tersisa</div></div><div class="stat"><div class="stat-label">Total tabungan</div><div class="stat-value">${rupiah(savings)}</div><div class="small muted">${savingsCount} setoran tercatat</div></div></div><div class="budget-list">${data.length?data.map(row=>`<div class="budget-row"><div class="budget-name"><strong>${escapeHtml(row.name||"-")}</strong><span>${escapeHtml(row.category||"Tanpa kategori")}</span></div><div class="budget-amount"><div><small>Estimasi</small><b>${rupiah(row.planned)}</b></div><div><small>Aktual</small><b>${rupiah(row.actual)}</b></div></div><label class="paid-control" title="Sudah dibayar"><input type="checkbox" data-paid="${row.id}" ${row.paid?"checked":""}><span>Sudah dibayar</span></label><button class="icon-btn" data-edit-budget="${row.id}" title="Edit">✎</button><button class="icon-btn danger" data-delete-budget="${row.id}" title="Hapus">🗑</button></div>`).join(""):`<div class="empty">Belum ada anggaran.</div>`}</div></div>`;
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
 const roleName=activeRoleName();
 const filters=["All",activeWeddingProfile.bride,activeWeddingProfile.groom,"Both"];
 const filtered=data.filter(row=>{
  if(taskFilter==="All")return true;
  const assignee=normalizeAssignee(row.pic);
  if(taskFilter==="Both")return assignee==="Both";
  if(brideRoleKey(taskFilter)==="bride")return assignee==="Vira"||assignee===activeWeddingProfile.bride||assignee==="Both";
  if(groomRoleKey(taskFilter)==="groom")return assignee==="Jamal"||assignee===activeWeddingProfile.groom||assignee==="Both";
  return assignee===taskFilter||assignee==="Both";
 });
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
  const rowsMarkup=rows.map(row=>{const assignee=normalizeAssignee(row.pic);const assigneeLabel=assignee==="Both"?"Keduanya":legacyRoleName(assignee);const assigneeClass=brideRoleKey(assignee)==="bride"?"vira":groomRoleKey(assignee)==="groom"?"jamal":"both";return `<div class="task-row ${row.status==="Selesai"?"done":""}"><input type="checkbox" data-task-toggle="${row.id}" ${row.status==="Selesai"?"checked":""}><span class="task-copy"><strong>${escapeHtml(row.name||"-")}</strong>${row.notes?`<p class="task-note">${escapeHtml(row.notes)}</p>`:""}<span><i class="task-assignee ${assigneeClass}">${escapeHtml(assigneeLabel)}</i>${row.due_date?`<i class="task-deadline">Deadline ${new Date(row.due_date+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})}</i>`:""}</span></span><button type="button" class="icon-btn" data-edit-task="${row.id}" title="Edit">✎</button><button type="button" class="icon-btn danger" data-delete-task="${row.id}" title="Hapus">🗑</button></div>`}).join("");
  return `<section class="task-category-group"><div class="task-category-heading"><h4>${escapeHtml(category)}</h4><span>${rows.length} tugas</span></div>${rowsMarkup}</section>`;
 }).join(""):`<div class="empty">Belum ada tugas untuk filter ini.</div>`;
 $("pageContent").innerHTML=`<div class="task-page"><div class="task-header page-header"><div><h3>Checklist</h3><p class="muted small">Kelola langkah persiapan bersama pasangan.</p></div><div class="task-header-actions"><button class="btn soft" id="setCategoryOrder">Atur urutan kategori</button><button class="btn primary" id="addTask">+ Tambah tugas</button></div></div><div class="task-filters">${filters.filter(Boolean).map(filter=>`<button class="${taskFilter===filter?"active":""}" data-task-filter="${filter}">${filter==="All"?"Semua":filter==="Both"?"Keduanya":escapeHtml(filter)}</button>`).join("")}</div><div class="task-list">${taskList}</div></div>`;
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
function renderGallery(data){
 const sorted=[...(data||[])].sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
 $("pageContent").innerHTML=`<div class="gallery-page"><div class="gallery-header page-header"><div><h3>Galeri</h3><p class="muted small">Dokumentasi tanggal dan tempat istimewa.</p></div><button class="btn primary" id="addGalleryPhoto">+ Tambah foto</button></div><div class="gallery-grid">${sorted.length?sorted.map(row=>{
  const image=escapeHtml(row.image_url||"");
  const dateLabel=row.date?new Date(row.date+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}):"Tanggal belum ada";
  return `<article class="gallery-card"><div class="gallery-image">${image?`<img src="${image}" alt="${escapeHtml(row.name||"Foto galeri")}" loading="lazy">`:`<div class="gallery-placeholder"></div>`}</div><div class="gallery-copy"><time>${escapeHtml(dateLabel)}</time><strong>${escapeHtml(row.name||"Nama tempat")}</strong><div class="gallery-actions"><button type="button" data-edit-gallery="${row.id}" title="Edit">Edit</button><button type="button" class="del" data-delete-gallery="${row.id}" title="Hapus">Hapus</button></div></div></article>`;
 }).join(""):`<div class="gallery-empty">Belum ada foto di galeri.</div>`}</div></div>`;
 $("addGalleryPhoto").onclick=()=>openForm("gallery");
 $("pageContent").querySelectorAll("[data-edit-gallery]").forEach(button=>button.onclick=()=>openForm("gallery",data.find(row=>row.id===button.dataset.editGallery)));
 $("pageContent").querySelectorAll("[data-delete-gallery]").forEach(button=>button.onclick=()=>deleteRow("gallery",button.dataset.deleteGallery));
 applyGalleryOrientation([...$("pageContent").querySelectorAll(".gallery-card")]);
}
function renderNotes(data){
 $("pageContent").innerHTML=`<div class="moodboard-page"><div class="moodboard-header page-header"><div><h3>Catatan & inspirasi</h3><p class="muted small">Simpan warna, referensi, dan ide yang kalian sukai. Geser kartu untuk mengubah urutan.</p></div><button class="btn primary" id="addNote">+ Tambah referensi</button></div><div class="moodboard-grid">${data.length?data.map(row=>{const image=escapeHtml(row.image_url||"");const link=escapeHtml(row.url||"");const imageMarkup=image?`<img src="${image}" alt="${escapeHtml(row.name||"Referensi")}" loading="lazy" draggable="false" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'moodboard-placeholder'}))">`:`<div class="moodboard-placeholder"></div>`;const media=link?`<a class="moodboard-image" href="${link}" target="_blank" rel="noopener noreferrer">${imageMarkup}</a>`:`<div class="moodboard-image">${imageMarkup}</div>`;return `<article class="moodboard-card" draggable="true" data-note-id="${row.id}">${media}<div class="moodboard-copy"><small>${escapeHtml(row.category||"Inspirasi")}</small><strong>${escapeHtml(row.name||"Tanpa judul")}</strong>${row.notes?`<p>${escapeHtml(row.notes)}</p>`:""}<span class="moodboard-actions"><button type="button" data-edit-note="${row.id}" title="Edit">✎</button><button type="button" data-delete-note="${row.id}" title="Hapus">🗑</button></span></div></article>`}).join(""):`<div class="empty">Belum ada referensi.</div>`}</div></div>`;
 $("addNote").onclick=()=>openForm("notes");
 $("pageContent").querySelectorAll("[data-edit-note]").forEach(button=>button.onclick=()=>openForm("notes",data.find(row=>row.id===button.dataset.editNote)));
 $("pageContent").querySelectorAll("[data-delete-note]").forEach(button=>button.onclick=()=>deleteRow("notes",button.dataset.deleteNote));
 setupNoteDrag(data);
}
function setupNoteDrag(data){
 const grid=$("pageContent").querySelector(".moodboard-grid");
 if(!grid)return;
 let dragged=null;
 grid.querySelectorAll(".moodboard-card").forEach(card=>{
  card.addEventListener("dragstart",event=>{
   if(event.target.closest("a,button")){event.preventDefault();return}
   dragged=card;
   card.classList.add("dragging");
   event.dataTransfer.effectAllowed="move";
  });
  card.addEventListener("dragend",()=>{card.classList.remove("dragging");dragged=null});
 });
 grid.addEventListener("dragover",event=>{
  if(!dragged)return;
  event.preventDefault();
  const target=event.target.closest(".moodboard-card");
  if(!target||target===dragged)return;
  const rect=target.getBoundingClientRect();
  const placeBefore=(event.clientX<rect.left+rect.width/2);
  grid.insertBefore(dragged,placeBefore?target:target.nextElementSibling);
 });
 grid.addEventListener("drop",async event=>{
  event.preventDefault();
  const ids=[...grid.querySelectorAll(".moodboard-card")].map(card=>card.dataset.noteId);
  const updates=ids.map((id,index)=>db.from("notes").update({sort_order:index}).eq("id",id));
  const results=await Promise.all(updates);
  if(results.some(result=>result.error))return toast(results.find(result=>result.error).error.message);
  toast("Urutan referensi disimpan");
 });
}
function renderTable(key,data){
 if(!data.length)return `<div class="empty">Belum ada data. Klik “Tambah” untuk mulai mengisi.</div>`;
 const cols=tables[key].fields.filter(f=>!["notes","url"].includes(f[0])).slice(0,6);
 return `<div class="table-wrap"><table><thead><tr>${cols.map(f=>`<th>${f[1]}</th>`).join("")}<th>Aksi</th></tr></thead><tbody>${data.map(r=>`<tr>${cols.map(f=>`<td>${f[0]==="planned"||f[0]==="actual"||f[0]==="amount"||f[0]==="price"||f[0]==="dp"||f[0]==="paid"?rupiah(r[f[0]]):escapeHtml(f[0]==="side"?guestSideLabel(r[f[0]]):f[0]==="contributor"?legacyRoleName(r[f[0]]):r[f[0]]||"-")}</td>`).join("")}<td class="actions">${key==="guests"?`<button data-copy-invitation="${r.id}">Salin teks</button>${r.whatsapp?`<button data-whatsapp="${r.id}">Kirim pesan</button>`:""}`:""}<button data-edit="${r.id}">Edit</button><button class="del" data-delete="${r.id}">Hapus</button></td></tr>`).join("")}</tbody></table></div>`;
}
function renderGuestTable(data){
 if(!data.length)return `<div class="empty">Belum ada tamu yang cocok dengan pencarian atau filter.</div>`;
 return `<div class="guest-table-wrap"><table class="guest-table"><thead><tr><th>Nama tamu</th><th>Tamu dari</th><th>Jenis undangan</th><th>Kategori</th><th>WhatsApp</th><th>Konfirmasi</th><th>Hadir</th><th>Ucapan &amp; doa</th><th>Aksi</th></tr></thead><tbody>${data.map(row=>{
  const status=row.rsvp||"Belum dikonfirmasi";
  const statusClass=status==="Hadir"?"present":status==="Tidak hadir"?"declined":"pending";
  const phone=escapeHtml(row.whatsapp||"-");
  const count=row.rsvp==="Hadir"?guestCountForRow(row):"-";
  const note=row.notes?`<div class="guest-note-text">${escapeHtml(row.notes)}</div>`:'<span class="guest-note-empty">Belum ada ucapan</span>';
  return `<tr class="guest-main-row"><td data-label="Nama tamu"><strong class="guest-name">${escapeHtml(row.name||"-")}</strong></td><td data-label="Tamu dari">${escapeHtml(normalizeGuestSide(row.side)||"-")}</td><td data-label="Jenis undangan">${escapeHtml(row.event_type||"Pernikahan")}</td><td data-label="Kategori">${escapeHtml(row.category||"Lain-lain")}</td><td data-label="WhatsApp">${phone}</td><td data-label="Konfirmasi"><span class="guest-rsvp ${statusClass}">${escapeHtml(status)}</span></td><td data-label="Hadir" class="guest-count">${count}</td><td data-label="Ucapan &amp; doa" class="guest-note">${note}</td><td data-label="Aksi"><div class="guest-actions"><button data-copy-invitation="${row.id}" title="Salin teks undangan">Salin teks</button><button data-copy-link="${row.id}" title="Salin link undangan">Salin link</button>${row.whatsapp?`<button data-whatsapp="${row.id}" title="Kirim melalui WhatsApp">Kirim</button>`:""}<button data-edit="${row.id}" title="Edit tamu">Edit</button><button class="del" data-delete="${row.id}" title="Hapus tamu">Hapus</button></div></td></tr>`;
 }).join("")}</tbody></table></div>`;
}
function guestSideLabel(side){
 if(side==="Keluarga pria"||side==="Jamal"||side==="Keluarga Jamal")return activeWeddingProfile.groom||"Jamal";
 if(side==="Keluarga wanita"||side==="Vira"||side==="Keluarga Vira")return activeWeddingProfile.bride||"Vira";
 return normalizeGuestSide(side)||"-";
}
function normalizeGuestSide(side){
 const value=String(side||"").trim();
 if(value==="Keluarga pria"||value==="Jamal"||value==="Jamaludin"||value==="Keluarga Jamal"||value===activeWeddingProfile.groom)return activeWeddingProfile.groom||"Jamal";
 if(value==="Keluarga wanita"||value==="Vira"||value==="Vira Rachma Fadila"||value==="Keluarga Vira"||value===activeWeddingProfile.bride)return activeWeddingProfile.bride||"Vira";
 return value;
}
function guestCountForRow(row){
 return row.count===null||row.count===undefined||row.count===""?1:Number(row.count)||0;
}
function renderGuestSummary(data){
 const groomName=activeWeddingProfile.groom||"Jamal";
 const brideName=activeWeddingProfile.bride||"Vira";
 const jamal=data.filter(r=>normalizeGuestSide(r.side)===(activeWeddingProfile.groom||"Jamal")).reduce((total,r)=>total+guestCountForRow(r),0);
 const vira=data.filter(r=>normalizeGuestSide(r.side)===(activeWeddingProfile.bride||"Vira")).reduce((total,r)=>total+guestCountForRow(r),0);
 const family=data.filter(r=>r.category==="Keluarga").reduce((total,r)=>total+guestCountForRow(r),0);
 const total=data.reduce((total,r)=>total+guestCountForRow(r),0);
 const attending=data.filter(r=>r.rsvp==="Hadir").reduce((total,r)=>total+guestCountForRow(r),0);
 const declined=data.filter(r=>r.rsvp==="Tidak hadir").reduce((total,r)=>total+guestCountForRow(r),0);
 const pending=data.filter(r=>!r.rsvp||r.rsvp==="Belum dikonfirmasi").reduce((total,r)=>total+guestCountForRow(r),0);
 const estimated=total;
 return `<div class="grid stats guest-summary">
  <div class="stat"><div class="stat-label">Estimasi tamu</div><div class="stat-value guest-estimate-value">${estimated}</div><div class="small muted">Jumlah tamu di daftar undangan</div></div>
  <div class="stat"><div class="stat-label">Tamu aktual RSVP</div><div class="stat-value">${attending}</div><div class="small muted">Konfirmasi hadir</div></div>
  <div class="stat"><div class="stat-label">Tamu dari ${escapeHtml(groomName)}</div><div class="stat-value">${jamal}</div></div>
  <div class="stat"><div class="stat-label">Tamu dari ${escapeHtml(brideName)}</div><div class="stat-value">${vira}</div></div>
 </div><div class="grid stats rsvp-summary"><div class="stat rsvp-attending"><div class="stat-label">Konfirmasi hadir</div><div class="stat-value">${attending}</div></div><div class="stat rsvp-declined"><div class="stat-label">Tidak hadir</div><div class="stat-value">${declined}</div></div><div class="stat rsvp-pending"><div class="stat-label">Belum menjawab</div><div class="stat-value">${pending}</div></div></div>`;
}
let guestFilter="Semua tamu";
let guestSearch="";
function getDisplayedGuests(data){
 return data.filter(row=>{
  let matchesFilter=true;
  if(guestFilter==="Semua tamu")matchesFilter=true;
  else if(guestFilter==="Tunangan"||guestFilter==="Pernikahan")matchesFilter=(row.event_type||"Pernikahan")===guestFilter;
  else if([activeWeddingProfile.bride,activeWeddingProfile.groom].filter(Boolean).includes(guestFilter)){
   matchesFilter=normalizeGuestSide(row.side)===guestFilter;
  }
  else if(guestFilter==="Hadir")matchesFilter=row.rsvp==="Hadir";
  else if(guestFilter==="Tidak hadir")matchesFilter=row.rsvp==="Tidak hadir";
  else if(guestFilter==="Belum menjawab")matchesFilter=!row.rsvp||row.rsvp==="Belum dikonfirmasi";
  else matchesFilter=row.category===guestFilter||(guestFilter==="Lain-lain"&&!row.category);
  const search=guestSearch.trim().toLowerCase();
  const matchesSearch=!search||String(row.name||"").toLowerCase().includes(search)||String(row.notes||"").toLowerCase().includes(search);
  return matchesFilter&&matchesSearch;
 });
}
const guestTemplateKey=()=>{
 return `guestWhatsappTemplate:${workspace?.id||"default"}`;
};
function renderGuestTools(data){
 const template=localStorage.getItem(guestTemplateKey())||`Kepada Yth. {name},

Dengan penuh suka cita, kami mengundang Bapak/Ibu/Saudara/i untuk hadir di hari pernikahan kami, {mempelai}.

Tanggal: {tanggal}
Tempat: {lokasi}

Kartu undangan, peta lokasi, dan konfirmasi kehadiran ada di link berikut:
{link}

Merupakan kehormatan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir. Terima kasih.`;
 const roleFilters=[activeWeddingProfile.groom,activeWeddingProfile.bride].filter(Boolean);
 const filters=["Semua tamu","Tunangan","Pernikahan",...roleFilters,"Keluarga","Teman","Kantor","Tetangga","Lain-lain","Hadir","Tidak hadir","Belum menjawab"].filter((filter,index,array)=>filter&&array.indexOf(filter)===index);
 const tabs=filters.map(filter=>`<button type="button" class="${guestFilter===filter?"active":""}" data-guest-filter="${filter}">${filter}</button>`).join("");
 return `<div class="guest-tools"><div class="guest-search-row"><label for="guestSearch">Cari nama tamu</label><div class="guest-search-control"><input id="guestSearch" class="guest-search" type="search" value="${escapeHtml(guestSearch)}" placeholder="Ketik nama tamu..."><button type="button" id="clearGuestSearch" class="guest-search-clear" ${guestSearch?"":"hidden"}>Hapus</button></div></div><div class="guest-filter-tabs">${tabs}</div><details class="whatsapp-template"><summary>Pesan undangan WhatsApp</summary><div class="whatsapp-template-body"><p class="muted small">Gunakan <code>{name}</code>, <code>{mempelai}</code>, <code>{tanggal}</code>, <code>{lokasi}</code>, dan <code>{link}</code>.</p><textarea id="guestWhatsappTemplate">${escapeHtml(template)}</textarea><div class="guest-template-actions"><button type="button" class="btn primary" id="saveGuestTemplate">Simpan template</button><button type="button" class="btn soft" id="copyGuestTemplate">Salin template</button></div></div></details></div>`;
}
async function sendGuestWhatsApp(guest){
 if(!guest)return;
 const phone=String(guest.whatsapp||"").replace(/[^0-9]/g,"");
 if(!phone){toast("Nomor WhatsApp tamu belum diisi");return openForm("guests",guest)}
  const message=await buildGuestInvitationMessage(guest);
  const normalizedPhone=phone.startsWith("0")?`62${phone.slice(1)}`:phone;
  window.open(`https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`,"_blank","noopener,noreferrer");
}
async function buildGuestInvitationMessage(guest){
 const [{data:settings},{data:eventDates}]=await Promise.all([
  db.from("wedding_settings").select("bride_name,groom_name,wedding_date,engagement_time,wedding_time,location").eq("workspace_id",workspace.id).maybeSingle(),
  db.from("event_dates").select("engagement_date,wedding_date").eq("workspace_id",workspace.id).maybeSingle()
 ]);
 const localSettings=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}");
 const s={...localSettings,...(settings||{})};
 const invitationEvent=guest.event_type||"Pernikahan";
 const invitationDate=invitationEvent==="Tunangan"?(eventDates?.engagement_date||""): (s.wedding_date||eventDates?.wedding_date||"");
 const dateLabel=invitationDate?new Date(invitationDate+"T00:00:00").toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"{tanggal}";
 const bride=s.bride_name||"Vira Rachma Fadila",groom=s.groom_name||"Jamaludin";
 const linkUrl=new URL(location.href);
 linkUrl.search="";
 linkUrl.pathname=linkUrl.pathname.replace(/[^/]*$/, "rsvp.html");
 linkUrl.hash="";
 linkUrl.searchParams.set("v","4");
 if(guest.short_code){
  linkUrl.searchParams.set("i",guest.short_code);
 }else{
  linkUrl.searchParams.set("workspace",workspace.id);
  linkUrl.searchParams.set("guest",guest.id);
  linkUrl.searchParams.set("event",guest.event_type||"Pernikahan");
 }
 const template=localStorage.getItem(guestTemplateKey())||$("guestWhatsappTemplate")?.value||"";
  return (template||"Assalamualaikum {name}, undangan pernikahan {mempelai} dapat dilihat di {link}.")
  .replaceAll("{name}",guest.name||"")
  .replaceAll("{mempelai}",`${bride} & ${groom}`)
  .replaceAll("{tanggal}",dateLabel)
  .replaceAll("{lokasi}",s.location||"Lokasi belum ditentukan")
  .replaceAll("{link}",linkUrl.toString());
}
async function copyGuestInvitation(guest){
  if(!guest)return;
  await copyText(await buildGuestInvitationMessage(guest));
}
function buildGuestInvitationLink(guest){
  if(!guest)return "";
  const linkUrl=new URL(location.href);
  linkUrl.search="";
  linkUrl.pathname=linkUrl.pathname.replace(/[^/]*$/, "rsvp.html");
  linkUrl.hash="";
  linkUrl.searchParams.set("v","4");
  if(guest.short_code){
   linkUrl.searchParams.set("i",guest.short_code);
  }else{
   linkUrl.searchParams.set("workspace",workspace.id);
   linkUrl.searchParams.set("guest",guest.id);
   linkUrl.searchParams.set("event",guest.event_type||"Pernikahan");
  }
  return linkUrl.toString();
}
async function copyGuestInvitationLink(guest){
  if(!guest)return;
  await copyText(buildGuestInvitationLink(guest));
}
async function copyText(text){
  try{
   await navigator.clipboard.writeText(text);
   toast("Teks berhasil disalin");
  }catch(_error){
   const textarea=document.createElement("textarea");
   textarea.value=text;
   textarea.style.position="fixed";
   textarea.style.opacity="0";
   document.body.appendChild(textarea);
   textarea.select();
   const copied=document.execCommand("copy");
   textarea.remove();
   toast(copied?"Teks berhasil disalin":"Gagal menyalin teks");
  }
}
let countdownTimer=null;
let galleryTimer=null;
let gallerySlideIndex=0;
function countdownMarkup(date,label,kind){
 if(!date)return `<div class="countdown-empty">Tanggal ${label} belum ditentukan.</div>`;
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
function dashboardGalleryMarkup(data){
 if(!data.length)return "";
 const sorted=[...data].sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
 const slides=sorted.map((row,index)=>{
  const dateLabel=row.date?new Date(row.date+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}):"";
  return `<figure class="dashboard-gallery-slide ${index===0?"active":""}" data-gallery-slide="${index}"><img src="${escapeHtml(row.image_url||"")}" alt="${escapeHtml(row.name||"Foto galeri")}" loading="${index===0?"eager":"lazy"}">${row.name||row.date?`<figcaption><strong>${escapeHtml(row.name||"")}</strong>${dateLabel?`<span>${escapeHtml(dateLabel)}</span>`:""}</figcaption>`:""}</figure>`;
 }).join("");
 const dots=sorted.map((_,index)=>`<button type="button" class="${index===0?"active":""}" data-gallery-dot="${index}" aria-label="Buka foto ${index+1}"></button>`).join("");
 return `<section class="dashboard-gallery panel"><div class="section-head"><div><h3>Galeri</h3><p class="muted small">Momen perjalanan bersama.</p></div><button type="button" class="btn soft" onclick="page='gallery';render()">Lihat galeri</button></div><div class="dashboard-gallery-track">${slides}<button type="button" class="gallery-nav prev" data-gallery-prev aria-label="Foto sebelumnya">&#8249;</button><button type="button" class="gallery-nav next" data-gallery-next aria-label="Foto berikutnya">&#8250;</button><div class="gallery-dots">${dots}</div></div></section>`;
}
function applyGalleryOrientation(items){
 items.forEach(item=>{
  const image=item.matches?.("img")?item:item.querySelector("img");
  if(!image)return;
  const setOrientation=()=>{
   if(!image.naturalWidth||!image.naturalHeight)return;
   const portrait=image.naturalHeight>image.naturalWidth;
   const square=Math.abs(image.naturalWidth-image.naturalHeight)<=image.naturalWidth*.08;
   item.classList.remove("gallery-landscape","gallery-portrait","gallery-square");
   item.classList.add(square?"gallery-square":portrait?"gallery-portrait":"gallery-landscape");
  };
  if(image.complete)setOrientation();else image.addEventListener("load",setOrientation,{once:true});
 });
}
function setupDashboardGallery(){
 const slides=[...document.querySelectorAll("[data-gallery-slide]")];
 const dots=[...document.querySelectorAll("[data-gallery-dot]")];
 if(!slides.length)return;
 applyGalleryOrientation(slides);
 gallerySlideIndex=0;
 const track=document.querySelector(".dashboard-gallery-track");
 let navigationHideTimer=null;
 const showGalleryNavigation=()=>{
  if(!track||slides.length<2)return;
  track.classList.add("gallery-controls-visible");
  clearTimeout(navigationHideTimer);
  navigationHideTimer=setTimeout(()=>{
   track.classList.remove("gallery-controls-visible");
  },2500);
 };
 if(track&&slides.length>1){
  track.addEventListener("mouseenter",showGalleryNavigation);
  track.addEventListener("mousemove",showGalleryNavigation);
  track.addEventListener("pointerdown",showGalleryNavigation);
  track.addEventListener("mouseleave",()=>{
   clearTimeout(navigationHideTimer);
   track.classList.remove("gallery-controls-visible");
  });
 }
 const showSlide=index=>{
  gallerySlideIndex=(index+slides.length)%slides.length;
  slides.forEach((slide,i)=>slide.classList.toggle("active",i===gallerySlideIndex));
  dots.forEach((dot,i)=>dot.classList.toggle("active",i===gallerySlideIndex));
 };
 document.querySelector("[data-gallery-prev]")?.addEventListener("click",()=>showSlide(gallerySlideIndex-1));
 document.querySelector("[data-gallery-next]")?.addEventListener("click",()=>showSlide(gallerySlideIndex+1));
 dots.forEach((dot,index)=>dot.addEventListener("click",()=>showSlide(index)));
 if(galleryTimer)clearInterval(galleryTimer);
 galleryTimer=setInterval(()=>showSlide(gallerySlideIndex+1),5000);
}
 function setupDashboardMusic(url){
  const button=$("dashboardMusicToggle");
  if(!button)return;
  if(!url){stopDashboardMusic();button.hidden=true;return}
  let musicName="";
  try{
   const fileName=decodeURIComponent(new URL(url).pathname.split("/").pop()||"");
   musicName=fileName
    .replace(/\.(mp3|mp4|ogg|wav|m4a|mpeg)$/i,"")
    .replace(/[_-]+/g," ")
    .replace(/\s+/g," ")
    .trim();
  }catch(_error){}
  if(!musicName)musicName="Musik pernikahan";
  if(dashboardMusicUrl!==url||!dashboardMusicAudio){
   if(dashboardMusicAudio)dashboardMusicAudio.pause();
   dashboardMusicUrl=url;
   dashboardMusicAudio=new Audio(url);
   dashboardMusicAudio.loop=true;
   dashboardMusicAudio.preload="auto";
   dashboardMusicAudio.volume=.6;
  }
  button.hidden=false;
   button.classList.remove("compact");
   if(dashboardMusicCollapseTimer)clearTimeout(dashboardMusicCollapseTimer);
   dashboardMusicCollapseTimer=setTimeout(()=>{
    button.classList.add("compact");
   },30000);
  const label=$("dashboardMusicLabel");
  label.textContent="";
  const span=document.createElement("span");
  span.textContent=musicName;
  label.appendChild(span);
  const update=()=>{
   const playing=dashboardMusicAudio&&!dashboardMusicAudio.paused;
   button.classList.toggle("playing",playing);
   button.querySelector(".dashboard-music-icon").textContent=playing?"❚❚":"▶";
   button.setAttribute("aria-label",playing?"Jeda musik":"Putar musik");
  };
  button.onclick=async()=>{
   if(dashboardMusicAudio.paused){
    try{
     await dashboardMusicAudio.play();
     button.classList.remove("compact");
     if(dashboardMusicCollapseTimer)clearTimeout(dashboardMusicCollapseTimer);
     dashboardMusicCollapseTimer=setTimeout(()=>button.classList.add("compact"),30000);
     update();
    }catch(_error){toast("Musik belum dapat diputar")}
   }else{
    dashboardMusicAudio.pause();
    button.classList.add("compact");
    if(dashboardMusicCollapseTimer)clearTimeout(dashboardMusicCollapseTimer);
    update();
   }
  };
  dashboardMusicAudio.onplay=update;
  dashboardMusicAudio.onpause=update;
  update();
 }
 function pauseDashboardMusic(){
  if(dashboardMusicAudio&&!dashboardMusicAudio.paused)dashboardMusicAudio.pause();
  if(dashboardMusicCollapseTimer)clearTimeout(dashboardMusicCollapseTimer);
 }
 function stopDashboardMusic(){
  pauseDashboardMusic();
  if(dashboardMusicAudio){
   dashboardMusicAudio.currentTime=0;
   dashboardMusicAudio.src="";
   dashboardMusicAudio=null;
  }
  dashboardMusicUrl="";
  const button=$("dashboardMusicToggle");
  if(button){
   button.hidden=true;
   button.classList.remove("playing","compact");
  }
 }
async function renderDashboard(){
 if(countdownTimer)clearInterval(countdownTimer);
 if(galleryTimer)clearInterval(galleryTimer);
 let budget=[],savings=[],vendors=[],tasks=[],guests=[],gallery=[],eventResult={data:{}},settingsResult={data:{}};
 try{
  [budget,savings,vendors,tasks,guests,gallery,eventResult,settingsResult]=await Promise.all([...["budget","savings","vendors","tasks","guests","gallery"].map(getRows),db.from("event_dates").select("*").eq("workspace_id",workspace.id).maybeSingle(),db.from("wedding_settings").select("bride_name,groom_name,guest_estimate,engagement_music_url,wedding_music_url,countdown_background_url,countdown_background_position,countdown_background_size,countdown_background_overlay,countdown_background_height,countdown_background_position_x,countdown_background_position_y,web_theme").eq("workspace_id",workspace.id).maybeSingle()]);
 }catch(error){
  console.error("Gagal memuat data dashboard:",error);
 }
 const eventTableMissing=eventResult.error&&(eventResult.error.code==="PGRST205"||eventResult.error.message?.toLowerCase().includes("could not find"));
 if(eventResult.error&&!eventTableMissing){toast(eventResult.error.message)}
 const eventDates=eventResult.data||{};
 let localSettingsForDashboard={};
 try{localSettingsForDashboard=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}")}catch(_error){localSettingsForDashboard={}}
 const settings=settingsResult.data||localSettingsForDashboard;
 applyWeddingTheme(settings?.web_theme||localSettingsForDashboard.web_theme||"ivory");
 let dashboardMusicUrl=settings?.wedding_music_url||settings?.engagement_music_url||"";
 if(!dashboardMusicUrl){
  dashboardMusicUrl=localSettingsForDashboard.wedding_music_url||localSettingsForDashboard.engagement_music_url||"";
 }
 setupDashboardMusic(dashboardMusicUrl);
 const brideName=settings?.bride_name||localSettingsForDashboard.bride_name||activeWeddingProfile.bride||"Vira";
 const groomName=settings?.groom_name||localSettingsForDashboard.groom_name||activeWeddingProfile.groom||"Jamal";
 if($("mobileCoupleName"))$("mobileCoupleName").innerHTML=`${escapeHtml(brideName)} <em>&amp;</em> ${escapeHtml(groomName)}`;
 let countdownBackground=settingsResult.data?.countdown_background_url||"";
 let countdownPosition=settingsResult.data?.countdown_background_position||"center";
 let countdownSize=settingsResult.data?.countdown_background_size||"cover";
 let countdownOverlay=Number(settingsResult.data?.countdown_background_overlay??58);
 let countdownHeight=Number(settingsResult.data?.countdown_background_height??220);
 let countdownPositionX=Number(settingsResult.data?.countdown_background_position_x??50);
 let countdownPositionY=Number(settingsResult.data?.countdown_background_position_y??50);
 if(!countdownBackground){
  try{
   const localCountdown=JSON.parse(localStorage.getItem(`weddingSettings:${workspace.id}`)||"{}");
   countdownBackground=localCountdown.countdown_background_url||"";
   countdownPosition=localCountdown.countdown_background_position||countdownPosition;
   countdownSize=localCountdown.countdown_background_size||countdownSize;
   countdownOverlay=Number(localCountdown.countdown_background_overlay??countdownOverlay);
   countdownHeight=Number(localCountdown.countdown_background_height??countdownHeight);
   countdownPositionX=Number(localCountdown.countdown_background_position_x??countdownPositionX);
   countdownPositionY=Number(localCountdown.countdown_background_position_y??countdownPositionY);
  }catch(_error){}
 }
 const planned=budget.reduce((a,r)=>a+Number(r.planned||0),0),spent=budget.reduce((a,r)=>a+Number(r.actual||0),0),saved=savings.reduce((a,r)=>a+Number(r.amount||0),0),done=tasks.filter(r=>r.status==="Selesai").length;
 const estimatedGuestCount=guests.reduce((total,row)=>total+guestCountForRow(row),0);
 const pct=tasks.length?Math.round(done/tasks.length*100):0;
 const upcomingTasks=tasks.filter(task=>task.due_date&&task.status!=="Selesai").sort((a,b)=>a.due_date.localeCompare(b.due_date)).slice(0,5);
 const upcomingMarkup=upcomingTasks.length?upcomingTasks.map(task=>{
  const deadline=new Date(task.due_date+"T00:00:00");
  const today=new Date();today.setHours(0,0,0,0);
  const diff=Math.ceil((deadline-today)/86400000);
  const status=diff<0?{label:`${Math.abs(diff)} hari terlambat`,className:"overdue"}:diff===0?{label:"Deadline hari ini",className:"today"}:{label:`${diff} hari lagi`,className:"upcoming"};
  const assignee=normalizeAssignee(task.pic);
  const assigneeLabel=assignee==="Both"?"Keduanya":legacyRoleName(assignee);
  const assigneeClass=brideRoleKey(assignee)==="bride"?"vira":groomRoleKey(assignee)==="groom"?"jamal":"both";
  return `<button class="deadline-row" onclick="page='tasks';render()"><span class="deadline-date ${status.className}"><strong>${deadline.toLocaleDateString("id-ID",{day:"2-digit"})}</strong><small>${deadline.toLocaleDateString("id-ID",{month:"short"}).toUpperCase()}</small></span><span class="deadline-info"><strong>${escapeHtml(task.name||"-")}</strong><span>${escapeHtml(task.category||"Umum")}<b class="deadline-status ${status.className}">${status.label}</b></span></span><span class="task-assignee ${assigneeClass}">${escapeHtml(assigneeLabel)}</span></button>`;
 }).join(""):`<div class="deadline-empty">Tidak ada deadline mendatang.</div>`;
  const galleryMarkup=dashboardGalleryMarkup(gallery||[]);
 countdownHeight=Math.min(400,Math.max(160,countdownHeight));
 const countdownStyle=`style="--countdown-height:${countdownHeight}px${countdownBackground?`;--countdown-background:url('${escapeHtml(countdownBackground).replace(/'/g,"%27")}');--countdown-position:${countdownPositionX}% ${countdownPositionY}%;--countdown-size:${escapeHtml(countdownSize)};--countdown-overlay:${Math.min(85,Math.max(0,countdownOverlay))/100}`:""}"`;
 $("pageContent").innerHTML=`<div class="countdown-heading countdown-with-background ${countdownBackground?"has-background":""}" ${countdownStyle}><div><h3>Menuju hari istimewa ${escapeHtml(brideName)} &amp; ${escapeHtml(groomName)} ♡</h3><p class="muted small">Setiap hari adalah satu langkah menuju cerita baru.</p></div></div><div class="grid countdown-grid"><div class="countdown-card engagement"><div class="countdown-title"><span class="countdown-title-icon">&#128197;</span>Hari Tunangan</div>${countdownMarkup(eventDates.engagement_date,"tunangan","engagement")}</div><div class="countdown-card wedding"><div class="countdown-title"><span class="countdown-title-icon">&#128141;</span>Hari Pernikahan</div>${countdownMarkup(eventDates.wedding_date,"pernikahan","wedding")}</div></div>${galleryMarkup}
 <div class="grid stats dashboard-guest-stats"><div class="stat"><div class="stat-label">Total anggaran</div><div class="stat-value">${rupiah(planned)}</div><div class="small muted">Rencana biaya</div></div><div class="stat"><div class="stat-label">Pengeluaran</div><div class="stat-value">${rupiah(spent)}</div><div class="small muted">Realisasi biaya</div></div><div class="stat"><div class="stat-label">Total tabungan</div><div class="stat-value">${rupiah(saved)}</div><div class="small muted">Akumulasi setoran</div></div><div class="stat"><div class="stat-label">Estimasi tamu</div><div class="stat-value">${estimatedGuestCount}</div><div class="small muted">Daftar tamu</div></div></div>
 <div class="grid two-col"><div class="panel"><div class="section-head"><h3>Progress persiapan</h3><span class="pill">${pct}% selesai</span></div><div class="progress"><span style="width:${pct}%"></span></div><p class="muted small">${done} dari ${tasks.length} tugas telah diselesaikan.</p></div><div class="panel"><div class="section-head"><h3>Ringkasan budget</h3><span class="pill pink">Keuangan</span></div><p class="muted small">Realisasi dibandingkan anggaran.</p><h3>${rupiah(Math.max(planned-spent,0))}</h3><p class="muted small">Sisa anggaran berdasarkan data saat ini.</p><div class="progress"><span style="width:${planned?Math.min(100,spent/planned*100):0}%"></span></div></div></div>
 <div class="panel upcoming-deadlines"><div class="section-head"><div><h3>Upcoming deadlines</h3><p class="muted small">Deadline checklist yang perlu dipantau.</p></div><button class="btn soft" onclick="page='tasks';render()">Lihat checklist</button></div><div class="deadline-list">${upcomingMarkup}</div></div>
 <div class="panel" style="margin-top:16px"><div class="section-head"><h3>Mulai dari sini</h3></div><div class="grid stats"><button class="btn soft" onclick="page='budget';render()">Atur budget</button><button class="btn soft" onclick="page='vendors';render()">Tambah vendor</button><button class="btn soft" onclick="page='tasks';render()">Buat checklist</button><button class="btn soft" onclick="page='savings';render()">Catat tabungan</button></div></div>`;
 updateCountdowns();countdownTimer=setInterval(updateCountdowns,1000);
 setupDashboardGallery();
}
function openForm(key,row=null,initialValues=null){
 const def=tables[key];$("modalTitle").textContent=(row?"Edit ":"Tambah ")+def.label;
 const fields=key==="gallery"?def.fields.filter(([name])=>name!=="image_url"):def.fields;
  $("dataForm").innerHTML=fields.map(([name,label,type,required])=>{
   const currentValue=row?.[name]??initialValues?.[name];
   const selectedValue=name==="side"&&row?normalizeGuestSide(row[name]):name==="pic"&&row?normalizeAssignee(row[name]):currentValue;
   let input;
   if(key==="savings"&&name==="contributor"){
    const options=[activeWeddingProfile.bride,activeWeddingProfile.groom].filter(Boolean);
    const chosen=row?.contributor||initialValues?.contributor||activeRoleName()||options[0]||"";
    input=`<select name="contributor">${options.map(option=>`<option value="${escapeHtml(option)}" ${chosen===option?"selected":""}>${escapeHtml(option)}</option>`).join("")}</select>`;
   }else if(type.startsWith("select:")){
    input=`<select name="${name}">${type.slice(7).split(",").map(v=>{
     let optionValue=v,optionLabel=v;
     if(name==="pic"){
      if(v==="Both")optionLabel="Keduanya";
      else if(v==="Jamal")optionLabel=activeWeddingProfile.groom||"Jamal";
      else if(v==="Vira")optionLabel=activeWeddingProfile.bride||"Vira";
     }
     if(name==="side"){
      if(v==="Jamal"){
       optionValue=activeWeddingProfile.groom||"Jamal";
       optionLabel=optionValue;
      }
      if(v==="Vira"){
       optionValue=activeWeddingProfile.bride||"Vira";
       optionLabel=optionValue;
      }
     }
     return `<option value="${escapeHtml(optionValue)}" ${selectedValue===v||selectedValue===optionValue?"selected":""}>${escapeHtml(optionLabel)}</option>`;
    }).join("")}</select>`;
   }else if(type==="textarea"){
    input=`<textarea name="${name}">${escapeHtml(row?.[name]||"")}</textarea>`;
   }else if(type==="boolean"){
    input=`<label class="boolean-field"><input name="${name}" type="checkbox" ${row?.[name]?"checked":""}><span>${label}</span></label>`;
   }else if(type==="file"){
    input=`<input name="${name}" type="file" accept="image/jpeg,image/png,image/webp,image/gif">`;
   }else{
    input=`<input name="${name}" type="${type}" value="${escapeHtml(row?.[name]??"")}" ${required?"required":""} ${type==="number"?'min="0"':''}>`;
   }
   return type==="boolean"?input:`<label class="field">${label}${input}</label>`;
  }).join("")+((key==="notes"||key==="gallery")&&row?.image_url?`<div class="upload-preview"><img src="${escapeHtml(row.image_url)}" alt="Pratinjau gambar"></div>`:"")+`<button class="btn primary full" type="submit">Simpan</button>`;
 $("modal").classList.remove("hidden");
 if(key==="notes"){
  const fileInput=$("dataForm").elements.image_file;
  fileInput.onchange=()=>{const file=fileInput.files[0];if(!file)return;const preview=$("dataForm").querySelector(".upload-preview")||document.createElement("div");preview.className="upload-preview";preview.innerHTML=`<img alt="Pratinjau gambar">`;if(!preview.parentNode)$("dataForm").insertBefore(preview,$("dataForm").querySelector("button"));preview.querySelector("img").src=URL.createObjectURL(file)};
 }
 if(key==="gallery"){
  const fileInput=$("dataForm").elements.image_file;
  fileInput.onchange=()=>{
   const file=fileInput.files[0];if(!file)return;
   const preview=$("dataForm").querySelector(".upload-preview")||document.createElement("div");
   preview.className="upload-preview";
   preview.innerHTML=`<img alt="Pratinjau foto galeri">`;
   if(!preview.parentNode)$("dataForm").insertBefore(preview,$("dataForm").querySelector("button"));
   preview.querySelector("img").src=URL.createObjectURL(file);
  };
 }
 $("dataForm").onsubmit=async e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(e.target));def.fields.filter(([, ,type])=>type==="boolean").forEach(([name])=>obj[name]=$("dataForm").elements[name].checked);delete obj.image_file; for(const k of Object.keys(obj))if(["planned","actual","amount","price","dp","paid","count","quantity"].includes(k)&&typeof obj[k]!=="boolean")obj[k]=Number(obj[k]||0);obj.workspace_id=workspace.id;
 if(key==="guests")obj.short_code=row?.short_code||generateShortCode();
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
 if(key==="gallery"){
  const file=$("dataForm").elements.image_file?.files[0];
  if(file){
   if(file.size>5242880)return toast("Ukuran foto maksimal 5 MB");
   const safeName=file.name.replace(/[^a-zA-Z0-9.-]/g,"-");
   const path=`${workspace.id}/gallery/${Date.now()}-${safeName}`;
   const upload=await db.storage.from("wedding-assets").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type||"image/jpeg"});
   if(upload.error)return toast("Gagal unggah foto galeri: "+upload.error.message);
   obj.image_url=db.storage.from("wedding-assets").getPublicUrl(path).data.publicUrl;
  }else if(row?.image_url){
   obj.image_url=row.image_url;
  }else{
   return toast("Pilih foto untuk galeri.");
  }
 }
 const result=row?await db.from(key).update(obj).eq("id",row.id):await db.from(key).insert(obj);
 if(result.error)return toast(result.error.message);
 $("modal").classList.add("hidden");
 const tableLabels={budget:"budget",savings:"tabungan",vendors:"vendor",tasks:"checklist",guests:"tamu",timeline:"timeline",notes:"catatan",gallery:"galeri",seserahan:"seserahan","marriage-docs":"berkas nikah"};
 const itemName=obj.name||obj.contributor||obj.title||tableLabels[key]||key;
 recordRecentActivity(row?"updated":"added",`${tableLabels[key]||key} "${itemName}"`);
 toast("Data berhasil disimpan");
 if(key==="guests")await refreshNotifications();
 if(key==="guests")notifyWeddingDataChanged();
 await render();
};
}
async function deleteRow(key,id){if(!confirm("Hapus data ini?"))return;const row=rows[key]?.find(item=>item.id===id);const {error}=await db.from(key).delete().eq("id",id);if(error)return toast(error.message);toast("Data dihapus");recordRecentActivity("deleted",`${key==="guests"?"tamu":key==="savings"?"tabungan":key==="vendors"?"vendor":key==="tasks"?"checklist":key} "${row?.name||row?.contributor||"-"}"`);if(key==="guests"){await refreshNotifications();notifyWeddingDataChanged()}await render()}
async function toggleTask(id,checked){const {error}=await db.from("tasks").update({status:checked?"Selesai":"Belum mulai"}).eq("id",id);if(error)toast(error.message);render()}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
init();
