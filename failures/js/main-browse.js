import { isConfigured } from '../../shared/firebase.js';
import { firestoreStore } from './store-firestore.js';
import { mountBrowse } from './browse.js';
const root = document.getElementById('app');
if (isConfigured) mountBrowse(root, await firestoreStore());
else root.textContent = 'This page isn’t connected to a database yet.';
