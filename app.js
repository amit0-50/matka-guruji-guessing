import { firebaseConfig } from "./firebase-config.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
  increment,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);

const ADMIN_UIDS = ["ztbocL05miORvmWJucdEUhSX7C42"];

const SUPABASE_URL = "https://yfbtnxvxjbdstbzzwspx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_E4-BiiPOZDLcBZkf6UnR8g_XLVcxLCj";

const UPLOAD_FUNCTION =
  `${SUPABASE_URL}/functions/v1/smooth-api`;

let currentUser = null;
let siteSettings = {
  whatsapp: "",
  telegram: "",
  contact: ""
};

const esc = s =>
  String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

function view(id) {
  document.querySelectorAll(".view").forEach(x => {
    x.classList.toggle("hidden", x.id !== id);
  });
}

document.querySelectorAll("[data-view]").forEach(b => {
  b.addEventListener("click", () => view(b.dataset.view));
});

$("refreshPosts").onclick = loadPosts;

$("showLogin").onclick = () => {
  $("loginForm").classList.remove("hidden");
  $("registerForm").classList.add("hidden");
  $("showLogin").classList.add("primary");
  $("showRegister").classList.remove("primary");
};

$("showRegister").onclick = () => {
  $("registerForm").classList.remove("hidden");
  $("loginForm").classList.add("hidden");
  $("showRegister").classList.add("primary");
  $("showLogin").classList.remove("primary");
};

async function loadSettings() {
  try {
    const s = await getDoc(doc(db, "site", "settings"));
    if (s.exists()) {
      siteSettings = { ...siteSettings, ...s.data() };
    }
  } catch (e) {
    console.warn(e);
  }

  $("whatsappLink").href =
    siteSettings.whatsapp || "https://whatsapp.com";

  $("telegramLink").href =
    siteSettings.telegram || "https://t.me";

  $("contactLink").href = siteSettings.contact
    ? "https://wa.me/" + siteSettings.contact.replace(/\D/g, "")
    : "https://wa.me/";
}

async function loadPosts() {
  const box = $("posts");
  box.innerHTML = '<p class="muted">पोस्ट लोड हो रही हैं…</p>';

  try {
    const snap = await getDocs(
      query(collection(db, "posts"), orderBy("createdAt", "desc"))
    );

    if (snap.empty) {
      box.innerHTML = '<p class="muted">अभी कोई पोस्ट नहीं है।</p>';
      return;
    }

    box.innerHTML = "";

    snap.forEach(d => {
      const p = d.data();
      const el = document.createElement("article");
      el.className = "post";

      el.innerHTML = `
        <div class="postmeta">
          <span>🪷 MATKA GURUJI</span>
          <span>${p.createdAt?.toDate
            ? p.createdAt.toDate().toLocaleString("hi-IN")
            : "नई पोस्ट"}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.body)}</p>
        ${p.imageUrl
          ? `<img src="${esc(p.imageUrl)}" alt="पोस्ट फोटो">`
          : ""}
        <div class="postactions">
          <button data-copy="${esc(d.id)}">📋 Copy</button>
          <button data-share="${esc(d.id)}">↗ Share</button>
          <button data-like="${esc(d.id)}">❤️ Like ${p.likes || 0}</button>
        </div>
      `;

      box.appendChild(el);
    });

    box.querySelectorAll("[data-copy]").forEach(b => {
      b.onclick = async () => {
        try {
          const d = await getDoc(doc(db, "posts", b.dataset.copy));
          const p = d.data();
          await navigator.clipboard.writeText(
            p.title + "\n" + p.body
          );
          alert("पोस्ट कॉपी हो गई।");
        } catch (e) {
          alert("कॉपी नहीं हो पाई।");
        }
      };
    });

    box.querySelectorAll("[data-share]").forEach(b => {
      b.onclick = async () => {
        try {
          const d = await getDoc(doc(db, "posts", b.dataset.share));
          const p = d.data();

          const data = {
            title: p.title,
            text: p.title + "\n" + p.body,
            url: location.href
          };

          if (navigator.share) {
            await navigator.share(data);
          } else {
            await navigator.clipboard.writeText(data.text);
            alert("पोस्ट कॉपी हो गई।");
          }
        } catch (e) {
          console.warn(e);
        }
      };
    });

    box.querySelectorAll("[data-like]").forEach(b => {
      b.onclick = async () => {
        if (!auth.currentUser) {
          alert("Like करने के लिए लॉगिन करें।");
          return;
        }

        try {
          await updateDoc(doc(db, "posts", b.dataset.like), {
            likes: increment(1)
          });
          await loadPosts();
        } catch (e) {
          alert("Like नहीं हो पाया।");
        }
      };
    });

  } catch (e) {
    box.innerHTML =
      '<p class="muted">पोस्ट लोड नहीं हुईं। Firestore सेटअप और Rules जाँचें।</p>';
    console.error(e);
  }
}

