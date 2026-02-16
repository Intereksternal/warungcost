
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";

// ============================================================================
// KONFIGURASI FIREBASE
// ============================================================================

const firebaseConfig = {
  apiKey: "AIzaSyC-kyPRj_y8AeydpSEtYUKT3pnr_54uLeY",
  authDomain: "warungcost.firebaseapp.com",
  projectId: "warungcost",
  storageBucket: "warungcost.firebasestorage.app",
  messagingSenderId: "1092672636178",
  appId: "1:1092672636178:web:17ff78bfb8370af7005fcb",
  measurementId: "G-MBFK39P69P"
};

// Expose config for UI debugging
export const getFirebaseConfig = () => firebaseConfig;

// Initialize (Singleton)
let initError: string | null = null;

try {
    // Check if config is still placeholder
    if (firebaseConfig.apiKey.includes("REPLACE_WITH")) {
        initError = "Firebase Config belum di-setup. Buka file 'services/firebaseService.ts' dan masukkan config dari Firebase Console.";
        console.warn(initError);
    } else {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
    }
} catch (e: any) {
    console.error("Firebase init failed:", e);
    initError = e.message;
}

export const checkFirebaseConfig = () => {
    if (initError) return { ok: false, error: initError };
    return { ok: true };
};

export const loginWithGoogle = async () => {
    if (initError) throw new Error(initError);
    
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
        return await firebase.auth().signInWithPopup(provider);
    } catch (error: any) {
        console.error("Firebase Auth Error Full:", error);
        
        // Handle specific configuration errors
        if (error.code === 'auth/configuration-not-found' || error.code === 'auth/operation-not-allowed') {
            throw new Error("Login Google belum aktif. Buka Firebase Console -> Build -> Authentication -> Sign-in method -> Enable Google.");
        }
        
        // Handle Protocol/Environment Error (e.g. file:// or restricted iframe)
        if (error.code === 'auth/operation-not-supported-in-this-environment') {
            throw new Error("ENV_UNSUPPORTED");
        }
        
        if (error.code === 'auth/unauthorized-domain') {
            const domain = window.location.hostname || 'localhost';
            // Throw special format for UI to parse
            throw new Error(`DOMAIN_UNAUTHORIZED:${domain}`);
        }

        if (error.code === 'auth/popup-closed-by-user') {
            throw new Error("Login dibatalkan oleh user.");
        }
        
        throw error; 
    }
};

export const logout = async () => {
    await firebase.auth().signOut();
};

export const subscribeToAuth = (callback: (user: firebase.User | null) => void) => {
    return firebase.auth().onAuthStateChanged(callback);
};

// --- FIRESTORE SYNC ---

export const saveCloudSlot = async (userId: string, slotId: string, slotName: string, fullData: any, isAuto: boolean = false) => {
    const db = firebase.firestore();
    // Sanitize data (remove undefined)
    const cleanData = JSON.parse(JSON.stringify(fullData));
    
    await db.collection(`users/${userId}/slots`).doc(slotId).set({
        id: slotId,
        name: slotName,
        lastSynced: new Date().toISOString(),
        isAuto,
        data: cleanData
    });
};

export const deleteCloudSlot = async (userId: string, slotId: string) => {
    const db = firebase.firestore();
    await db.collection(`users/${userId}/slots`).doc(slotId).delete();
};

export const getCloudSlots = async (userId: string) => {
    const db = firebase.firestore();
    const snap = await db.collection(`users/${userId}/slots`).get();
    return snap.docs.map(d => d.data());
};

export const getCloudSlotData = async (userId: string, slotId: string) => {
    const db = firebase.firestore();
    const snap = await db.collection(`users/${userId}/slots`).doc(slotId).get();
    if (snap.exists) return snap.data()?.data;
    return null;
};
