import { isConfigured } from '../../shared/firebase.js';
import { firestoreStore } from './store-firestore.js';
import { mountStudent } from './student.js';
const root = document.getElementById('app');
if (isConfigured) mountStudent(root, await firestoreStore());
else root.textContent = 'This page isn’t connected to a database yet.';
