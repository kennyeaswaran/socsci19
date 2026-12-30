import { isConfigured } from '../../shared/firebase.js';
import { fieldStore } from './store.js';
import { mountGuideControl } from './control.js';
const root = document.getElementById('app');
if (isConfigured) mountGuideControl(root, await fieldStore({ instructor: true }));
else root.textContent = 'This page isn’t connected to a database yet.';
