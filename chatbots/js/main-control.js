import { isConfigured } from '../../shared/firebase.js';
import { firestoreStore } from './store-firestore.js';
import { mountControl } from './control.js';
const root = document.getElementById('app');
if (isConfigured) mountControl(root, await firestoreStore({ instructor: true }));
else root.textContent = 'This page isn’t connected to a database yet.';
