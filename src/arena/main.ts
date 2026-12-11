// Cubitopia Arena entry (arena.html). ?seed=<n> replays a run's exact draft and enemy rolls.
import { ArenaBattler } from './ArenaBattler';

const seedParam = Number(new URLSearchParams(location.search).get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Date.now() % 2147483647;
new ArenaBattler(seed).start();
