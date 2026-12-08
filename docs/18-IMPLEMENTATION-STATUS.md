# 18 — État de livraison Khorus 0.6.0

Les docs 01–17 décrivent la cible. Cette page et [la note de version](23-RELEASE-v0.5.md) décrivent le code effectivement livré. L'[état v0.1](18-IMPLEMENTATION-STATUS-v0.1.md) est archivé. Le [backlog](20-REMAINING.md) est la liste de reprise pour l'agent. Le build n'est pas un MVP certifié P0–P3.

| Lot | État hérité v0.2.0 + v0.3.0 | Gate restant |
|---|---|---|
| P0.1 | Build propre avant les tests, TypeScript strict, serveur Node, 138 tests | Lockfile, CI, migration React/Vite/pnpm |
| P0.2 | Capture par index audio, Pitchy, stop/flush/ack, timeouts explicites | Micro et cycle de vie sur navigateurs physiques, calibration, buffers bornés |
| P0.3 | Modèle SwiftF0 MIT, adaptateur ONNX pour fichier et capture micro finale, resampling, diagnostic inter-détecteurs, tests simulés | Installer le runtime, vérifier le modèle réel, benchmark comparatif voix et parité Python/JS ; live et fusion des moteurs absents |
| P1.1 | Validation config, chronologie, identités et cutoff; notation v1.1.0 | Tester qualité harmonique et signal réel |
| P1.2 | Dénominateur fixe, avertissements visibles, hash frames et référence, bornes et alignement exportés | Export privé de frames et replay implémentés ; hashes versions de prétraitement, score officiel fixe si assistance activée, rapport complet |
| P2.1 | Song léger, identité MIDI piste/canal, tempo strictement monotone | Modèle canonique rationnel, reprises, tempo global, corpus XML |
| P2.2 | MIDI, MusicXML sous-ensemble, décompression MXL bornée + CRC | Portée simplifiée disponible ; OSMD, validation DOM et rendu réel, fixtures de notation complexes |
| P3.1 | Note unique et coach multi-notes avec maintien 300 ms, retry/skip, relâchement, export maîtrise distincte du score | Historique coach fin/arrêt codé ; calibration du relâchement, navigateur et repisse |
| P3.2 | IndexedDB natif, migration, révision transactionnelle, suppression profil/chanson/rapport, restauration | Validation navigateur, récupération brute, quota, schéma par entités et OPFS |
| P4.1 | Piano roll, paroles importées affichées selon espace, transport de référence | Vrai karaoké avec accompagnement, rythme/attaques, visualisation fluide |
| P4.2 | UltraStar monodique, événements non pitchés exclus, choix explicite convention legacy | Versions, corpus, piste audio GAP, droits et bibliothèque |
| P5.1 | MP3/WAV synchronisé, début/fin, annulation, timeout, partiel | Codecs et capture/decode navigateur, UX |
| P5.2 | Segmentation expérimentale énergie + DP temporel ; ancrages de phrase, intervalles manuels et comparaison conditionnelle | Tempo intra-phrase automatique, spectral/phonèmes, vérité terrain |
| P6/P7 | Non réalisé au-delà des importateurs et du maintien | Song Creator, PDF/MP3 vers mélodie, ABC, édition, coach adaptatif |

## Validation observée v0.3 (historique)
- `npm test`: 108/108, build exécuté avant les tests. Le test de mutation raw=0 entraîne 29 échecs, puis le code correct est restauré et la suite repasse.
- `npm run typecheck`: succès. Benchmark Pitchy synthétique relancé (pas une mesure de justesse humaine).
- Chromium : `ERR_BLOCKED_BY_ADMINISTRATOR` avant les assertions, donc pas de validation UI/audio E2E. MXL est testé avec DOM simulé, SwiftF0 avec runtime simulé. Ne pas interpréter ces tests comme des preuves de compatibilité réelle.
- Les résultats v0.2 et v0.3 sont dans [validation](validation/). Aucun audio personnel ni partition personnelle n'est inclus. Le code UI reste DOM natif, stockage localStorage, sans serveur obligatoire.

## Ajouts v0.3.0
Voir [note de version](21-RELEASE-v0.3.md) pour le détail des tests, le benchmark et les limites. Le benchmark sur deux MP3 personnels a été exécuté localement ; seuls les résultats synthétiques sont archivés dans le dépôt. Aucun score humain de justesse n’a été produit.

## Ajouts et validation v0.4.0
Voir [22-RELEASE-v0.4.md](22-RELEASE-v0.4.md) et [20-REMAINING.md](20-REMAINING.md). 123/123 tests Node, compilation stricte, Chromium bloqué avant assertions, ONNX Runtime absent. Coach automatique et ancrages semi-automatiques implémentés, non validés sur matériel. Capture finale SwiftF0 expérimentale, aucune substitution silencieuse.

## Ajouts v0.5.0
Voir [23-RELEASE-v0.5.md](23-RELEASE-v0.5.md). 138 tests Node, 15 nouveaux, typecheck et bench réussis. Bibliothèque, révisions, ZIP mélodie seule, stockage IndexedDB et historique coach codés. Chromium bloqué avant assertions ; pas de validation réelle IndexedDB, UI ou ONNX.


## Mise à jour v0.6 (état le plus récent)
Voir [24-RELEASE-v0.6.md](24-RELEASE-v0.6.md). 149 tests, TypeScript et bench exécutés ; v0.5 Chromium/IndexedDB et parité synthétique SwiftF0 validés par logs Windows utilisateur. v0.6 transport backing, rythme, replay opt-in, diagnostic moteurs par note, comparaison médianes, ports isolés et visualiseur OSMD optionnel codés. Aucun nouveau parcours navigateur ni moteur OSMD exécuté ici ; chant humain et calibration toujours ouverts. Les tableaux précédents sont historiques.
