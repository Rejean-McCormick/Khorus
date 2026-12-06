# 19 — Notes de version v0.2.0

## Audit v0.1 et corrections

A01 : build nettoyé et recompilé avant chaque `npm test`. Mutation reproduite (raw=0 : exit 1, 29 tests échouent). A02 : identités MIDI par SHA source + index de piste + canal. A03 : identités uniques, notes/tempo validés. A04 : les frames au-delà du cutoff ne contribuent plus ; le dénominateur temporel original n'est pas rétréci. A05 : validation config, chronologie et signaux. A06 : validation interne des données locales ; si invalides, ne pas écraser la sauvegarde, afficher une erreur. La restauration explicite peut la remplacer. A07 : le diagnostic chronologique 4/4 sur une tenue continue demeure vrai pour le mode synchronisé (hauteur seule) ; l'interface avertit, et le nouveau mode libre ne convertit pas une tenue en quatre segments. A08 : modèle SwiftF0 et adaptateur expérimentaux ; le problème harmonique de Pitchy n'est pas résolu ni validé sur voix. A09 : options UI 15/25/50 cents. Le moteur supporte toujours 100 pour compatibilité des anciens rapports, clairement diagnostiqué.

## Nouveaux modules

- `src/alignment.ts`: segmentation par voisement, trous et changement de hauteur observée (jamais la hauteur de la référence). Frontières de silence de 55 ms, changements observés de 75 cents confirmés sur plusieurs frames ; paramètres expérimentaux. DP monotone sur durée/attaque ; hypothèse de tempo global et offset estimés depuis première/dernière émission ; bande temporelle ; insertion/suppression avec coût 0,8 ; comparaison du meilleur chemin avec alternatives par occurrence. Si différence de coût < 0,15, ou coût de match > 0,55, note incertaine. Aucune transposition ; pas de division d'un segment entre plusieurs notes. Limite 1000 notes/segments et 250 000 cellules. Suppression non confirmée = incertitude. Choisir la plage et délimiter le fichier manuellement. Pas de détection phonétique, d'attaque énergétique/spectrale robuste ni de validation sur voix réelle. Un décalage rythmique non affine ou une segmentation erronée peut induire des correspondances fausses ; les marges ne sont pas des probabilités calibrées. Les rapports libres ne sont pas encore comparables automatiquement.
- `src/wait.ts`: maintien contigu 300 ms dans la tolérance, reset au silence/hors seuil/trou. Une note par tentative, cap 15 s, arrêt automatique sur maintien. Résultat de maîtrise distinct du score global de la tentative, qui peut rester faux/incertain malgré un maintien réussi. Suivant et nouvel essai manuels. Le score de wait n'est pas comparé aux autres modes.
- `src/mxl.ts`: lecture central directory, modes store/deflate, vérification CRC et taille, limites compressée/décompressée 10 Mo et 500 entrées, lecture de META-INF/container.xml sans extraire sur disque. ZIP64/chiffré/multi-volume non supportés. DOMParser réel non testé.
- `src/ultrastar.ts`: format monodique absolu TXT, BPM divisé en quarts de beat, paroles et exclusions rap/libres. Version 1.x : convention MIDI +48 issue du snapshot UltraStarScore ; pour legacy, plusieurs conventions sont proposées explicitement, aucune sélection automatique par score. Validation humaine obligatoire. Offset GAP/audio non associé ; duo/relatif/tempo change refusés. Corpus réel et conventions historiques à vérifier.
- `public/capture-worklet.js`, `src/audio.ts`: arrêt en deux étapes stop/flush/ack worklet puis worker ; délai expiré = erreur, pas rapport complet. Annulation job fichier, timeout 120 s, lecture attend `onended` au lieu d'un timer. Tests navigateur nécessaires.
- `src/storage.ts`: validation des sauvegardes, remplacement explicite par import JSON, suppression de rapport. localStorage reste provisoire.
- Rapports v1 avec champ facultatif `details` : référence, empreinte frames SHA-256, cutoff/offset, assignations/segments et maintien. Les frames brutes ne sont pas persistées ; l'empreinte n'est pas un mécanisme de relecture intégrale. Notation versionnée 1.1.0, pas de modification des anciens scores. Courbe brute masquée pour le mode libre, bornes assignées visibles dans tableau.

## SwiftF0 — intégration optionnelle, non validée

Modèle `public/models/swift-f0.onnx` copié du snapshot SwiftF0, SHA-256 `6385e8c2ebc3872e82c9ff5946228de44cd3be77a750ea53698b7dbfe94b0a22`. Licence MIT jointe. Contrat inspecté dans `SwiftF0/swift_f0/core.py`: entrée mono 16000 Hz, audio [1,N], fmin/fmax scalaires, sorties pitch/confidence, hop 256, fenêtres 1875 frames, contexte gauche 11, futur 10, silence peak <0,001. Adaptateur JS indépendant avec rééchantillonnage sinc fenêtré, masquage silence et support temporel par hop. Le test utilise un runtime simulé et vérifie uniquement les shapes, index, contexte et traitement silence. Aucune inférence neuronale exécutée ici.

Installation sur le PC (réseau nécessaire) :

```powershell
npm install --no-save --package-lock=false onnxruntime-web@1.22.0
npm run setup:swift
npm run build
npm start
```

Le script de setup vérifie la présence du fichier WASM module attendu et copie les artefacts du runtime local, sans CDN. La version npm et son layout restent à vérifier sur installation réelle. Le worker utilise le runtime WASM local (1 thread) et un import dynamique. Sélectionner SwiftF0 dans le mode fichier. Si indisponible, erreur explicite ; pas de fallback silencieux. Le runtime n'est pas inclus dans la distribution et son cache PWA n'est pas préchargé. Le micro direct utilise toujours Pitchy. À tester : parité Python/Web, resampling, durée, silencieux, voix enfant/adulte, erreurs d'octave, contraintes navigateur, licence/notice du runtime distribué.

## Validation / reproductibilité

Voir `validation/unit-tests-v0.2.txt`, `mutation-v0.2.txt`, `typecheck-v0.2.txt`, `benchmark-v0.2.json`, `browser-v0.2.txt`. Le smoke test a été actualisé pour vérifier la maîtrise (pas le score global) mais bloqué par la politique Chromium de cet environnement avant la première assertion. La suite Node inclut 60 tests historiques, 8 d'audit (dont 3 diagnostics, pas des critères corrigés), et 21 nouveaux tests (dont des mocks). Ne pas confondre réussite synthétique et précision sur voix.
