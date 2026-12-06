# 13 — Tests, benchmarks et oracles

## Stratégie
Vitest pour fonctions pures et state machines ; Playwright Chromium/Firefox/WebKit pour parcours et fichiers ; tests physiques sur iOS Safari et Android Chrome (émulation seule insuffisante pour micro/latence). Python pytest pour validation de référence et outils optionnels. Tests synthétiques reproductibles par seed, PCM et annotation générés localement. Les sorties de détecteurs ne constituent pas une vérité terrain. Contrats de notation : [vecteurs](contracts/scoring-vectors.json).

| Suite | Cas minimaux | Acceptation |
|---|---|---|
| Pitch math | 220/440/880, ±25/50/100, ±200, triton, NaN, zéro, octaves strictes | Vecteurs exacts à 1e-6 cent |
| Scoring | faible couverture, traversée brève, note tenue, silence, trou, bruit, arrêt, mix d'erreurs | Counts exhaustifs, aucun faux succès, déterminisme |
| Time | tempo map, pause, seek, 44.1/48/96 kHz, resampling | Pas de dérive cumulative, remap correct |
| Import | reprises, fins, notes liées, anacrouse, transpose, polyphonie | Timeline attendue ou refus explicite |
| Alignment | accélération, ralentissement, extra/missing, répétés, +100/+200 cents | Pas de duplication, aucune compensation de tonalité, ambiguïté signalée |
| Audio | sinusoïde, harmoniques, bruit, vibrato, clipping, silence, repisse | Mesures rapportées par type ; silence numérique jamais accepté |
| Browser | permission, erreur, pause, offline, annulation, historique, export/delete | Parcours sans fuite de voix, UI cohérente |
| Security | zip bomb, path traversal, XML externe, fichier corrompu | Refus borné, pas de requête externe |

## Benchmark P0 — protocole
Construire dataset synthétique avec fréquences 65–1200 Hz sur grille log (A4 et demi-tons, décalages ±10/25/50/100/200), mixtures harmoniques et variations de timbre, vibrato 4–8 Hz, transitions et silences ; SNR 0/10/20/40 dB, amplitudes variées. Générer annotations exactes des frames et attaques ; exclure transitions uniquement si métrique stable explicitement définie, les reporter séparément. Ajouter corpus vocal autorisé avec F0/voisement annotés, tessitures adulte/enfant quand disponible, sans publier fichiers privés. Audio du projet peut servir de test de fumée privé, pas de vérité terrain sans annotation.

Comparer Pitchy, SwiftF0 Python (oracle du port, pas de F0 réel), SwiftF0 Web, TorchCREPE tiny/full, pYIN. Utiliser fréquences échantillonnées identiques ou remappées, même grille de timestamps, seuils propres aux détecteurs calibrés sur set séparé. Mesurer : RPA ±50 cents (octave stricte), RCA ±50 cents (octaves libres), erreur absolue médiane, P90, octave errors, précision/rappel de voisement, false voiced sur silence/bruit, taux non évaluable, erreurs sur notes courtes, temps réel factor, p50/p95 de latence, mémoire, CPU, taille téléchargée. Séparer résultats par fréquence, SNR, type et appareil. Conserver config JSON, hashes modèle/dataset, versions, OS, navigateur, CPU, sample rate. Ne pas comparer métriques calculées sur populations différentes sans le dire.

### Parity SwiftF0
Utiliser mêmes PCM 16 kHz pour Python et Web, tester sorties Hz/confidence, horodatage, frames aux frontières de 1875, contextes 11/10 et audio <256 échantillons. Tolérances initiales : fréquence relative ≤0,1% et confidence delta ≤0,01 sur frames valides ; expliquer exceptions numériques, mesurer % de cas. Tester ensuite rééchantillonnage séparément. Ne pas appeler une approximation « SwiftF0 équivalent » sans réussite de parity.

## Objectifs et gates
- P0 : silence numérique 0 succès, sur signal stable propre médiane erreur <5 cents (objectif à mesurer), latence live p95 <100 ms sur appareil cible, test 5 min sans perte non signalée. Mesurer réalité et documenter exceptions.
- P1 : 100% vecteurs normatifs et invariants ; test transposition +1/+2 demi-tons => aucune note acceptée à ±50 sur données exactes ; octave ±12 acceptée.
- P2 : toutes fixtures musicales supportées exactes ; comparer timelines et synthèse ; aucun échec silencieux.
- P3 : entraînement end-to-end sans réseau après préparation ; test de fuite de playback ; rapport reproductible.
- P5 : alignement sur annotations et tests adversariaux ; fixer seuils d'acceptation après baseline (pas d'affirmation de précision actuelle).

Objectifs UI : 60 FPS cible sur appareils de référence, aucun long blocage de thread UI durant analyse, startup/bundle mesurés, modèle lazy loaded. Rapports de benchmark sous `tools/benchmarks/results/<date>-<commit>/` (pas de voix brute). Publier scripts, métriques et limites, pas juste une moyenne. Les benchmarks comparatifs ne sont pas encore réalisés.
