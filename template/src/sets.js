// The sets a shot can name. Only the ones a film uses are built.
// To add your own, write a maker like the two here (see references/sets.md for what a set must provide) and either
// list it below or return it from film/shots.js:  return { shots, events, sets: { kitchen: makeKitchen } }
import { makeClinic } from './clinic.js';
import { makeHospital } from './hospital.js';

export const SETS = { clinic: makeClinic, hospital: makeHospital };
