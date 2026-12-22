// =====================================================================
//  הגדרות החיבור לענן (Firebase)
//  ---------------------------------------------------------------------
//  כל עוד השדות ריקים, האפליקציה עובדת ב"מצב ניסיון": הנתונים נשמרים
//  רק בטלפון/במחשב הזה. אחרי שפותחים Firebase (ראו המדריך GUIDE.md)
//  מדביקים כאן את הערכים, ואז כל המשתתפות רואות את אותם נתונים.
// =====================================================================

export const firebaseConfig = {
  apiKey: "AIzaSyC6lnw0U0u7sPyWZmStKcWzbTzMSe03Ogs",
  authDomain: "pzatza-4a647.firebaseapp.com",
  projectId: "pzatza-4a647",
  storageBucket: "pzatza-4a647.firebasestorage.app",
  messagingSenderId: "934789065888",
  appId: "1:934789065888:web:040a1545209309db8b6dc5"
};

// מפתח ציבורי להתראות לטלפון (Firebase → Project settings → Cloud Messaging → Web Push certificates).
// זה לא סוד – מותר שיהיה גלוי.
export const VAPID_KEY = "BHpWDL2JFsIUDm7SqrwZi4DgOoJXvvH6STRKTTCyJxM_Tlha9UN-vVlNfb6hqHci4esJ5j1Q1M_EC7NkNOVo9SY";

// שם "החדר" של האתגר בענן. אפשר להשאיר כמו שזה.
export const CHALLENGE_ID = "pzatza-2026";

// ברירות מחדל שנכנסות פעם אחת, בפתיחה הראשונה
export const DEFAULTS = {
  startDate: "2026-12-20",
  targetDate: "2027-01-23", // ט״ו בשבט – יעד משוער, אפשר לשנות באפליקציה
  specials: [
    { id: "roni-batmitzva", name: "בת המצווה של רוני", emoji: "🎉", date: "2026-12-30", kind: "batmitzva" },
    { id: "gili-birthday", name: "יום ההולדת של גילי", emoji: "🎂", date: "2027-01-20", kind: "birthday" }
  ]
};
