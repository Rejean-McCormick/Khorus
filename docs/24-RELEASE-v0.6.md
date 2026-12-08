# Khorus v0.6.0 — transport, rythme et réécoute

Base : archive v0.5.0. TypeScript DOM natif, IndexedDB et moteur de justesse v1.1 inchangés dans leur principe. Cette version n'est pas un MVP certifié.

## Livré
- `src/transport.ts`, `src/audio.ts` : piste instrumentale MP3/WAV locale, sélection explicite du début correspondant à la première note sélectionnée, vitesse 100 % uniquement ; même origine sample-clock que la capture, arrêt avec fin/annulation de capture. Volume fixé à 45 %, pas de transposition ni time-stretch. Précondition : confirmation écouteurs et piste sans voix. Le logiciel ne sait pas vérifier ces déclarations. Diagnostic conditionnel visible, pas de persistance dans l'historique ni comparaison ou export des frames ; export volontaire du rapport diagnostique possible. La repisse acoustique peut contaminer ce diagnostic.
- `src/rhythm.ts` : indices d'attaque dérivés de `segmentVoice`, appariement monotone dans des cellules exclusives autour des attaques attendues, fenêtre max ±250 ms, seuil d'exactitude ±80 ms. Un événement ne satisfait jamais plusieurs notes ; non confirmé ≠ manqué ; notes non tentées dans le dénominateur. Correction temporelle déclarée ±500 ms, uniquement pour le diagnostic rythmique, jamais pour la justesse. Pas de calibration matérielle. Validation des compteurs à la restauration.
- `src/transport.ts` : réécoute opt-in du PCM du micro en WAV mono 16 bits, mémoire temporaire plafonnée, coupure au début/à la fin de la prise. Discontinuité ou valeur PCM invalide => réécoute indisponible, pas de samples fabriqués. Effacement explicite, lors de changement de référence/passage/mode, début d'une nouvelle prise et pagehide. Pas de stockage audio IndexedDB, pas d'export audio dédié.
- Diagnostic par fenêtre `agreementByNote` sur une capture finale SwiftF0 : temps commun, accords strict et octave libre, sans consulter la hauteur cible et sans fusion ni changement de score. Colonne de diagnostic dans le rapport. La comparaison historique superpose les écarts médians signés par note, pas les courbes vocales brutes ; trous conservés.
- `src/osmd-viewer.ts` : visualiseur optionnel d'un MusicXML original non compressé, séparé du modèle de scoring. Bundle à installer localement ; ne prétend pas couvrir les reprises, le rendu synchronisé, le MXL ou l'édition. Aucun chargement externe intentionnel. Limite 5 Mo, déclarations XML dangereuses et ressources externes refusées. Pas encore validé avec le bundle réel.
- `tools/test_server.py` et serveur Node : port 0 attribué par OS, lecture de l'adresse du processus lancé, HTTP vérifié et processus arrêté. Les trois anciens smoke tests sont migrés. Le test Swift exécute désormais tous les cas et produit les échecs de couverture sans les cacher. Un échec du modèle reste un code de sortie non nul.
- `tools/voice-benchmark-three.py` : mesure indépendante native SwiftF0/Pitchy/Praat sur PCM commun 16 kHz, entrées privées facultatives. Sortie locale agrégée, sans noms de fichiers, audio ni frames. Aucun score musical. Le script est syntaxiquement vérifié, non exécuté ici (ONNX Python absent).

## Validation
- Windows v0.5 : résultats fournis par l'utilisateur, 138/138 tests ; microphone simulé A4, maintien, WAV 2/2, persistance, Audio Lab, offline, mobile viewport, migration IndexedDB, édition et archive, conflit deux connexions : PASS. Pas de micro physique testé.
- Windows v0.5 SwiftF0 : 9/9 conditions de parité CPU/WASM ; aucune différence de masque sur les 95 frames centrales ; écart de hauteur max commun 0,21421 cent. 4/4 harmoniques 95/95 voix, erreur médiane Web max 3,80549 cents. Sinusoïde 220 Hz : 48/95 dans les deux runtimes, couverture 50,53 %, échec du seuil 80 %. Seuil de confiance 0,5 inchangé. Silence sans faux positif. Ces mesures ne démontrent pas la justesse sur voix humaine.
- v0.6 local : 149/149 tests Node, compilation stricte, benchmark sinusoïdes Pitchy exécuté, syntaxe Python vérifiée. Deux serveurs simultanés démarrés sur deux ports OS distincts. Chromium bloqué avant assertions (`ERR_BLOCKED_BY_ADMINISTRATOR`). Aucun vrai runtime ONNX/OSMD installé ici. Les nouveaux smoke tests doivent être exécutés sur le PC utilisateur. Aucune mesure personnelle, aucun audio privé inclus.

## Installation des extensions sur Windows
```powershell
npm install
npm install --no-save --package-lock=false onnxruntime-web@1.22.0 opensheetmusicdisplay@2.1.3
npm run setup:swift
npm run setup:osmd
npm test
npm run typecheck
python -m pip install playwright numpy onnxruntime praat-parselmouth
python -m playwright install chromium
python tools/browser-smoke.py
python tools/library-browser-smoke.py
python tools/karaoke-browser-smoke.py
python tools/osmd-browser-smoke.py
python tools/swift-browser-diagnostic.py
```
Swift diagnostic is expected to report the sine-220 failure if results reproduce. Do not relax thresholds or hide a regression. Optional packages are not included in the base ZIP. FFmpeg required for private recordings in the three-detector benchmark:
```powershell
python tools/voice-benchmark-three.py "C:\path\adult.mp3" "C:\path\child.mp3"
```
Keep local diagnostic files private. Benchmark compares detectors, not reference notes or true intonation.

## Gates still open
See `20-REMAINING.md`. Physical calibration and leakage rejection, real vocal annotations, fully automatic intra-phrase alignment, OSMD scoring integration, advanced MusicXML, pause/seek/loop, audio packages, PDF/MP3 creator and mobile release are not complete.
