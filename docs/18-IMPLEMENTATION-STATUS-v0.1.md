# 18 — État réel de la livraison v0.1.0

Cette page prévaut sur les documents de conception pour décrire les fonctionnalités réellement implémentées. La cible initiale n'est pas modifiée sans ADR : l'architecture actuelle constitue un prototype de validation, pas une release MVP P0–P3 certifiée.

| Lot | Implémentation | Validation / reste à faire |
|---|---|---|
| P0.1 | TypeScript strict, build, serveur local Node, tests natifs | Typecheck/build/test réussis ; monorepo pnpm, CI et React/Vite non intégrés (npm inaccessible) |
| P0.2 | AudioWorklet PCM, worker, Pitchy provenant du snapshot, FFT radix-2 locale, Audio Lab | DSP synthétique vérifié ; accès navigateur bloqué dans l'environnement, permissions et capture physique à valider |
| P0.3 | Contrats permettant un second détecteur | SwiftF0/ONNX non intégré : runtime absent, pas de comparaison neuronale ni de benchmark sur voix |
| P1.1 | Erreur en cents sans transposition, médianes pondérées, classifications, tolérances | Vecteurs normatifs et tests unitaires passent |
| P1.2 | Dénominateur fixe, rapport local, résultats incertains, export JSON | Schéma runtime `Report` provisoire, pas le `EvaluationReport` complet ; manque hashes du pipeline et frames, pas d'archivage de PCM |
| P2.1 | Modèle Song léger, tempo map, événements, sélection monodique | PPQ MIDI et temps testés ; rational exact et reprises pas implémentés |
| P2.2 | Adaptateur MusicXML score-partwise natif, MIDI 0/1 PPQ, synthèse sinusoïde | MusicXML rejette reprises/volta, appoggiatures, notes non pitchées ; MXL et OSMD absents ; parsing XML navigateur pas validé de bout en bout |
| P3.1 | Écoute, garde 500 ms, capture notée silencieuse, fenêtre fixe note 1,6 s, passage suivant manuel | Pas de FSM formelle, pas de mode attente illimitée/auto-validation ; repisse physique à tester |
| P3.2 | Rapports locaux, pseudonymes, comparaison compatible, export/effacement | localStorage provisoire au lieu de Dexie/IndexedDB ; pas de restauration ; test navigateur bloqué |
| P4.1 | Piano roll statique Canvas, playhead pendant chant et sélection de vitesse | Pas de karaoké audio simultané, paroles et partition standard non rendues, aucune mesure de rythme ; performances navigateur non mesurées |
| P4.2 | Non réalisé | UltraStar et audio associé |
| P5.1 | Décodage audio via Web Audio + worker, offset manuel, scoring temporel | Non testé de bout en bout, codecs selon navigateur, taille/durée limitée |
| P5.2 | Non réalisé | Alignement monotone libre, ancrages, validation annotée |
| P6/P7 | Non réalisé | Song Creator, PDF/MP3 vers partition, coach adaptatif |

## Écarts documentés

- Le prototype ne lance pas de backend. Le code d'UI est en TypeScript/DOM natif et l'application n'a aucune dépendance externe au runtime. `dist/` est fourni pour démarrer immédiatement. Le moteur utilise la source Pitchy avec un adaptateur FFT local (pas le package FFT.js). Les tests synthétiques ne constituent pas un benchmark de Pitchy upstream non modifié.
- Le support des notes est centré sur l'index des échantillons capturés. Le retard physique micro/sortie n'est pas calibré. Les frames invalides ou ambiguës sont exclues du calcul ; une note non mesurable reste au dénominateur. Le rapport est une évaluation Pitchy, pas une évaluation neuronale finale. La confiance et la couverture ne sont pas une preuve de justesse.
- Le score correspond à une chronologie fixe, non à une segmentation phonétique. Il n'est pas adapté à un enregistrement chanté librement dont on ignore le rythme. Les notes courtes, les transitions et les signaux faibles peuvent rester incertains. Aucun traitement polyphonique, aucune séparation vocale, aucun anti-repisse robuste. L'application ne joue pas la référence pendant une capture notée, mais ne peut garantir qu'un son externe n'est pas capté.
- Le MusicXML est un sous-ensemble documenté : sélection par part/voice/staff, notes/rest, divisions, backup/forward, liens tie explicites, transpose, tempo par part. Une part sans tempo commence à 100 BPM proposé à l'utilisateur. Les reprises/jumps sont rejetés. Les pistes polyphoniques sont écartées. Confirmer la voix et la référence avant tout score. Pas de validation MusicXML exhaustive. Les MIDI avec pitch bend non neutre ou SMPTE ne sont pas pris en charge ; contrôleurs et pédale non interprétés.
- Le refrain de démonstration est un extrait pédagogique simplifié de Jingle Bells (1857), sans enregistrement commercial ni paroles protégées. Aucune partition ou voix privée n'est intégrée.

## Validation observée

- `npm run build` et `npm run typecheck` : succès.
- `npm test` : 60/60 réussis, Node 22.16.0.
- Benchmark sur 12 sinusoïdes propres de deux secondes, 44,1/48 kHz, 82–880 Hz : voir `validation/benchmark.json` (calcul DSP seulement, pas de latence utilisateur, pas de voix).
- `tools/browser-smoke.py` : tenté avec Chromium et Playwright ; navigation locale bloquée par la politique administrateur (`net::ERR_BLOCKED_BY_ADMINISTRATOR`), aucune assertion de bout en bout exécutée. À refaire sur poste utilisateur, puis micro physique, bruit, écho, Safari/iOS et Android. Ne pas traiter cette livraison comme produit validé sur appareils.

## Prochaine itération recommandée

1. Exécuter le smoke test sur un ordinateur autorisant localhost, importer le MusicXML de Dégénérations, vérifier indépendamment la chronologie et les fréquences attendues. Ne pas ajouter les enregistrements privés à Git.
2. Ajouter SwiftF0/ONNX Web, valider la parité des sorties Python/Web et les signaux annotés ; mesurer les faux positifs, les erreurs d'octave et la latence réelle.
3. Remplacer le parseur MusicXML de sous-ensemble par un adaptateur conforme OSMD si ses gates passent. Migrer le stockage vers IndexedDB et versionner les rapports complets.
4. Développer le vrai wait mode et l'alignement contraint (ancrages temporels, insertions/suppressions, ambiguïté affichée) avant d'annoncer une analyse MP3 de chant libre.
