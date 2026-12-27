function pickRandom(items, rng) {
  return items[Math.floor(rng() * items.length)];
}

function pickExtreme(items, rng, direction) {
  const values = items.map((item) => item.value);
  const target = direction < 0 ? Math.min(...values) : Math.max(...values);
  return pickRandom(items.filter((item) => item.value === target), rng);
}

function pickClosest(items, rng, target) {
  const distance = (item) => Math.abs(item.value - target);
  const minimum = Math.min(...items.map(distance));
  return pickRandom(items.filter((item) => distance(item) === minimum), rng);
}

function currentMaxima(plays) {
  const maxima = {};
  for (const play of plays) {
    const { color, value } = play.card;
    maxima[color] = Math.max(maxima[color] ?? 0, value);
  }
  return maxima;
}

const CHIP_COUNT = { blue: 1, yellow: 2, purple: 1 };

function currentLeaders(plays) {
  const leaders = {};
  for (const play of plays) {
    const { color, value } = play.card;
    if (!leaders[color] || value >= leaders[color].value) {
      leaders[color] = { value, playerId: play.playerId };
    }
  }
  return leaders;
}

function maxBy(items, score) {
  return items.reduce((best, item) => (score(item) > score(best) ? item : best));
}

// Sicher ist eine Karte, die schon überboten ist oder deren Farbe der Spieler
// ohnehin gerade anführt.
function isSafe(card, leaders, playerId) {
  const leader = leaders[card.color];
  return leader !== undefined && (card.value < leader.value || leader.playerId === playerId);
}

// Gewichte aus Simulationen mit vier Spielern: beatChance ist die Chance, dass
// eine spätere Karte überbietet, discardValue der Nutzen pro abgeworfenem
// Kartenwert je Phase, purpleExtra der Nachteil, die nächste Runde zu eröffnen.
const CALCULATOR = {
  beatChance: 0.321,
  discardValue: { 1: 0.37, 2: 0.202, 3: 0.238 },
  purpleExtra: 0.642,
};

export const STRATEGIES = {
  random: {
    name: 'Zufall',
    description: 'Wählt bei jedem Zug zufällig eine Handkarte.',
    choose({ hand, rng }) {
      return pickRandom(hand, rng).id;
    },
  },
  low: {
    name: 'Immer niedrig',
    description: 'Spielt wiederholt die niedrigste verfügbare Karte.',
    choose({ hand, rng }) {
      return pickExtreme(hand, rng, -1).id;
    },
  },
  middle: {
    name: 'Immer mittel',
    description: 'Spielt Karten um den Mittelwert 4.',
    choose({ hand, rng }) {
      return pickClosest(hand, rng, 4).id;
    },
  },
  high: {
    name: 'Immer hoch',
    description: 'Spielt wiederholt die höchste verfügbare Karte.',
    choose({ hand, rng }) {
      return pickExtreme(hand, rng, 1).id;
    },
  },
  phase: {
    name: 'Phasenplan',
    description: 'Phase 1 hohe, Phase 2 mittlere und Phase 3 niedrige Karten.',
    choose({ hand, phase, rng }) {
      const target = phase === 1 ? 8 : phase === 2 ? 4 : 1;
      return pickClosest(hand, rng, target).id;
    },
  },
  adaptive: {
    name: 'Adaptiv',
    description: 'Meidet aktuelle Farbwinner; bei Gleichstand früh hohe und spät niedrige Karten.',
    choose({ hand, currentPlays, phase, rng }) {
      const maxima = currentMaxima(currentPlays);
      const scored = hand.map((card) => {
        const currentMax = maxima[card.color];
        let risk;
        if (currentMax === undefined) {
          risk = 1 + card.value / 8;
        } else if (card.value < currentMax) {
          risk = 0;
        } else if (card.value === currentMax) {
          risk = 2;
        } else {
          risk = 3 + (card.value - currentMax) / 8;
        }
        return { card, risk };
      });
      const minimum = Math.min(...scored.map((item) => item.risk));
      const candidates = scored.filter((item) => item.risk === minimum).map((item) => item.card);
      return pickExtreme(candidates, rng, phase === 3 ? -1 : 1).id;
    },
  },
  ruleOfThumb: {
    name: 'Faustregel',
    description: 'Phase 1 hohe Karten loswerden, Phase 2 sicher abwerfen, Phase 3 möglichst nichts mehr nehmen.',
    choose({ hand, currentPlays, phase, playerId }) {
      const leaders = currentLeaders(currentPlays);
      const safe = hand.filter((card) => isSafe(card, leaders, playerId));
      const risky = hand.filter((card) => !safe.includes(card));
      const takeValue = (card) => card.value - (card.color === 'yellow' ? 2 : 0);
      const bestTake = risky.length > 0 ? maxBy(risky, takeValue) : null;
      if (safe.length > 0) {
        const bestSafe = maxBy(safe, (card) => card.value);
        // In Phase 1 lohnt ein billiger Chip, wenn dafür eine viel höhere Karte weggeht.
        if (!bestTake || phase > 1 || bestSafe.value >= takeValue(bestTake) - 4) {
          return bestSafe.id;
        }
      }
      if (phase < 3) {
        return bestTake.id;
      }
      return maxBy(risky, (card) => -card.value - (card.color === 'yellow' ? 1.5 : 0)).id;
    },
  },
  calculator: {
    name: 'Rechner',
    description: 'Wägt bei jeder Karte die erwarteten Minuspunkte gegen den Nutzen des Abwerfens ab.',
    choose({ hand, currentPlays, phase, roundInPhase, playerId, playerCount }) {
      const leaders = currentLeaders(currentPlays);
      const remainingPlays = playerCount * 2 - currentPlays.length - 1;
      const isLastRound = phase === 3 && roundInPhase === 2;
      const discardValue = isLastRound ? 0 : CALCULATOR.discardValue[phase];
      const holdChance = (value) => (1 - (CALCULATOR.beatChance * (9 - value)) / 8) ** remainingPlays;
      const benefit = (card) => {
        const leader = leaders[card.color];
        const cost = (CHIP_COUNT[card.color] + (card.color === 'purple' ? CALCULATOR.purpleExtra : 0)) * phase;
        let risk = holdChance(card.value);
        if (leader && card.value < leader.value) {
          risk = 0;
        } else if (leader?.playerId === playerId) {
          risk -= holdChance(leader.value);
        }
        return discardValue * card.value - risk * cost;
      };
      return maxBy(hand, benefit).id;
    },
  },
};

export function getStrategy(id) {
  const strategy = STRATEGIES[id];
  if (!strategy) {
    throw new Error(`Unbekannte Strategie: ${id}`);
  }
  return strategy;
}
