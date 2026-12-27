import test from 'node:test';
import assert from 'node:assert/strict';
import { STRATEGIES } from '../src/strategies.js';

const hand = [
  { id: 'blue-1', color: 'blue', value: 1 },
  { id: 'yellow-8', color: 'yellow', value: 8 },
  { id: 'purple-4', color: 'purple', value: 4 },
];
const rng = () => 0;

test('Niedrige und hohe Strategien wählen die Extreme', () => {
  assert.equal(STRATEGIES.low.choose({ hand, rng }), 'blue-1');
  assert.equal(STRATEGIES.high.choose({ hand, rng }), 'yellow-8');
});

test('Mittel- und Phasenstrategien wählen den Zielwert', () => {
  assert.equal(STRATEGIES.middle.choose({ hand, rng }), 'purple-4');
  assert.equal(STRATEGIES.phase.choose({ hand, phase: 1, rng }), 'yellow-8');
  assert.equal(STRATEGIES.phase.choose({ hand, phase: 3, rng }), 'blue-1');
});

test('Zufall und Adaptiv liefern immer eine legale Karte', () => {
  const currentPlays = [{ playerId: 1, card: { id: 'blue-4', color: 'blue', value: 4 }, sequence: 1 }];
  for (const id of ['random', 'adaptive']) {
    const chosen = STRATEGIES[id].choose({ hand, currentPlays, phase: 2, rng });
    assert.ok(hand.some((card) => card.id === chosen));
  }
});

test('Faustregel wird in Phase 1 hohe Karten los und spielt danach sicher', () => {
  const choose = STRATEGIES.ruleOfThumb.choose;
  const blueFour = [{ playerId: 1, card: { id: 'blue-4', color: 'blue', value: 4 }, sequence: 1 }];
  assert.equal(choose({ hand, currentPlays: blueFour, phase: 1, playerId: 0 }), 'yellow-8');
  assert.equal(choose({ hand, currentPlays: blueFour, phase: 2, playerId: 0 }), 'blue-1');
  assert.equal(choose({ hand, currentPlays: [], phase: 3, playerId: 0 }), 'blue-1');
});

test('Faustregel und Rechner werfen in der selbst angeführten Farbe ab', () => {
  const ownYellow = [{ playerId: 0, card: { id: 'yellow-7', color: 'yellow', value: 7 }, sequence: 1 }];
  const context = { hand, currentPlays: ownYellow, phase: 2, roundInPhase: 1, playerId: 0, playerCount: 4 };
  assert.equal(STRATEGIES.ruleOfThumb.choose(context), 'yellow-8');
  assert.equal(STRATEGIES.calculator.choose(context), 'yellow-8');
});
