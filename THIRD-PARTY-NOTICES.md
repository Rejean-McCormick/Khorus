# Notices tierces

- Pitchy — Ian Johnson — 0BSD. Source : `https://github.com/ianprime0509/pitchy`, commit `d41851e038d05be4352245a4de414997b507cc53`, issu du snapshot utilisateur. `public/vendor/pitchy.js` contient le code original avec modification de l'import `fft.js` vers `./fft.js`. Licence originale : `public/vendor/Pitchy-LICENSE.txt`. L'adaptateur `public/vendor/fft.js` est une nouvelle implémentation radix-2 et n'est pas la bibliothèque FFT.js upstream.
- TypeScript 5.8.3 — outil de compilation uniquement (Apache-2.0). Il n'est pas redistribué dans cette archive.
- Mélodie d'entraînement de démonstration : extrait pédagogique simplifié de Jingle Bells, James Lord Pierpont, 1857. Pas d'enregistrement commercial ni paroles modernes.
- SwiftF0 — modèle ONNX MIT, source `https://github.com/lars76/swift-f0`, fichier `swift_f0/model.onnx` issu du snapshot. Licence dans `public/models/SwiftF0-LICENSE.txt`. SHA-256 `6385e8c2ebc3872e82c9ff5946228de44cd3be77a750ea53698b7dbfe94b0a22`. Contrat du modèle consulté ; adaptateur JS écrit pour Khorus. Le runtime ONNX Web n'est pas redistribué dans le ZIP de base. Si installé, conserver ses licences/notices. Les autres dépôts restent des références de conception.

- Praat / praat-parselmouth : outil Python facultatif appelé par le benchmark local, non redistribué. Vérifier les notices et licences de la version installée avant toute distribution intégrée. Aucun code Praat n’est copié dans le noyau.

- OpenSheetMusicDisplay — intégration optionnelle du bundle npm 2.1.3, non redistribué dans le ZIP. Conserver la licence BSD-3-Clause et les notices des dépendances copiées par `setup:osmd`; vérifier le contenu réel et les droits avant distribution. Le visualiseur est un adaptateur Khorus, sans copie de code OSMD.
