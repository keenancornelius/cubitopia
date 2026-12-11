// ============================================
// CUBITOPIA ARENA — round-based battler for the browser and the Legion Arcade.
// Start with one unit, draft a new unit type after every won round, lose once and the run ends.
// Combat, animations, projectiles and mage element magic come from TitleScene's arena mode
// (the same simulator that runs behind the main menu); no buildings, economy or tech tree.
// ============================================

import { UnitType } from '../types';
import { UNIT_CONFIG } from '../game/entities/UnitFactory';
import { SeededRandom } from '../game/SeededRandom';
import { TitleScene, ARENA_UNIT_POOL } from '../engine/TitleScene';

/** Draft cards offered after each won round. */
const DRAFT_CHOICES = 3;
/** Rounds 1..LIGHT_ROUNDS draw enemies from the light pool so a lone first pick can win. */
const LIGHT_ROUNDS = 3;
const LIGHT_POOL: UnitType[] = [UnitType.WARRIOR, UnitType.ARCHER, UnitType.SCOUT, UnitType.MAGE, UnitType.RIDER];
const MAX_ENEMIES = 16;
const BEST_KEY = 'cubitopia_arena_best';

const UNIT_ICON: Partial<Record<UnitType, string>> = {
  [UnitType.WARRIOR]: '⚔️', [UnitType.ARCHER]: '🏹', [UnitType.RIDER]: '🐎',
  [UnitType.PALADIN]: '✝️', [UnitType.MAGE]: '🔮', [UnitType.ASSASSIN]: '🗡️',
  [UnitType.SHIELDBEARER]: '🛡️', [UnitType.BERSERKER]: '🪓', [UnitType.BATTLEMAGE]: '⚡',
  [UnitType.GREATSWORD]: '🗡', [UnitType.OGRE]: '👹', [UnitType.SCOUT]: '👁️',
  [UnitType.HEALER]: '💚',
};

const label = (t: UnitType): string => t.charAt(0).toUpperCase() + t.slice(1);

/** Enemy army for a round: one enemy per round number, heavier types after the opening rounds. */
export function enemyArmyFor(round: number, rng: SeededRandom): UnitType[] {
  const pool = round <= LIGHT_ROUNDS ? LIGHT_POOL : ARENA_UNIT_POOL;
  const count = Math.min(MAX_ENEMIES, round);
  return Array.from({ length: count }, () => rng.pick(pool));
}

/** DRAFT_CHOICES distinct unit types to choose from. */
export function draftChoices(rng: SeededRandom): UnitType[] {
  const pool = [...ARENA_UNIT_POOL];
  const picks: UnitType[] = [];
  while (picks.length < DRAFT_CHOICES && pool.length > 0) {
    picks.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  }
  return picks;
}

type Phase = 'draft' | 'battle' | 'over';

export class ArenaBattler {
  private readonly scene: TitleScene;
  private readonly rng: SeededRandom;
  private readonly ui: HTMLElement;
  private readonly hud: HTMLElement;
  private army: UnitType[] = [];
  private round = 1;
  private phase: Phase = 'draft';
  private roundToken = 0;
  private best = Number(storage(() => localStorage.getItem(BEST_KEY)) ?? 0) || 0;

  constructor(seed: number) {
    this.rng = new SeededRandom(seed);
    this.scene = new TitleScene({ mode: 'arena', onRoundEnd: (w, token) => this.onRoundEnd(w, token) });
    this.hud = el('div', 'arena-hud');
    this.ui = el('div', 'arena-panel');
    document.body.append(this.hud, this.ui);
  }

  start(): void {
    this.scene.start();
    this.showDraft('Pick your first unit');
  }

  // ── Draft: one tap adds a unit type and starts the next round ──
  private showDraft(title: string): void {
    this.phase = 'draft';
    this.renderHud();
    const cards = el('div', 'arena-cards');
    cards.append(...draftChoices(this.rng).map(t => this.card(t)));
    this.ui.replaceChildren(
      el('h1', '', title),
      el('p', 'arena-sub', this.round === 1
        ? 'Win a round to draft another unit. Lose once and the run ends.'
        : `Round ${this.round} next: ${Math.min(MAX_ENEMIES, this.round)} enemies`),
      cards,
    );
    this.ui.hidden = false;
  }

  private card(t: UnitType): HTMLButtonElement {
    const s = UNIT_CONFIG[t].stats;
    const b = el('button', 'arena-card') as HTMLButtonElement;
    b.type = 'button';
    b.append(
      el('span', 'arena-icon', UNIT_ICON[t] ?? '◆'),
      el('strong', '', label(t)),
      el('span', 'arena-stats', `HP ${s.maxHealth} · ATK ${s.attack} · RNG ${s.range}`),
    );
    b.addEventListener('click', () => this.pick(t), { once: true });
    return b;
  }

  private pick(t: UnitType): void {
    if (this.phase !== 'draft') return; // a second tap on a sibling card is ignored
    this.army.push(t);
    this.phase = 'battle';
    this.ui.hidden = true;
    this.roundToken = this.scene.startRound(this.army, enemyArmyFor(this.round, this.rng));
    this.renderHud();
  }

  // ── Round result ──
  private onRoundEnd(winner: 0 | 1, token: number): void {
    if (this.phase !== 'battle' || token !== this.roundToken) return; // stale round
    if (winner === 0) {
      this.post('round-won');
      this.round++;
      window.setTimeout(() => this.showDraft(`Round ${this.round - 1} won!`), 1200);
      return;
    }
    const won = this.round - 1;
    if (won > this.best) {
      this.best = won;
      storage(() => localStorage.setItem(BEST_KEY, String(won)));
    }
    this.phase = 'over';
    this.post('game-over');
    window.setTimeout(() => this.showGameOver(won), 1200);
  }

  private showGameOver(won: number): void {
    this.renderHud();
    const again = el('button', 'arena-btn', 'Play again') as HTMLButtonElement;
    again.type = 'button';
    again.addEventListener('click', () => {
      this.army = [];
      this.round = 1;
      this.showDraft('Pick your first unit');
    }, { once: true });
    this.ui.replaceChildren(
      el('h1', '', 'Defeated'),
      el('p', 'arena-sub', `Rounds won: ${won} · Best: ${this.best}`),
      again,
    );
    this.ui.hidden = false;
  }

  private renderHud(): void {
    this.hud.replaceChildren(
      el('span', 'arena-round', `Round ${this.round}`),
      el('span', 'arena-army', this.army.map(t => UNIT_ICON[t] ?? '◆').join(' ') || '·'),
      el('span', 'arena-best', `Best ${this.best}`),
    );
  }

  /** Legion Arcade embed: the host page listens for these (iframe parent only, no-op standalone). */
  private post(type: 'round-won' | 'game-over'): void {
    if (window.parent === window) return;
    window.parent.postMessage({ source: 'cubitopia-arena', type, round: this.round, best: this.best }, '*');
  }
}

function el(tag: string, cls: string, text?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

/** Sandboxed Arcade iframes can block storage; the best score then lasts for the session only. */
function storage<T>(fn: () => T): T | undefined {
  try { return fn(); } catch { return undefined; }
}
