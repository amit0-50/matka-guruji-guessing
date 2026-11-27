
import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  onAuthStateChanged, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, addDoc, getDocs, query, orderBy, where,
  serverTimestamp, doc, setDoc, getDoc, increment, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

const ADMIN_UIDS = ["ztbocL05miORvmWJucdEUhSX7C42"];
const SUPABASE_URL = "https://yfbtnxvxjbdstbzzwspx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_E4-BiiPOZDLcBZkf6UnR8g_XLVcxLCj";
const UPLOAD_FUNCTION = `${SUPABASE_URL}/functions/v1/smooth-api`;

let currentUser = null;
let siteSettings = { whatsapp: "", telegram: "", contact: "" };

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function view(id) {
  document.querySelectorAll(".view").forEach(x =>
    x.classList.toggle("hidden", x.id !== id)
  );
}

document.querySelectorAll("[data-view]").forEach(b =>
  b.addEventListener("click", () => view(b.dataset.view))
);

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
    if (s.exists()) siteSettings = { ...siteSettings, ...s.data() };
  } catch (e) {
    console.warn(e);
  }

  $("whatsappLink").href = siteSettings.whatsapp || "https://whatsapp.com";
  $("telegramLink").href = siteSettings.telegram || "https://t.me";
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
    const sortedPosts = snap.docs.sort((a, b) =>
  Number(!!b.data().pinned) - Number(!!a.data().pinned)
);
    const postIds = [];
    if (!sessionStorage.getItem("viewedPosts")) {
  sessionStorage.setItem("viewedPosts", JSON.stringify([]));
}

