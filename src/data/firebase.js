import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

// Firebase web configuration identifies the project. Access is governed by firestore.rules.
const liveConfig = {
  apiKey: 'AIzaSyBxJee1gkXqxX7zQ3liW9wTEX1R6OvvTJ0',
  authDomain: 'mwscoffee-8271f.firebaseapp.com',
  projectId: 'mwscoffee-8271f',
  storageBucket: 'mwscoffee-8271f.firebasestorage.app',
  messagingSenderId: '883051655874',
  appId: '1:883051655874:web:07400c52e374971baf815b',
  measurementId: 'G-VG816CGDHH',
}

const useEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true'
const config = useEmulators
  ? { apiKey: 'demo-mwscoffee-key', projectId: 'demo-mwscoffee', appId: 'demo-mwscoffee-web' }
  : liveConfig

function connectApp(name) {
  const app = initializeApp(config, name)
  const auth = getAuth(app)
  auth.languageCode = 'id'
  const db = getFirestore(app)

  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }

  return { auth, db }
}

export const shop = connectApp('mwscoffee-shop')
let admin

export function adminConnection() {
  admin ??= connectApp('mwscoffee-admin')
  return admin
}
