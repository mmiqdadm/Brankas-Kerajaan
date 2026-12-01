/// <reference types="vite/client" />
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCApI2xM7BUKVevfA6_qG66HKeVhN_2IxA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'formal-office-ndw25.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'formal-office-ndw25',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'formal-office-ndw25.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '417273961137',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:417273961137:web:661d5fc4ed89f8bcff6090',
};

export const FIRESTORE_DATABASE_ID =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || 'ai-studio-sekeluargasesurg-d91da7da-8311-400f-ba70-62abe04c9aad';

export const FIRESTORE_ROOMS_COLLECTION = 'brankas_rooms';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);
