# Khorus 0.3.0 — attaques, alignement manuel, validation

## Changements

- `src/attacks.ts` : indice d’attaque basé sur les vallées d’énergie du RMS court. Fenêtres de 115 ms, seuil vallée/plateaux 0,32, espacement minimum 120 ms. Heuristique expérimentale, indépendante des notes attendues ; pas de détection phonétique. `attackRms` est calculé sur le support temporel court et non sur toute la fenêtre du détecteur.
- `src/alignment.ts` : version `pitch-blind-events-0.2`, segmentation enrichie par les indices d’énergie. L’algorithme ne consulte pas les hauteurs attendues pour assigner les segments. Les trous et ambiguïtés restent incertains.
- `src/manual-alignment.ts` : intervalles saisis en secondes relatives au passage, validation stricte des indices, durées, monotonie, unicité, bornes. Notes non renseignées au dénominateur. La confirmation explicite est requise. L’interface propose les intervalles détectés automatiquement et permet de lire l’audio original. Aucun déplacement de tonalité.
- `src/compare.ts` : garde de comparaison sur référence, moteur, paramètres, versions, mode et plage. Rapports automatiques libres toujours non comparables ; rapports manuels complets comparables conditionnellement à la qualité de l’annotation. Les anciens rapports sans version d’alignement ne sont pas comparables.
- `src/replay.ts` et `tools/replay.mjs` : export privé volontaire du détail des frames et des assignations. Rejoue exactement la notation sur les données figées, vérifie hash des frames et version du moteur. Aucun PCM enregistré durablement. N’atteste pas l’exactitude de la référence ou des frontières.
- `src/audio.ts` : génération de capture et annulation durant permission / chargement worklet, libération des pistes tardives, filtrage des événements de workers périmés. Ne prouve pas la gestion de toutes les interruptions physiques.
- `src/scoring.ts` : recherche binaire du premier frame utile pour chaque note, formule et version de notation inchangées.
- `tools/pitch-file.mjs`, `tools/voice-benchmark.py` : diagnostic indépendant hors ligne avec Praat (parselmouth), optionnel, sans stockage de voix. Ne pas utiliser une voix non annotée pour mesurer l’erreur de justesse réelle.

## Validation

108/108 tests Node (89 hérités + 19 nouveaux) et compilation stricte. Les tests historiques de diagnostic préservent volontairement la distinction entre réussite de hauteur dans des fenêtres et preuve d’attaque. Exemple : une note tenue peut encore donner quatre hauteurs conformes en mode synchronisé, mais pas quatre attaques observées. Le mode libre ne doit pas accorder ces quatre occurrences sans correspondance.

Benchmark : 20 signaux de deux secondes (4 fondamentales × 5 conditions : sinusoïde, harmoniques, seconde harmonique dominante, bruit SNR 10 dB, vibrato ±35 cents à 5 Hz), silence et bruit blanc. À ±50 cents avec octave stricte, Pitchy réussit 16/20 conditions sur toutes les frames, Praat 20/20. Avec seconde harmonique dominante à 660 Hz, Pitchy ne détecte pas de fréquence valide (harmonique au-dessus de la plage 1200 Hz). Avec octave libre, les trois autres cas de seconde harmonique dominante sont acceptés en hauteur. Les deux détecteurs renvoient zéro frame voisée pour silence et bruit blanc dans ce test. Pas de preuve de généralisation. Voir `validation/voice-benchmark-synthetic-v0.3.json`.

Deux MP3 réels non annotés analysés localement : accord inter-détecteurs élevé quand les deux détectent une voix, mais couverture différente. Pas de score musical, pas de données individuelles enregistrées dans le repo. Il faut annoter les syllabes et les fréquences de référence pour mesurer réellement la performance sur ces voix.

Chromium a été tenté et bloque la navigation locale avant la première assertion. ONNX Runtime n'est pas présent : SwiftF0 n'a pas été exécuté réellement. Tests navigateur, matériel et modèle toujours ouverts.

## Suite

Voir `20-REMAINING.md`. Cette version conserve TypeScript DOM, localStorage, le build autonome et l’adaptateur ONNX optionnel. Ne pas annoncer une application complète ou un moteur de chant libre validé. Aucun fichier vocal personnel ou partition privée dans le ZIP.
