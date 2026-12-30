import { isConfigured } from '../../shared/firebase.js';
import { fieldStore, memoryStore } from './store.js';
import { mountGuide } from './page.js';
// ?phase=test or ?phase=key shows that phase without the database, in case it can't be reached in class.
const override = new URLSearchParams(location.search).get('phase');
const root = document.getElementById('app');
mountGuide(root, isConfigured && !override ? await fieldStore() : memoryStore(), { override });
