# Meister Makatsu Simulator

Eine abhängigkeitsfreie Web-App zum Vergleichen von Kartenstrategien in Meister Makatsu. Die App simuliert vollständige Partien mit zwei bis sechs Spielern und wertet Siege, Siegquoten mit 95%-Konfidenzintervallen, durchschnittliche Minuspunkte und Mediane aus.

## Start

```bash
npm start
```

Der Server bindet ausschließlich an `127.0.0.1:8080`. Danach die lokale Adresse im Browser öffnen.

## Tests

```bash
npm test
```

## Simulation

Für jede Strategie lässt sich die Anzahl Spieler von 0 bis 6 einstellen. Insgesamt müssen 2 bis 6 Spieler teilnehmen. Jede Partie verwendet diese Verteilung; über die Durchläufe rotieren die Sitzplätze, damit Startposition und Meister-Makatsu-Reihenfolge nicht einseitig begünstigt werden. Siegquoten und Punktestatistiken werden pro Spieler mit der jeweiligen Strategie berechnet. Alle Partien sind über den Startseed reproduzierbar.

Enthalten sind acht Strategien:

- Zufall
- Immer niedrig
- Immer mittel
- Immer hoch
- Phasenplan: hoch, mittel, niedrig
- Adaptiv: vermeidet aktuelle Farbwinner und berücksichtigt die Phase bei Gleichstand
- Faustregel: wird in Phase 1 hohe Karten los, wirft in Phase 2 sicher ab und meidet in Phase 3 jeden Chip
- Rechner: wägt bei jeder Karte die erwarteten Minuspunkte gegen den Nutzen des Abwerfens ab

Faustregel und Rechner sind auf Partien mit vier Spielern abgestimmt.

## Regelnmodell

Die Engine bildet die drei Phasen mit 6, 3 und 2 Runden ab. Reserven werden verdeckt gemischt und in der folgenden Phase als neues Deck verwendet. In Phase 3 bleiben nach der ersten Runde die beiden Handkarten erhalten und die letzten zwei Deckkarten werden gezogen. Blau und Lila vergeben einen Chip, Gelb zwei Chips. Die Chipwerte betragen in Phase 1 jeweils 1, in Phase 2 jeweils 2 und in Phase 3 jeweils 3 Minuspunkte. Bei Farbgleichstand gewinnt die zuletzt gespielte Karte. Lila vergibt zusätzlich den Meister Makatsu. Bei Gleichstand der Minderpunktzahl gewinnt der Meister-Makatsu-Spieler unabhängig vom Punktestand.
