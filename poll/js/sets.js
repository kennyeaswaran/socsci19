// Every question set the poll page can run. A new set is a file in ../sets/
// (see ai-use-survey.js for the format) added to this list.
import survey from '../sets/ai-use-survey.js';
import aiOrNot from '../sets/ai-or-not.js';
import falseStatement from '../sets/1b-false-statement.js';

export const SETS = [survey, aiOrNot, falseStatement];
export const setById = (id) => SETS.find((s) => s.id === id) || null;