const viewedPosts = JSON.parse(sessionStorage.getItem("viewedPosts"));

    sortedPosts.forEach(d => {
      const p = d.data();
      const views = Number(p.views || 0);
      const isAdmin = currentUser && ADMIN_UIDS.includes(currentUser.uid);
      postIds.push(d.id);
      if (!viewedPosts.includes(d.id)) {
  updateDoc(doc(db, "posts", d.id), {
    views: increment(1)
  }).then(() => {
    viewedPosts.push(d.id);
    sessionStorage.setItem("viewedPosts", JSON.stringify(viewedPosts));
  }).catch(console.error);
}

     const el = document.createElement("article");
      el.className = "post";
      el.innerHTML = `
        <div class="postmeta">
          <span>🪷 MATKA GURUJI</span>
          <span>${p.createdAt?.toDate ? p.createdAt.toDate().toLocaleString("hi-IN") : "नई पोस्ट"}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p class="post-views">👁️ ${views} Views</p>
        <p>${esc(p.body)}</p>
        ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="पोस्ट फोटो">` : ""}
        
<div class="postactions">
  <button data-copy="${esc(d.id)}">📋 Copy</button>
  <button data-share="${esc(d.id)}">↗ Share</button>
  <button data-like="${esc(d.id)}">❤️ Like ${p.likes || 0}</button>
  ${isAdmin ? `
    <button data-edit-post="${esc(d.id)}">✏️ Edit</button>
    <button data-delete-post="${esc(d.id)}">🗑️ Delete</button>
    <button data-pin-post="${esc(d.id)}">${p.pinned ? "📌 Unpin" : "📌 Pin"}</button>
  ` : ""}
</div>

        <div class="comments-area">
          <h3>💬 कमेंट और रिप्लाई</h3>
          <div id="comments-${esc(d.id)}">लोड हो रहे हैं…</div>
          <textarea id="comment-input-${esc(d.id)}" rows="2" placeholder="अपना कमेंट लिखें…"></textarea>
          <button data-add-comment="${esc(d.id)}">कमेंट भेजें</button>
        </div>
      `;
      box.appendChild(el);
    });

    box.querySelectorAll("[data-copy]").forEach(b => {
      b.onclick = async () => {
        try {
          const d = await getDoc(doc(db, "posts", b.dataset.copy));
          const p = d.data();
          await navigator.clipboard.writeText(p.title + "\n" + p.body);
          alert("पोस्ट कॉपी हो गई।");
        } catch {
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
          if (navigator.share) await navigator.share(data);
          else {
            await navigator.clipboard.writeText(data.text);
            alert("पोस्ट कॉपी हो गई।");
          }
        } catch (e) {
          if (e.name !== "AbortError") alert("शेयर नहीं हो पाया।");
        }
      };
    });

    box.querySelectorAll("[data-like]").forEach(b => {
      
    // EDIT POST
    box.querySelectorAll("[data-edit-post]").forEach(b => {
      b.onclick = async () => {
        const postId = b.dataset.editPost;
        const postDoc = await getDoc(doc(db, "posts", postId));
        if (!postDoc.exists()) return alert("पोस्ट नहीं मिली।");

        const post = postDoc.data();
        const title = prompt("नया शीर्षक लिखें:", post.title || "");
        if (title === null) return;

        const body = prompt("नया पोस्ट टेक्स्ट लिखें:", post.body || "");
        if (body === null || !title.trim() || !body.trim()) {
          return alert("शीर्षक और टेक्स्ट खाली नहीं हो सकते।");
        }

        try {
          await updateDoc(doc(db, "posts", postId), {
            title: title.trim(),
            body: body.trim()
          });
          await loadPosts();
          alert("पोस्ट अपडेट हो गई।");
        } catch (e) {
          alert("पोस्ट अपडेट नहीं हुई: " + e.message);
        }
      };
    });

    // DELETE POST
    box.querySelectorAll("[data-delete-post]").forEach(b => {
      b.onclick = async () => {
        if (!confirm("क्या आप यह पोस्ट डिलीट करना चाहते हैं?")) return;

        try {
          await deleteDoc(doc(db, "posts", b.dataset.deletePost));
          await loadPosts();
          alert("पोस्ट डिलीट हो गई।");
        } catch (e) {
          alert("पोस्ट डिलीट नहीं हुई: " + e.message);
        }
      };
    });

    // PIN / UNPIN POST
    box.querySelectorAll("[data-pin-post]").forEach(b => {
      b.onclick = async () => {
        try {
          const postId = b.dataset.pinPost;
          const postDoc = await getDoc(doc(db, "posts", postId));
          if (!postDoc.exists()) return;

          await updateDoc(doc(db, "posts", postId), {
            pinned: !postDoc.data().pinned
          });

          await loadPosts();
        } catch (e) {
          alert("Pin बदल नहीं पाया: " + e.message);
        }
      };
    });
      
      b.onclick = async () => {
        if (!auth.currentUser) return alert("Like करने के लिए लॉगिन करें।");
        try {
          await updateDoc(doc(db, "posts", b.dataset.like), {
            likes: increment(1)
          });
          await loadPosts();
        } catch (e) {
          alert("Like नहीं हो पाया: " + e.message);
        }
      };
    });

    box.querySelectorAll("[data-add-comment]").forEach(b => {
      b.onclick = () => addComment(b.dataset.addComment);
    });

    await Promise.all(postIds.map(loadComments));
  } catch (e) {
    console.error(e);
    box.innerHTML = '<p class="muted">पोस्ट लोड नहीं हुईं। Firestore सेटअप और Rules जाँचें।</p>';
  }
}

async function addComment(postId, parentId = null) {
  try {
    if (!auth.currentUser) return alert("कमेंट करने के लिए पहले लॉगिन करें।");

    const input = $(parentId
      ? `reply-input-${parentId}`
      : `comment-input-${postId}`);

    const text = input.value.trim();

    if (!text) return alert("कमेंट खाली नहीं हो सकता।");
    if (text.length > 1000) return alert("कमेंट 1000 अक्षरों से छोटा रखें।");

    await addDoc(collection(db, "comments"), {
      postId,
      parentId,
      text,
      userId: auth.currentUser.uid,
      userName: auth.currentUser.displayName || auth.currentUser.email,
      createdAt: serverTimestamp()
    });

    input.value = "";
    await loadComments(postId);
  } catch (e) {
    alert("कमेंट नहीं भेजा गया: " + e.message);
  }
}

async function loadComments(postId) {
  const box = $(`comments-${postId}`);
  if (!box) return;

  try {
    const snap = await getDocs(
      query(collection(db, "comments"), where("postId", "==", postId))
    );

    const comments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    comments.sort((a, b) =>
      (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)
    );

    const mains = comments.filter(c => !c.parentId);

    if (!mains.length) {
      box.innerHTML = '<p class="muted">अभी कोई कमेंट नहीं है।</p>';
      return;
    }

    box.innerHTML = mains.map(c => {
      const replies = comments.filter(r => r.parentId === c.id);
      const canManage = auth.currentUser &&
        (auth.currentUser.uid === c.userId ||
         ADMIN_UIDS.includes(auth.currentUser.uid));

      return `
        <div class="comment">
          <b>👤 ${esc(c.userName)}</b>
          <p>${esc(c.text)}</p>
          ${canManage ? `
            <button data-edit-comment="${c.id}">✏️ Edit</button>
            <button data-delete-comment="${c.id}">🗑️ Delete</button>
          ` : ""}
          <div class="replies">
            ${replies.map(r => {
              const canEdit = auth.currentUser &&
                (auth.currentUser.uid === r.userId ||
                 ADMIN_UIDS.includes(auth.currentUser.uid));

              return `
                <div class="reply">
                  <b>↳ ${esc(r.userName)}</b>
                  <p>${esc(r.text)}</p>
                  ${canEdit ? `
                    <button data-edit-comment="${r.id}">✏️ Edit</button>
                    <button data-delete-comment="${r.id}">🗑️ Delete</button>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>
          <textarea id="reply-input-${c.id}" rows="2" placeholder="रिप्लाई लिखें…"></textarea>
          <button data-reply-comment="${c.id}" data-post="${postId}">रिप्लाई भेजें</button>
        </div>
      `;
    }).join("");

    box.querySelectorAll("[data-reply-comment]").forEach(b => {
      b.onclick = () => addComment(b.dataset.post, b.dataset.replyComment);
    });

    box.querySelectorAll("[data-edit-comment]").forEach(b => {
      b.onclick = async () => {
        const id = b.dataset.editComment;
        const old = comments.find(c => c.id === id);
        const updated = prompt("कमेंट बदलें:", old?.text || "");

        if (updated === null || !updated.trim()) return;
        if (updated.length > 1000) return alert("कमेंट 1000 अक्षरों से छोटा रखें।");

        try {
          await updateDoc(doc(db, "comments", id), {
            text: updated.trim()
          });
          await loadComments(postId);
        } catch (e) {
          alert("कमेंट एडिट नहीं हुआ: " + e.message);
        }
      };
    });

    box.querySelectorAll("[data-delete-comment]").forEach(b => {
      b.onclick = async () => {
        if (!confirm("क्या आप यह कमेंट डिलीट करना चाहते हैं?")) return;

        try {
          await deleteDoc(doc(db, "comments", b.dataset.deleteComment));
          await loadComments(postId);
        } catch (e) {
          alert("कमेंट डिलीट नहीं हुआ: " + e.message);
        }
      };
    });
  } catch (e) {
    console.error(e);
    box.innerHTML = '<p class="muted">कमेंट लोड नहीं हुए।</p>';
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

    const cred = await createUserWithEmailAndPassword(auth, email, password);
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

    if (!email || !password) throw Error("ईमेल और पासवर्ड भरें।");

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
    ? `लॉगिन: ${u.email}`
    : "आप लॉगिन नहीं हैं।";

  const admin = !!u && ADMIN_UIDS.includes(u.uid);
  $("adminTools").classList.toggle("hidden", !admin);
  $("adminLocked").classList.toggle("hidden", admin);

  loadPosts();
  if (admin) loadStats();
});

async function uploadImage(file) {
  if (!file) return "";
  if (!auth.currentUser) throw Error("पहले एडमिन लॉगिन करें।");
  if (file.size > 8 * 1024 * 1024) throw Error("फोटो 8 MB से छोटी रखें।");

  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) throw Error("केवल JPG, PNG, WEBP या GIF फोटो चुनें।");

  const token = await auth.currentUser.getIdToken();

  const form = new FormData();
  form.append("file", file);

  const response = await fetch(UPLOAD_FUNCTION, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_PUBLISHABLE_KEY
    },
    body: form
  });

  const result = await response.json();
  if (!response.ok) throw Error(result.error || "फोटो अपलोड नहीं हुई।");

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

    if (!title || !body) throw Error("शीर्षक और पोस्ट टेक्स्ट भरें।");

    const imageUrl = file ? await uploadImage(file) : "";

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
    const [users, posts] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "posts"))
    ]);

    $("userCount").textContent = users.size;
    $("postCount").textContent = posts.size;
  } catch (e) {
    console.warn(e);
  }
}

$("enableNotifications").onclick = () => {
  $("notifStatus").textContent =
    "Push notification के लिए अगला चरण Firebase Cloud Messaging सेटअप है।";
};

loadSettings();
loadPosts();
