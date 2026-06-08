import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDVJTWLsCDIMGuPh9XGC6MVaTF-WznxZhg",
  authDomain: "car-rental-3e7a3.firebaseapp.com",
  projectId: "car-rental-3e7a3",
  storageBucket: "car-rental-3e7a3.firebasestorage.app",
  messagingSenderId: "805477321964",
  appId: "1:805477321964:web:801c93285912b9108029c9",
  measurementId: "G-3V16ZMNV9H"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
