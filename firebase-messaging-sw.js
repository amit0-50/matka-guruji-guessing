importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAzmzty1vTzhRjt40rmgrMCyqg08-rKW08",
  authDomain: "matka-guruji-guessing.firebaseapp.com",
  projectId: "matka-guruji-guessing",
  storageBucket: "matka-guruji-guessing.firebasestorage.app",
  messagingSenderId: "1034907057046",
  appId: "1:1034907057046:web:fc29e0204bed3f13633bb7"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  const title = payload.notification?.title || "मटका गुरुजी";
  const options = {
    body: payload.notification?.body || "नई पोस्ट आई है।",
    icon: "./icon-192.png"
  };

  self.registration.showNotification(title, options);
});
