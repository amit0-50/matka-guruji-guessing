import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp, doc, setDoc, getDoc, onSnapshot, increment, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app), storage=getStorage(app);
const $=id=>document.getElementById(id);
const ADMIN_UIDS=["ztbocL05miORvmWJucdEUhSX7C42"]; // अपनी Firebase Auth UID यहाँ जोड़ें; साथ में firestore.rules में भी जोड़ें।
let currentUser=null, siteSettings={whatsapp:"",telegram:"",contact:""};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function view(id){document.querySelectorAll(".view").forEach(x=>x.classList.toggle("hidden",x.id!==id));}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>view(b.dataset.view)));
$("refreshPosts").onclick=loadPosts;

async function loadSettings(){
  try{const s=await getDoc(doc(db,"site","settings"));if(s.exists())siteSettings={...siteSettings,...s.data()};}catch(e){console.warn(e)}
  $("whatsappLink").href=siteSettings.whatsapp||"https://whatsapp.com";
  $("telegramLink").href=siteSettings.telegram||"https://t.me";
  $("contactLink").href=siteSettings.contact?"https://wa.me/"+siteSettings.contact.replace(/\D/g,""):"https://wa.me/";
}
async function loadPosts(){
  const box=$("posts");box.innerHTML='<p class="muted">पोस्ट लोड हो रही हैं…</p>';
  try{
    const snap=await getDocs(query(collection(db,"posts"),orderBy("createdAt","desc")));
    if(snap.empty){box.innerHTML='<p class="muted">अभी कोई पोस्ट नहीं है।</p>';return;}
    box.innerHTML="";
    snap.forEach(d=>{const p=d.data(),el=document.createElement("article");el.className="post";
      el.innerHTML=`<div class="postmeta"><span>🪷 MATKA GURUJI</span><span>${p.createdAt?.toDate?p.createdAt.toDate().toLocaleString("hi-IN"):"नई पोस्ट"}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p>${p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="पोस्ट फोटो">`:""}<div class="postactions"><button data-copy="${esc(d.id)}">📋 Copy</button><button data-share="${esc(d.id)}">↗ Share</button><button data-like="${esc(d.id)}">❤️ Like ${p.likes||0}</button></div></div>`;
      box.appendChild(el);
    });
    box.querySelectorAll("[data-copy]").forEach(b=>b.onclick=async()=>{const d=await getDoc(doc(db,"posts",b.dataset.copy));const p=d.data();await navigator.clipboard.writeText(p.title+"\n"+p.body);alert("पोस्ट कॉपी हो गई।")});
    box.querySelectorAll("[data-share]").forEach(b=>b.onclick=async()=>{const d=await getDoc(doc(db,"posts",b.dataset.share));const p=d.data();const data={title:p.title,text:p.title+"\n"+p.body,url:location.href};if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(data.text);alert("पोस्ट कॉपी हो गई।")}});
    box.querySelectorAll("[data-like]").forEach(b=>b.onclick=async()=>{if(!auth.currentUser){alert("Like करने के लिए लॉगिन करें।");return}await updateDoc(doc(db,"posts",b.dataset.like),{likes:increment(1)});loadPosts()});
  }catch(e){box.innerHTML='<p class="muted">पोस्ट लोड नहीं हुईं। Firestore सेटअप और Rules जाँचें।</p>';console.error(e)}
}
$("register").onclick=async()=>{try{
  const name=$("name").value.trim(),phone=$("phone").value.trim(),email=$("email").value.trim(),password=$("password").value;
  if(!name||!phone||!email||password.length<8)throw Error("नाम, मोबाइल, ईमेल भरें और कम से कम 8 अक्षर का पासवर्ड रखें।");
  const cred=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(cred.user,{displayName:name});
  await setDoc(doc(db,"users",cred.user.uid),{name,phone,email,createdAt:serverTimestamp(),role:"user"});
  $("authStatus").textContent="अकाउंट बन गया और लॉगिन हो गया।";
}catch(e){$("authStatus").textContent=e.message}}
$("login").onclick=async()=>{try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);$("authStatus").textContent="लॉगिन सफल।"}catch(e){$("authStatus").textContent=e.message}}
$("logout").onclick=()=>signOut(auth);
onAuthStateChanged(auth,u=>{currentUser=u;$("authStatus").textContent=u?`लॉगिन: ${u.email} · UID: ${u.uid}`:"आप लॉगिन नहीं हैं।";const admin=!!u&&ADMIN_UIDS.includes(u.uid);$("adminTools").classList.toggle("hidden",!admin);$("adminLocked").classList.toggle("hidden",admin);if(admin)loadStats()});

$("publish").onclick=async()=>{try{
  const title=$("postTitle").value.trim(),body=$("postBody").value.trim(),file=$("postImage").files[0];
  if(!title||!body)throw Error("शीर्षक और पोस्ट टेक्स्ट भरें।");
  let imageUrl="";if(file){const path=`post-media/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const r=ref(storage,path);await uploadBytes(r,file);imageUrl=await getDownloadURL(r);}
  await addDoc(collection(db,"posts"),{title,body,imageUrl,likes:0,createdAt:serverTimestamp(),createdBy:currentUser.uid});
  $("postTitle").value=$("postBody").value="";$("postImage").value="";await loadPosts();alert("पोस्ट प्रकाशित हो गई।");
}catch(e){alert(e.message)}};
$("saveSettings").onclick=async()=>{try{await setDoc(doc(db,"site","settings"),{whatsapp:$("setWhatsapp").value.trim(),telegram:$("setTelegram").value.trim(),contact:$("setContact").value.trim()},{merge:true});await loadSettings();alert("लिंक सेव हो गए।")}catch(e){alert(e.message)}};
async function loadStats(){try{const [u,p]=await Promise.all([getDocs(collection(db,"users")),getDocs(collection(db,"posts"))]);$("userCount").textContent=u.size;$("postCount").textContent=p.size}catch(e){console.warn(e)}}
$("enableNotifications").onclick=()=>{$("notifStatus").textContent="वेब पुश नोटिफिकेशन सक्रिय करने के लिए Firebase Cloud Messaging VAPID key और service worker सेटअप अगला चरण है।"};
loadSettings();loadPosts();
