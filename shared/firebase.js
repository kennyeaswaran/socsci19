// One Firebase connection for every live tool in this repository.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { firebaseConfig } from './firebase-config.js';

export const isConfigured = !!firebaseConfig;
export const app = isConfigured ? initializeApp(firebaseConfig) : null;