$("register").onclick = async () => {
  try {
    const name = $("name").value.trim();
    const phone = $("phone").value.trim();
    const email = $("email").value.trim();
    const password = $("password").value;

    if (!name || !phone || !email || password.length < 8) {
      throw Error("नाम, मोबाइल, ईमेल भरें और कम से कम 8 अक्षर का पासवर्ड रखें।");
    }

    const cred = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(cred.user, { displayName: name });

    await setDoc(doc(db, "users", cred.user.uid), {
      name,
      phone,
      email,
      createdAt: serverTimestamp(),
      role: "user"
    });

    $("authStatus").textContent = "अकाउंट बन गया और लॉगिन हो गया।";

  } catch (e) {
    $("authStatus").textContent = e.message;
  }
};

$("login").onclick = async () => {
  try {
    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    if (!email || !password) {
      throw Error("ईमेल और पासवर्ड भरें।");
    }

    await signInWithEmailAndPassword(auth, email, password);
    $("authStatus").textContent = "लॉगिन सफल।";

  } catch (e) {
    $("authStatus").textContent = e.message;
  }
};

$("logout").onclick = () => signOut(auth);

onAuthStateChanged(auth, u => {
  currentUser = u;

  $("authStatus").textContent = u
    ? `लॉगिन: ${u.email} · UID: ${u.uid}`
    : "आप लॉगिन नहीं हैं।";

  const admin = !!u && ADMIN_UIDS.includes(u.uid);

  $("adminTools").classList.toggle("hidden", !admin);
  $("adminLocked").classList.toggle("hidden", admin);

  if (admin) loadStats();
});

async function uploadImage(file) {
  if (!currentUser) {
    throw Error("पहले एडमिन अकाउंट से लॉगिन करें।");
  }

  if (file.size > 8 * 1024 * 1024) {
    throw Error("फोटो 8 MB से छोटी होनी चाहिए।");
  }

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif"
  ];

  if (!allowed.includes(file.type)) {
    throw Error("केवल JPG, PNG, WEBP या GIF फोटो अपलोड करें।");
  }

  const token = await currentUser.getIdToken();
  const form = new FormData();
  form.append("file", file);

  const response = await fetch(UPLOAD_FUNCTION, {
    method: "POST",
    headers: {
      "apikey": SUPABASE_PUBLISHABLE_KEY,
      "Authorization": `Bearer ${token}`
    },
    body: form
  });

  const result = await response.json();

  if (!response.ok || !result.imageUrl) {
    throw Error(result.error || "फोटो अपलोड नहीं हो पाई।");
  }

  return result.imageUrl;
}

$("publish").onclick = async () => {
  try {
    if (!currentUser || !ADMIN_UIDS.includes(currentUser.uid)) {
      throw Error("केवल एडमिन पोस्ट प्रकाशित कर सकता है।");
    }

    const title = $("postTitle").value.trim();
    const body = $("postBody").value.trim();
    const file = $("postImage").files[0];

    if (!title || !body) {
      throw Error("शीर्षक और पोस्ट टेक्स्ट भरें।");
    }

    $("publish").disabled = true;
    $("publish").textContent = "पोस्ट अपलोड हो रही है…";

    let imageUrl = "";

    if (file) {
      imageUrl = await uploadImage(file);
    }

    await addDoc(collection(db, "posts"), {
      title,
      body,
      imageUrl,
      likes: 0,
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid
    });

    $("postTitle").value = "";
    $("postBody").value = "";
    $("postImage").value = "";

    await loadPosts();
    alert("पोस्ट प्रकाशित हो गई।");

  } catch (e) {
    alert(e.message);
  } finally {
    $("publish").disabled = false;
    $("publish").textContent = "पोस्ट प्रकाशित करें";
  }
};

$("saveSettings").onclick = async () => {
  try {
    if (!currentUser || !ADMIN_UIDS.includes(currentUser.uid)) {
      throw Error("केवल एडमिन सेटिंग बदल सकता है।");
    }

    await setDoc(doc(db, "site", "settings"), {
      whatsapp: $("setWhatsapp").value.trim(),
      telegram: $("setTelegram").value.trim(),
      contact: $("setContact").value.trim()
    }, { merge: true });

    await loadSettings();
    alert("लिंक सेव हो गए।");

  } catch (e) {
    alert(e.message);
  }
};

async function loadStats() {
  try {
    const [u, p] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "posts"))
    ]);

    $("userCount").textContent = u.size;
    $("postCount").textContent = p.size;

  } catch (e) {
    console.warn(e);
  }
}

$("enableNotifications").onclick = () => {
  $("notifStatus").textContent =
    "पुश नोटिफिकेशन सेटअप अभी बाकी है।";
};

loadSettings();
loadPosts();
