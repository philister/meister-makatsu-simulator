import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeatStrategies, rotateSeatStrategies } from '../src/lineup.js';

test('Spieleranzahlen werden in Sitzplätze umgewandelt', () => {
  const seats = buildSeatStrategies([
    { id: 'random', count: 2 },
    { id: 'low', count: 1 },
    { id: 'high', count: 0 },
  ]);
  assert.deepEqual(seats, ['random', 'random', 'low']);
  assert.equal(buildSeatStrategies([{ id: 'random', count: 6 }]).length, 6);
});

test('Spieleranzahlen und Gesamtspielerzahl werden validiert', () => {
  assert.throws(() => buildSeatStrategies([{ id: 'random', count: 1 }]), /zwischen 2 und 6/);
  assert.throws(() => buildSeatStrategies([{ id: 'random', count: 4 }, { id: 'low', count: 3 }]), /zwischen 2 und 6/);
  assert.throws(() => buildSeatStrategies([{ id: 'random', count: 7 }]), /zwischen 0 und 6/);
  assert.throws(() => buildSeatStrategies([{ id: 'random', count: 1.5 }, { id: 'low', count: 1 }]), /ganze Zahl/);
});

test('Sitzplätze rotieren auch mit doppelten Strategien', () => {
  const seats = ['random', 'random', 'low'];
  assert.deepEqual(rotateSeatStrategies(seats, 0), ['random', 'random', 'low']);
  assert.deepEqual(rotateSeatStrategies(seats, 1), ['random', 'low', 'random']);
  assert.deepEqual(rotateSeatStrategies(seats, 2), ['low', 'random', 'random']);
});
