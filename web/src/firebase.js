import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// These Firebase web settings are public client configuration. Privileged
// service-account keys and the GitHub token must never be placed here.
const firebaseConfig = {
  apiKey: 'AIzaSyAuzt7jLCdIjWJGBlZNz3PPxixh7HGlnJU',
  authDomain: 'philosophy-9ecf3.firebaseapp.com',
  projectId: 'philosophy-9ecf3',
  storageBucket: 'philosophy-9ecf3.firebasestorage.app',
  messagingSenderId: '367975863978',
  appId: '1:367975863978:web:bab59e72bf3a51086ca2d3',
  measurementId: 'G-XDJK7VK03D'
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
