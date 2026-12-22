// שירות רקע שמקבל התראות לטלפון גם כשהאפליקציה סגורה
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyC6lnw0U0u7sPyWZmStKcWzbTzMSe03Ogs",
  authDomain: "pzatza-4a647.firebaseapp.com",
  projectId: "pzatza-4a647",
  storageBucket: "pzatza-4a647.firebasestorage.app",
  messagingSenderId: "934789065888",
  appId: "1:934789065888:web:040a1545209309db8b6dc5"
});
const messaging = firebase.messaging();

// הודעות "data" (גיבוי): מציגות התראה בעצמנו
messaging.onBackgroundMessage(payload => {
  if (payload.notification) return; // ההתראה כבר מוצגת אוטומטית
  const d = payload.data || {};
  self.registration.showNotification(d.title || 'פצצה לחתונה 💣💍', {
    body: d.body || 'לא לשכוח לסמן את היום!',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    data: { link: d.link || './' },
    lang: 'he', dir: 'rtl'
  });
});

self.addEventListener('notificationclick', event => {
  const link = (event.notification.data && (event.notification.data.link || (event.notification.data.FCM_MSG && event.notification.data.FCM_MSG.fcmOptions && event.notification.data.FCM_MSG.fcmOptions.link))) || './';
  event.notification.close();
  event.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) return c.focus(); }
    return clients.openWindow(link);
  })());
});
