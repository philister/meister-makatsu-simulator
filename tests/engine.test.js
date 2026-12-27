import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeck, determineWinner, evaluateRound, playGame } from '../src/engine.js';
import { STRATEGIES } from '../src/strategies.js';

test('Das Dojo-Deck enthält 24 eindeutige Karten', () => {
  const deck = createDeck();
  assert.equal(deck.length, 24);
  assert.equal(new Set(deck.map((card) => card.id)).size, 24);
  for (const color of ['blue', 'yellow', 'purple']) {
    assert.deepEqual(deck.filter((card) => card.color === color).map((card) => card.value), [1, 2, 3, 4, 5, 6, 7, 8]);
  }
});

test('Die Wertung nutzt höchste Karte, letzten Zug und Phasenmultiplikator', () => {
  const plays = [
    { playerId: 0, card: { id: 'blue-4', color: 'blue', value: 4 }, sequence: 1 },
    { playerId: 1, card: { id: 'blue-4', color: 'blue', value: 4 }, sequence: 2 },
    { playerId: 1, card: { id: 'yellow-8', color: 'yellow', value: 8 }, sequence: 3 },
    { playerId: 0, card: { id: 'purple-7', color: 'purple', value: 7 }, sequence: 4 },
  ];
  const { awards, purpleWinner } = evaluateRound(plays, 2);
  assert.equal(awards.find((award) => award.color === 'blue').playerId, 1);
  assert.equal(awards.find((award) => award.color === 'blue').points, 2);
  assert.equal(awards.find((award) => award.color === 'yellow').points, 4);
  assert.equal(awards.find((award) => award.color === 'purple').points, 2);
  assert.equal(purpleWinner, 0);
});

test('Partien sind mit demselben Seed reproduzierbar', () => {
  const strategies = [STRATEGIES.random.choose, STRATEGIES.low.choose, STRATEGIES.high.choose];
  const first = playGame({ seed: 'reproduzierbar', strategies });
  const second = playGame({ seed: 'reproduzierbar', strategies });
  assert.deepEqual(first, second);
});

test('Eine Partie enthält 6, 3 und 2 Runden mit zwei Karten pro Spieler', () => {
  const strategies = Object.values(STRATEGIES).slice(0, 6).map((strategy) => strategy.choose);
  const result = playGame({ seed: 42, strategies, includeLog: true });
  assert.equal(result.log.length, 11);
  assert.deepEqual(result.log.reduce((counts, round) => {
    counts[round.phase] = (counts[round.phase] ?? 0) + 1;
    return counts;
  }, {}), { 1: 6, 2: 3, 3: 2 });
  for (const round of result.log) {
    assert.equal(round.plays.length, strategies.length * 2);
  }
  assert.ok(result.scores.every((score) => score >= 0 && score <= 72));
  assert.ok(result.winner >= 0 && result.winner < strategies.length);
});

test('Ungültige Strategiezüge werden abgefangen', () => {
  assert.throws(() => playGame({ strategies: [() => 'unbekannt', () => 'unbekannt'] }), /ungültige Karte/);
});

test('Der Meister Makatsu entscheidet jeden Gleichstand der Minderpunktzahl', () => {
  assert.equal(determineWinner([4, 6, 8], 0), 0);
  assert.equal(determineWinner([5, 5, 8], 2), 2);
  assert.equal(determineWinner([5, 5, 8], 0), 0);
  assert.equal(determineWinner([3, 5, 5], 1), 0);
});
