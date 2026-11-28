
import { firebaseConfig } from "./firebase-config.js";
import {
  getMessaging,
  getToken,
  onMessage
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js";
console.log("MATKA GURUJI JS LOADED");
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
  where,
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
  increment,
  updateDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const messaging = getMessaging(app);

const VAPID_KEY = "BMovtu0krR5JwUgLneidYdZlUtk4k3xWuKA-eI9APUHCSPCgM5TShwKodPiJmzOX_3P8FrDM9_mAytvPLjb1lAA";
const $ = id => document.getElementById(id);
function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
}
const ADMIN_UIDS = ["ztbocL05miORvmWJucdEUhSX7C42"];

const SUPABASE_URL = "https://yfbtnxvxjbdstbzzwspx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_E4-BiiPOZDLcBZkf6UnR8g_XLVcxLCj";
const UPLOAD_FUNCTION = `${SUPABASE_URL}/functions/v1/smooth-api`;

let currentUser = null;
let siteSettings = { whatsapp: "", telegram: "", contact: "" };

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const isAdmin = () => !!currentUser && ADMIN_UIDS.includes(currentUser.uid);

function bind(id, event, handler) {
  const element = $(id);
  if (element) element.addEventListener(event, handler);
}

function getList(key) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveList(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(e);
  }
}

function view(id) {
  document.querySelectorAll(".view").forEach(element => {
    element.classList.toggle("hidden", element.id !== id);
  });
}


// NAVIGATION

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", () => view(button.dataset.view));
});

bind("refreshPosts", "click", loadPosts);


// LOGIN / REGISTER FORM SWITCH

bind("showLogin", "click", () => {
  $("loginForm")?.classList.remove("hidden");
  $("registerForm")?.classList.add("hidden");
  $("showLogin")?.classList.add("primary");
  $("showRegister")?.classList.remove("primary");
});

bind("showRegister", "click", () => {
  $("registerForm")?.classList.remove("hidden");
  $("loginForm")?.classList.add("hidden");
  $("showRegister")?.classList.add("primary");
  $("showLogin")?.classList.remove("primary");
});


// SITE SETTINGS

async function loadSettings() {
  try {
    const snapshot = await getDoc(doc(db, "site", "settings"));
    if (snapshot.exists()) {
      siteSettings = { ...siteSettings, ...snapshot.data() };
    }
  } catch (e) {
    console.warn("Settings error:", e);
  }

  if ($("whatsappLink")) {
    $("whatsappLink").href = siteSettings.whatsapp || "https://whatsapp.com";
  }

  if ($("telegramLink")) {
    $("telegramLink").href = siteSettings.telegram || "https://t.me";
  }

  if ($("contactLink")) {
    const number = String(siteSettings.contact || "").replace(/\D/g, "");
    $("contactLink").href = number ? `https://wa.me/${number}` : "https://wa.me/";
  }
}


// LOAD POSTS

