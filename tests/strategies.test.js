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
