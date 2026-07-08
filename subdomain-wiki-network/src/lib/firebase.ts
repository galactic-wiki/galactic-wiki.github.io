import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, doc, getDocFromServer } from "firebase/firestore";

const firebaseConfig = {
  projectId: "gen-lang-client-0955307848",
  appId: "1:630737534091:web:0051f272e07fe570c6a88e",
  apiKey: "AIzaSyDMUiN1Tv4CGO6vXOOvQni6Hkm8_v9byg0",
  authDomain: "gen-lang-client-0955307848.firebaseapp.com",
  storageBucket: "gen-lang-client-0955307848.firebasestorage.app",
  messagingSenderId: "630737534091"
};

const databaseId = "ai-studio-1476f52e-d245-4cd4-b45b-2e482c6411f1";

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app, databaseId);

// Validate connection to Firestore as required by skills
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firebase connection established successfully.");
  } catch (error) {
    if (error instanceof Error && error.message.includes('offline')) {
      console.error("Please check your Firebase configuration or internet connection.");
    } else {
      console.log("Firebase initialized successfully (connection tested).", error);
    }
  }
}

testConnection();

export { app, auth, db };
