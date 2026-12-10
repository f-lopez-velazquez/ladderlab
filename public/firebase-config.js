// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyDbXG0pydkcy71qF3QFNzSLdXUoGxPsrWM",
  authDomain: "study-do.firebaseapp.com",
  projectId: "study-do",
  storageBucket: "study-do.firebasestorage.app",
  messagingSenderId: "1098557169487",
  appId: "1:1098557169487:web:4447c75f24d188366b2f3a"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Exponer globalmente en window para interoperabilidad con el programa CODEGO o iframes externos
if (typeof window !== "undefined") {
  window.firebaseApp = app;
  window.firebaseConfig = firebaseConfig;
}
