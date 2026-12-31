import { isConfigured } from '../../shared/firebase.js';
import { firestoreStore } from './store-firestore.js';
import { mountBoard } from './board.js';
const root = document.getElementById('app');
if (isConfigured) mountBoard(root, await firestoreStore({ instructor: true }));
else root.textContent = 'This page isn’t connected to a database yet.';