async function loadPosts() {
  const box = $("posts");
  if (!box) return;

  box.innerHTML = '<p class="muted">पोस्ट लोड हो रही हैं…</p>';

  try {
    const snapshot = await getDocs(
      query(collection(db, "posts"), orderBy("createdAt", "desc"))
    );

    if (snapshot.empty) {
      box.innerHTML = '<p class="muted">अभी कोई पोस्ट नहीं है।</p>';
      return;
    }

    const posts = snapshot.docs.sort((a, b) =>
      Number(!!b.data().pinned) - Number(!!a.data().pinned)
    );

    box.innerHTML = "";

    const viewed = getList("viewedPosts");
    const postIds = [];

    posts.forEach(postDoc => {
      const postId = postDoc.id;
      const post = postDoc.data();
      postIds.push(postId);

      const views = Number(post.views || 0);
      const likes = Number(post.likes || 0);

      // Logged-in user view count
      if (auth.currentUser && !viewed.includes(postId)) {
        updateDoc(doc(db, "posts", postId), {
          views: increment(1)
        }).then(() => {
          viewed.push(postId);
          saveList("viewedPosts", viewed);
        }).catch(console.warn);
      }

      const date = post.createdAt?.toDate
        ? post.createdAt.toDate().toLocaleString("hi-IN")
        : "नई पोस्ट";

      const article = document.createElement("article");
      article.className = "post";

      article.innerHTML = `
        <div class="postmeta">
          <span>🪷 MATKA GURUJI</span>
          <span>${esc(date)}</span>
        </div>

        ${post.pinned ? "<p>📌 पिन की गई पोस्ट</p>" : ""}

        <h3>${esc(post.title)}</h3>
        <p class="post-views">👁️ ${views} Views</p>
        <p>${esc(post.body)}</p>

        ${post.imageUrl ? `
          <img src="${esc(post.imageUrl)}" alt="पोस्ट फोटो" loading="lazy">
        ` : ""}

        <div class="postactions">
          <button data-copy="${esc(postId)}">📋 Copy</button>
          <button data-share="${esc(postId)}">↗ Share</button>
          <button data-like="${esc(postId)}">❤️ Like ${likes}</button>

          ${isAdmin() ? `
            <button data-edit-post="${esc(postId)}">✏️ Edit</button>
            <button data-delete-post="${esc(postId)}">🗑️ Delete</button>
            <button data-pin-post="${esc(postId)}">
              ${post.pinned ? "📌 Unpin" : "📌 Pin"}
            </button>
          ` : ""}
        </div>

        <div class="comments-area">
          <h3>💬 कमेंट और रिप्लाई</h3>
          <div id="comments-${esc(postId)}">लोड हो रहे हैं…</div>
          <textarea id="comment-input-${esc(postId)}" rows="2"
  maxlength="60" style="resize:none"
  placeholder="अपना कमेंट लिखें…"></textarea>
          <button data-add-comment="${esc(postId)}">कमेंट भेजें</button>
        </div>
      `;

      box.appendChild(article);
    });


    // COPY

    box.querySelectorAll("[data-copy]").forEach(button => {
      button.onclick = async () => {
        try {
          const snap = await getDoc(doc(db, "posts", button.dataset.copy));
          if (!snap.exists()) return alert("पोस्ट नहीं मिली।");

          const p = snap.data();
          await navigator.clipboard.writeText(`${p.title || ""}\n${p.body || ""}`);
          alert("पोस्ट कॉपी हो गई।");
        } catch (e) {
          alert("कॉपी नहीं हो पाई।");
        }
      };
    });


    // SHARE

    box.querySelectorAll("[data-share]").forEach(button => {
      button.onclick = async () => {
        try {
          const snap = await getDoc(doc(db, "posts", button.dataset.share));
          if (!snap.exists()) return alert("पोस्ट नहीं मिली।");

          const p = snap.data();
          const data = {
            title: p.title || "MATKA GURUJI",
            text: `${p.title || ""}\n${p.body || ""}`,
            url: location.href
          };

          if (navigator.share) {
            await navigator.share(data);
          } else {
            await navigator.clipboard.writeText(data.text);
            alert("पोस्ट कॉपी हो गई।");
          }
        } catch (e) {
          if (e.name !== "AbortError") alert("शेयर नहीं हो पाया।");
        }
      };
    });


    // LIKE

    box.querySelectorAll("[data-like]").forEach(button => {
      button.onclick = async () => {
        if (!auth.currentUser) {
          return alert("Like करने के लिए लॉगिन करें।");
        }

        const postId = button.dataset.like;
        const key = "likedPosts_" + auth.currentUser.uid;
        const liked = getList(key);

        if (liked.includes(postId)) {
          return alert("आप इस session में यह पोस्ट Like कर चुके हैं।");
        }

        try {
          await updateDoc(doc(db, "posts", postId), {
            likes: increment(1)
          });

          liked.push(postId);
          saveList(key, liked);
          await loadPosts();
        } catch (e) {
          alert("Like नहीं हो पाया: " + e.message);
        }
      };
    });


    // EDIT POST

    box.querySelectorAll("[data-edit-post]").forEach(button => {
      button.onclick = async () => {
        if (!isAdmin()) return alert("केवल एडमिन यह कर सकता है।");

        try {
          const postId = button.dataset.editPost;
          const snap = await getDoc(doc(db, "posts", postId));
          if (!snap.exists()) return alert("पोस्ट नहीं मिली।");

          const post = snap.data();
          const title = prompt("नया शीर्षक:", post.title || "");
          if (title === null) return;

          const body = prompt("नया पोस्ट टेक्स्ट:", post.body || "");
          if (body === null) return;

          if (!title.trim() || !body.trim()) {
            return alert("शीर्षक और टेक्स्ट खाली नहीं हो सकते।");
          }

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

    box.querySelectorAll("[data-delete-post]").forEach(button => {
      button.onclick = async () => {
        if (!isAdmin()) return alert("केवल एडमिन यह कर सकता है।");
        if (!confirm("क्या आप यह पोस्ट डिलीट करना चाहते हैं?")) return;

        try {
          await deleteDoc(doc(db, "posts", button.dataset.deletePost));
          await loadPosts();
          alert("पोस्ट डिलीट हो गई।");
        } catch (e) {
          alert("पोस्ट डिलीट नहीं हुई: " + e.message);
        }
      };
    });


    // PIN / UNPIN

    box.querySelectorAll("[data-pin-post]").forEach(button => {
      button.onclick = async () => {
        if (!isAdmin()) return alert("केवल एडमिन यह कर सकता है।");

        try {
          const postId = button.dataset.pinPost;
          const snap = await getDoc(doc(db, "posts", postId));
          if (!snap.exists()) return alert("पोस्ट नहीं मिली।");

          await updateDoc(doc(db, "posts", postId), {
            pinned: !snap.data().pinned
          });

          await loadPosts();
        } catch (e) {
          alert("Pin नहीं बदल पाया: " + e.message);
        }
      };
    });


    // ADD COMMENT

    box.querySelectorAll("[data-add-comment]").forEach(button => {
      button.onclick = () => addComment(button.dataset.addComment);
    });

    await Promise.all(postIds.map(loadComments));

  } catch (e) {
    console.error("Posts load error:", e);
    box.innerHTML = '<p class="muted">पोस्ट लोड नहीं हुईं। Firestore सेटअप और Rules जाँचें।</p>';
  }
}


// ADD COMMENT / REPLY

async function addComment(postId, parentId = null) {
  try {
    if (!auth.currentUser) {
      return alert("कमेंट करने के लिए पहले लॉगिन करें।");
    }

    const input = $(parentId
      ? `reply-input-${parentId}`
      : `comment-input-${postId}`);

    if (!input) return;

    const text = input.value.trim();

    if (!text) return alert("कमेंट खाली नहीं हो सकता।");
    if (text.length > 60) return alert("कमेंट अधिकतम 60 अक्षरों का हो सकता है।");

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


// LOAD COMMENTS

async function loadComments(postId) {
  const box = $(`comments-${postId}`);
  if (!box) return;

  try {
    const snap = await getDocs(
      query(collection(db, "comments"), where("postId", "==", postId))
    );

    const comments = snap.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    comments.sort((a, b) =>
      (a.createdAt?.toMillis?.() || 0) -
      (b.createdAt?.toMillis?.() || 0)
    );

    const mains = comments.filter(c => !c.parentId);

    if (!mains.length) {
      box.innerHTML = '<p class="muted">अभी कोई कमेंट नहीं है।</p>';
      return;
    }

    box.innerHTML = mains.map(comment => {
      const replies = comments.filter(r => r.parentId === comment.id);

      const canManage = auth.currentUser &&
        (auth.currentUser.uid === comment.userId || isAdmin());

      return `
        <div class="comment">
          <b>👤 ${esc(comment.userName)}</b>
          <p>${esc(comment.text)}</p>

          ${canManage ? `
            <button data-edit-comment="${esc(comment.id)}">✏️ Edit</button>
            <button data-delete-comment="${esc(comment.id)}">🗑️ Delete</button>
          ` : ""}

          <div class="replies">
            ${replies.map(reply => {
              const canEditReply = auth.currentUser &&
                (auth.currentUser.uid === reply.userId || isAdmin());

              return `
                <div class="reply">
                  <b>↳ ${esc(reply.userName)}</b>
                  <p>${esc(reply.text)}</p>

                  ${canEditReply ? `
                    <button data-edit-comment="${esc(reply.id)}">✏️ Edit</button>
                    <button data-delete-comment="${esc(reply.id)}">🗑️ Delete</button>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>

          ${isAdmin() ? `
  <textarea id="reply-input-${esc(comment.id)}" rows="2"
    maxlength="60" style="resize:none"
    placeholder="रिप्लाई लिखें…"></textarea>

  <button data-reply-comment="${esc(comment.id)}"
    data-post="${esc(postId)}">रिप्लाई भेजें</button>
` : ""}
        </div>
      `;
    }).join("");


    // REPLY BUTTONS

    box.querySelectorAll("[data-reply-comment]").forEach(button => {
      button.onclick = () => addComment(
        button.dataset.post,
        button.dataset.replyComment
      );
    });


    // EDIT COMMENT

    box.querySelectorAll("[data-edit-comment]").forEach(button => {
      button.onclick = async () => {
        const id = button.dataset.editComment;
        const old = comments.find(c => c.id === id);

        if (!old) return;

        const updated = prompt("कमेंट बदलें:", old.text || "");
        if (updated === null || !updated.trim()) return;

        if (updated.trim().length > 60) {
  return alert("कमेंट अधिकतम 60 अक्षरों का हो सकता है।");
        }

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


    // DELETE COMMENT

    box.querySelectorAll("[data-delete-comment]").forEach(button => {
      button.onclick = async () => {
        if (!confirm("क्या आप यह कमेंट डिलीट करना चाहते हैं?")) return;

        try {
          await deleteDoc(doc(db, "comments", button.dataset.deleteComment));
          await loadComments(postId);
        } catch (e) {
          alert("कमेंट डिलीट नहीं हुआ: " + e.message);
        }
      };
    });

  } catch (e) {
    console.error("Comments error:", e);
    box.innerHTML = '<p class="muted">कमेंट लोड नहीं हुए।</p>';
  }
}


// REGISTER

bind("register", "click", async () => {
  try {
    const name = $("name")?.value.trim() || "";
    const phone = $("phone")?.value.trim() || "";
    const email = $("email")?.value.trim() || "";
    const password = $("password")?.value || "";

    if (!name || !phone || !email || password.length < 8) {
      throw Error("नाम, मोबाइल, ईमेल भरें और कम से कम 8 अक्षर का पासवर्ड रखें।");
    }

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(credential.user, {
      displayName: name
    });

    await setDoc(doc(db, "users", credential.user.uid), {
      name,
      phone,
      email,
      createdAt: serverTimestamp(),
      role: "user"
    });

    setText("authStatus", "अकाउंट बन गया और लॉगिन हो गया।");

  } catch (e) {
    setText("authStatus", e.message);
  }
});


// LOGIN

bind("login", "click", async () => {
  try {
    const email = $("loginEmail")?.value.trim() || "";
    const password = $("loginPassword")?.value || "";

    if (!email || !password) {
      throw Error("ईमेल और पासवर्ड भरें।");
    }

    await signInWithEmailAndPassword(auth, email, password);
    setText("authStatus", "लॉगिन सफल।");

  } catch (e) {
    setText("authStatus", e.message);
  }
});


// LOGOUT

bind("logout", "click", () => {
  signOut(auth).catch(e => alert(e.message));
});


// AUTH STATE

onAuthStateChanged(auth, async user => {
  currentUser = user;

  setText(
    "authStatus",
    user ? `लॉगिन: ${user.email}` : "आप लॉगिन नहीं हैं।"
  );

  const admin = isAdmin();

  $("adminNav")?.classList.toggle("hidden", !admin);
  $("adminTools")?.classList.toggle("hidden", !admin);
  $("adminLocked")?.classList.toggle("hidden", admin);

  if (user) {
    // लॉगिन या रजिस्ट्रेशन सफल होने पर Home
    view("home");
  } else {
    // लॉगआउट या नया विज़िटर: Register पहले दिखेगा
    view("account");

    $("registerForm")?.classList.remove("hidden");
    $("loginForm")?.classList.add("hidden");

    $("showRegister")?.classList.add("primary");
    $("showLogin")?.classList.remove("primary");
  }

  await loadPosts();

  if (admin) {
    await loadStats();
  }
});


// IMAGE UPLOAD

async function uploadImage(file) {
  if (!file) return "";

  if (!auth.currentUser || !isAdmin()) {
    throw Error("पहले एडमिन लॉगिन करें।");
  }

  if (file.size > 8 * 1024 * 1024) {
    throw Error("फोटो 8 MB से छोटी रखें।");
  }

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif"
  ];

  if (!allowed.includes(file.type)) {
    throw Error("केवल JPG, PNG, WEBP या GIF फोटो चुनें।");
  }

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

  if (!response.ok) {
    throw Error(result.error || "फोटो अपलोड नहीं हुई।");
  }

  if (!result.imageUrl) {
    throw Error("अपलोड से फोटो लिंक नहीं मिला।");
  }

  return result.imageUrl;
}


// PUBLISH POST

bind("publish", "click", async () => {
  try {
    if (!isAdmin()) {
      throw Error("केवल एडमिन पोस्ट प्रकाशित कर सकता है।");
    }

    const title = $("postTitle")?.value.trim() || "";
    const body = $("postBody")?.value.trim() || "";
    const file = $("postImage")?.files?.[0] || null;

    if (!title || !body) {
      throw Error("शीर्षक और पोस्ट टेक्स्ट भरें।");
    }

    const imageUrl = file ? await uploadImage(file) : "";

    await addDoc(collection(db, "posts"), {
      title,
      body,
      imageUrl,
      likes: 0,
      views: 0,
      pinned: false,
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid
    });
try {
  const idToken = await auth.currentUser.getIdToken();

  const notificationResponse = await fetch(
    "https://yfbtnxvxjbdstbzzwspx.supabase.co/functions/v1/send-notifications",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`,
        "apikey": "sb_publishable_E4-BiiPOZDLcBZkf6UnR8g_XLVcxLCj"
      },
      body: JSON.stringify({
        title: "मटका गुरुजी",
        body: "नई पोस्ट आ गई है। वेबसाइट खोलकर देखें।"
      })
    }
  );

  if (!notificationResponse.ok) {
    throw new Error("Notification request failed");
  }
} catch (error) {
  console.error("Notification error:", error);
}
    $("postTitle").value = "";
    $("postBody").value = "";
    $("postImage").value = "";

    await loadPosts();
    await loadStats();

    alert("पोस्ट प्रकाशित हो गई।");

  } catch (e) {
    alert("पोस्ट प्रकाशित नहीं हुई: " + e.message);
  }
});


// SAVE SETTINGS

bind("saveSettings", "click", async () => {
  try {
    if (!isAdmin()) {
      throw Error("केवल एडमिन सेटिंग बदल सकता है।");
    }

    await setDoc(doc(db, "site", "settings"), {
      whatsapp: $("setWhatsapp")?.value.trim() || "",
      telegram: $("setTelegram")?.value.trim() || "",
      contact: $("setContact")?.value.trim() || ""
    }, { merge: true });

    await loadSettings();
    alert("लिंक सेव हो गए।");

  } catch (e) {
    alert("सेटिंग सेव नहीं हुई: " + e.message);
  }
});


// ADMIN DASHBOARD STATS

async function loadStats() {
  if (!isAdmin()) return;

  try {
    const [users, posts] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "posts"))
    ]);

    let totalViews = 0;

    posts.forEach(post => {
      totalViews += Number(post.data().views || 0);
    });

    if ($("userCount")) $("userCount").textContent = users.size;
    if ($("postCount")) $("postCount").textContent = posts.size;
    if ($("totalViews")) $("totalViews").textContent = totalViews;

  } catch (e) {
    console.error("Dashboard stats error:", e);
  }
}


// NOTIFICATION PLACEHOLDER

bind("enableNotifications", "click", async () => {
  try {
    if (!auth.currentUser) throw new Error("पहले लॉगिन करें।");

    if (!("serviceWorker" in navigator) || !("Notification" in window)) {
      throw new Error("इस ब्राउज़र में नोटिफिकेशन सपोर्ट नहीं है।");
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error("नोटिफिकेशन की अनुमति नहीं मिली।");
    }

    const swRegistration = await navigator.serviceWorker.register("./firebase-messaging-sw.js");

    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swRegistration
    });

    if (!token) throw new Error("FCM टोकन नहीं मिला।");

    await setDoc(doc(db, "users", auth.currentUser.uid), {
      fcmToken: token,
      notificationsEnabled: true,
      notificationUpdatedAt: serverTimestamp()
    }, { merge: true });

    setText("notifStatus", "नोटिफिकेशन चालू हो गए।");
  } catch (e) {
    console.error("FCM setup error:", e);
    setText("notifStatus", "नोटिफिकेशन चालू नहीं हुए: " + e.message);
  }
});

// INITIAL SETTINGS LOAD

loadSettings().catch(console.error);
