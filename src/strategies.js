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
};

export function getStrategy(id) {
  const strategy = STRATEGIES[id];
  if (!strategy) {
    throw new Error(`Unbekannte Strategie: ${id}`);
  }
  return strategy;
}
