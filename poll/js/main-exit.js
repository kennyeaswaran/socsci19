import { isConfigured } from '../../shared/firebase.js';
import { firestoreStore } from './store-firestore.js';
import { mountExitAdmin } from './exit-admin.js';
const root = document.getElementById('app');
if (isConfigured) mountExitAdmin(root, await firestoreStore({ instructor: true }));
else root.textContent = 'This page isn’t connected to a database yet.';
