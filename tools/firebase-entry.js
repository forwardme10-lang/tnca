// Entry for js/vendor/firebase.js. Rebuild (see README → Nationals live page):
//   npm i firebase@10.14.1 esbuild && npx esbuild tools/firebase-entry.js --bundle --format=esm --minify --outfile=js/vendor/firebase.js
export { initializeApp } from 'firebase/app';
export { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, connectAuthEmulator } from 'firebase/auth';
export { getFirestore, initializeFirestore, doc, collection, onSnapshot, getDoc, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp, connectFirestoreEmulator, query, orderBy } from 'firebase/firestore';
