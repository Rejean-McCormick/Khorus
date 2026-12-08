# 20 — Backlog restant à réaliser (ordre de priorité)

Ce fichier est le point de départ du prochain agent. Ne pas considérer un lot comme terminé seulement parce que le code existe. Les portes d'acceptation sont dans docs/13 et 16.

## P0 — Bloquants pour un MVP utilisable

| ID | Tâche | Critère de sortie |
|---|---|---|
| R01 | Exécuter le smoke test local, corriger toutes erreurs UI/permissions/arrêt ; actualiser tests pour MXL, annulation, erreur decode, restore, SwiftF0 | Chromium/Edge réels + iOS Safari/Android ; erreurs/permissions/repisse |
| R02 | Installer ONNX Runtime Web, valider les formes du vrai modèle et la parité Python/JS, verrouiller version et hashes ; bench Pitchy/SwiftF0/CREPE/pYIN | Corpus annoté synthétique et vocal adulte/enfant, erreurs de fondamentale/harmoniques, latence p95, faux positifs |
| R03 | Moteur final micro SwiftF0 après capture, stockage PCM temporaire sécurisé, comparaison des moteurs et gestion des désaccords | Aucun fallback silencieux, même pipeline pour deux rapports, libération des buffers |
| R04 | Détection indépendante des attaques (énergie, nouveauté spectrale, voisement, phonèmes), gestion vibrato/glissandi ; distinction score de hauteur conditionnel et articulation | Une tenue continue ne vaut pas N attaques ; notes répétées avec/sans pause ; rythmes chiffrés |
| R05 | Chant libre : ancrages modifiables, tempo local contraint, segmentation par phrase, traitement notes ajoutées/oubliées, cas ambigus | Vérité terrain annotée ; benchmark contre DP actuel ; ne jamais améliorer la justesse par transposition ; comparaison de deux prises compatibles |
| R06 | Cycle de vie audio : états formels, suspension contexte, latence micro/sortie, course permissions/annulation, interruptions OS, files/ring buffer | Tests matériels et mocks de concurrence, pas de rapport tardif, pas de micro restant actif |
| R07 | Rapport reproductible : versions/hashes modèles, config de prétraitement, frames exportables avec consentement, identités de plage, alignement versionné, scores conditionnels, visibilité des flags | Rejouer exactement un calcul ; comparer uniquement des rapports compatibles ; migrations |
| R08 | Stockage IndexedDB/Dexie, OPFS éventuel, migrations, transactions, quota, reprise/quarantaine brute, suppression profil/chanson, sauvegarde versionnée | Tests restauration/corruption, privacy, rollback, aucun changement implicite historique |
| R09 | Stabiliser toolchain : lockfile, CI, pin Node, dépendances, SBOM, tests E2E et publication | Checkout propre sur Windows/macOS/Linux, CI rouge en cas de mutation |

## P1 — Expérience d'entraînement et musique

| ID | Tâche | Critère de sortie |
|---|---|---|
| R10 | Wait-mode multi-notes véritable, FSM écoute/garde/attente/maintien/feedback/retry/skip, relâchement entre répétitions, premier essai vs maîtrise | Séquence de plusieurs notes, aucune progression sur un seul maintien ; stop/timeout/skip explicites |
| R11 | Adaptateur OSMD (rendu et données) ou parseur validé, rational, repeats/volta, ties, tempo global et changements, anacrouse, transposition instrument, paroles | Corpus MusicXML/MXL et comparaison indépendante music21/OSMD ; pas de perte silencieuse |
| R12 | Bibliothèque de chansons libres de droits, import ABC, UltraStar corpus, piste audio GAP, import/export `.khorus` ZIP avec schéma et hashes | Fichiers portables validés, licence/provenance, vérification voix humaine |
| R13 | Éditeur de mélodie, notes/durées/paroles, undo/redo et nouvelle révision/hash d'approbation | Modifier une note invalide l'approbation sans altérer anciens rapports |
| R14 | Karaoké réel, accompagnement optionnel, transport sample-clock, pause/seek explicites, vitesse et boucle ; mesure rythmique | Pas de score de la musique jouée ; test latence/calibration ; écouteurs recommandés |
| R15 | Optimiser Canvas (cache couche statique, fenêtre visible, decimation et workers), accessibilité/clavier, UX enfant et responsive | Mesures CPU/mémoire/p95 sur appareils et longues sessions |
| R16 | Réécoute locale de sa voix avec consentement et suppression ; vue comparative superposée | Lecture synchronisée et consentement, aucun audio privé dans Git |
| R17 | Migrer vers React/Vite/pnpm/monorepo cible après noyau stabilisé, ou ADR justifiant DOM natif | Ne pas réécrire les fonctions pures ; tests de non-régression |

## P2 — Extensions et release

| ID | Tâche | Critère de sortie |
|---|---|---|
| R18 | Song Creator PDF avec Audiveris externe + validation XML | Appels bornés, revue humaine, licence AGPL contrôlée |
| R19 | Song Creator MP3 : Demucs, SwiftF0/Basic Pitch, segmentation, Whisper/WhisperX facultatif, édition | Export mélodie approuvée ; pas de référence extraite supposée exacte |
| R20 | Coach adaptatif : exercices ciblés, maîtrise, répétition espacée, tessiture confortable, progression familiale | Réglages pédagogiques, pas de diagnostic, comparaison fiable |
| R21 | PWA : cache versionné, mise à jour atomique et offline avec ressources optionnelles, HTTPS mobile, Capacitor si utile | Tests offline/upgrade/rollback, Android/iOS ; ne pas servir le micro via HTTP LAN |
| R22 | Licence Khorus, notices et conformité modèles/composants, sécurité des importations ZIP/XML, documentation support | Audit de dépendances/droits et tests sécurité |
| R23 | Validation finale MVP P0–P3 puis release complète P4–P7, pilotes sur vrais appareils | Pas de revendication de justesse humaine avant validation et annotation |

## Avancement v0.3.0 (toutes les portes ci-dessus restent ouvertes)
- R01 : nouvelle tentative Chromium bloquée avant assertions (`ERR_BLOCKED_BY_ADMINISTRATOR`). Tester micro physique et interface sur le PC utilisateur.
- R02 : benchmark Pitchy/Praat sur signaux connus et deux voix privées non annotées exécuté. SwiftF0/ONNX, CREPE, pYIN et corpus annoté restent à valider ; Praat n’est pas intégré au navigateur.
- R04 : RMS court indépendant et vallées d’énergie, segmentation et indice d’attaque séparé. Restent nouveauté spectrale, phonèmes, détection de faux positifs sur vibrato et mesures du rythme validées.
- R05 : intervalles manuels modifiables après écoute ; comparaison conditionnelle des rapports manuels complets. Restent ancrages par phrase, estimation tempo local, interface graphique et validation annotée. L’alignement automatique reste expérimental.
- R06 : annulation lors de la permission et du chargement AudioWorklet, protection contre événements tardifs. Restent calibration physique, interruptions/suspensions, tests matériels et FSM complète.
- R07 : export privé volontaire de frames + référence + assignations + configuration + hash ; replay CLI et compatibilité des versions. Restent métadonnées complètes du prétraitement, hashes runtime/modèle et migration de rapports, validation des données importées.
- R16 : lecture du fichier importé uniquement ; pas encore réécoute de la capture micro ni superposition.
- Tous les autres lots restent au même stade qu’en v0.2.0. Priorité immédiate : R01/R02/R05 (validation réelle), R03 (analyse neuronale micro), R08 (stockage), R10 (séquence pédagogique).

## Points à ne pas confondre
- La réussite de 108 tests Node n'est ni la validation physique ni une preuve d'inférence ONNX. Les diagnostics de l'audit demeurent pour le mode synchronisé.
- L’alignement libre automatique actuel est expérimental et non calibré ; seules les comparaisons manuelles complètes et compatibles sont permises. Délimiter exactement la phrase.
- Le stockage reste localStorage, non transactionnel. Aucun fichier privé n'est fourni.
- Les composants originaux GPL/AGPL du snapshot ne sont pas incorporés. Garder la licence finale ouverte tant que l'utilisateur ne l'a pas choisie.

## Avancement v0.4.0 — reprendre à partir d'ici
Voir [note de version](22-RELEASE-v0.4.md). Aucun lot ci-dessus n'est considéré intégralement clos.

| ID | Code v0.4 | Reste concret |
|---|---|---|
| R01 | Scripts de smoke existants + test SwiftF0 réel préparé | Exécuter sur navigateur/micro réel ; tester nouveau coach, imports, ancrages, arrêt pendant ONNX, iOS/Android |
| R02 | Diagnostic inter-détecteurs et script de parité | Installer ONNX, vérifier sorties réelles et resampling, corpus annoté, latence, benchmark CREPE/pYIN |
| R03 | Capture PCM temporaire, analyse finale SwiftF0 et diagnostic Pitchy/SwiftF0, annulation sans fallback | Valider inférence réelle micro, bruit/repisse, critères de désaccord et éventuelle fusion non opportuniste, mémoire sur mobiles |
| R04 | Indices d'énergie hérités, compteur de relâchement dans le coach | Nouveauté spectrale, attaques phonétiques, vibrato/glissandi, rythme |
| R05 | Ancrages de phrase, estimation de tempo indépendante par groupe, intervalles manuels | Tempo local automatique intra-phrase, identification fiable de syllabes/notes oubliées/ajoutées, validation annotée, éditeur graphique |
| R06 | Libération du micro avant inférence, arrêt explicite, epochs pour maintien | Calibration physique, interruptions OS, états complets, pression mémoire, tests matériel |
| R07 | Diagnostic de désaccord et version/ancres dans rapport | Hash runtime, configuration complète du prétraitement, validation des métadonnées, migrations, comparaison neuronale validée |
| R08 | Aucun changement | IndexedDB, migrations/transactions, quotas, suppression profil/chanson |
| R09 | MIME WebAssembly/modules corrigés | Lockfile, CI et installation reproductible |
| R10 | Coach multi-notes, avance automatique, retry/skip, release, premier essai vs maîtrise, export JSON | Historique persistant, seuil calibré, tests physiques et navigateur, réécoute des tentatives |
| R11–R23 | Pas de nouvelle implémentation hors travaux mentionnés | Conserver les critères de sortie détaillés ci-dessus : OSMD, format portable, bibliothèque, éditeur, karaoké, stockage, Song Creator PDF/MP3, adaptation, mobile, sécurité, licence et release |

La priorité suivante n'est pas d'ajouter des fonctionnalités au hasard : valider l'inférence sur une installation réelle et tester le coach au micro, puis poursuivre R08/R11/R12. Les résultats synthétiques (123 tests) ne prouvent pas la justesse sur une chanson humaine. L'ancrage de phrase est semi-automatique, non une solution complète du chant libre. La progression coach n'est pas encore persistante.

## Avancement v0.5.0 — point de reprise actuel
Les lignes v0.3/v0.4 sont historiques. Voir [note v0.5](23-RELEASE-v0.5.md). Aucun gate P0 complet n'est validé sur appareils. Les 23 identifiants R01–R23 restent la structure du backlog, pas un nombre de tâches non commencées.

| ID | Avancement v0.5 / reste concret |
|---|---|
| R01 | Smoke bibliothèque ajouté ; exécuté mais bloqué avant assertions. Exécuter navigateur réel, capture micro, permission/arrêt, migration/restore/quota/clear, tests iOS/Android. |
| R02–R07 | Pas de modification des moteurs. ONNX réel, benchmarks annotés, détection spectrale/phonétique, alignement libre intra-phrase, calibration, repisse et métadonnées restent prioritaires. |
| R08 | IndexedDB natif transactionnel, migration legacy, contrôle de révision entre onglets, validation, export/restauration et suppression profil/chanson codés. Restent test réel, récupération guidée/corruption/quota, schéma par entités ou Dexie et OPFS pour audio opt-in. |
| R09 | Lockfile, CI et build reproductible sur OS supportés à faire. |
| R10 | Coach multi-notes + historique séparé persistant en fin/arrêt. Restent test réel, calibration, sauvegarde intermédiaire/reprise, réécoute facultative. |
| R11 | Portée de hauteurs simplifiée. OSMD complet non intégré. Restent MusicXML rationnel, reprises, tempo global, corpus et gravure. |
| R12 | 5 nouvelles mélodies simplifiées brouillon, recherche/filtre, ZIP `.khorus` mélodie seule prototype avec hashes. Restent catalogue étendu et vérifié, provenance/licences par asset, ABC, import/export SongModel canonique et assets compressés/audio. |
| R13 | Éditeur tabulaire, CRUD limité (ajout fin), undo/redo, nouvelle révision non approuvée. Restent piano roll éditable/glisser, insertions à tout endroit, tempo map, batch edit, test navigateur. |
| R14–R17 | Karaoké avec accompagnement, mesure rythmique, optimisation/accessibilité, réécoute capture et superposition, décision React/Vite toujours ouverts. |
| R18–R20 | PDF/Audiveris, MP3 -> mélodie/chant séparé/paroles, coach adaptatif personnalisé encore absents. |
| R21–R23 | Cache actualisé, validation offline/upgrade/mobile, audit sécurité/licences, CI et release finale restent ouverts. |

Priorité recommandée : **validation réelle des moteurs et du stockage**, puis rendu OSMD/MusicXML fiable et karaoké. Ne pas augmenter artificiellement le score, ne pas envoyer de voix ou partitions personnelles. Aucun score humain nouveau n'a été calculé en v0.5.

## Avancement v0.6.0 — reprise prioritaire
- R01/R08 : les parcours Chromium de la v0.5 ont passé sur Windows selon les logs utilisateur. Tester les nouveaux parcours v0.6, appareils mobiles physiques, permission, quota et récupération.
- R02/R03 : parité native/Web validée par l'utilisateur v0.5 sur neuf conditions synthétiques ; échec commun de couverture sinusoïde 220 Hz (48/95) conservé. Script trois détecteurs fourni mais non exécuté ici. Valider voix annotées, profils, désaccords, limites de fenêtre, p95 et hashes runtime.
- R04/R14 : indices rythmiques mono-événement, mesure signée et dénominateur fixe codés ; accompagnement à 100 % sur origine audio commune, diagnostic non persisté et écouteurs obligatoires. Restent détection spectrale/phonétique, latence matérielle, repisse, transport pause/seek/boucle, vitesse variable et validation E2E.
- R06 : correction de rythme déclarée uniquement ; aucun test de calibration physique. Prioritaire : calibration entrée/sortie avec référence indépendante et vérification des interruptions.
- R07/R16 : diagnostics moteurs note par note, superposition de médianes signées et réécoute opt-in temporaire codés. Restent comparaison courbes brutes et lecture synchronisée, provenance complète, gestion explicite des rapports provisoires.
- R11 : visualiseur OSMD du MusicXML original optionnel, non validé ; reste installation/test réel, rendu de la voix sélectionnée synchronisé à la référence, reprise/volta/ties et tempo complet. SVG simplifié reste disponible.
- R09 : ports de tests OS-assigned et deux serveurs vérifiés. Restent lockfile reproductible, CI, tests multi-OS, couverture E2E.
- R05/R12/R15/R17–R23 : avancées précédentes seulement ; voir critères ci-dessus. ABC, catalogue étendu, format audio .khorus, édition graphique, Song Creator Audiveris/Demucs/BasicPitch, coaching adaptatif, offline complet et validation finale restent à réaliser.

## Avancement 0.6.1
Voir [note de version](25-RELEASE-v0.6.1.md). R14 : préécoute optionnelle, compte à rebours, vitesse 25–150 %, accompagnement original/synthétique et volume ; score désactivé pour ces modes non certifiés. Restent boucle, pause/reprise, synchronisation physique et validation de la repisse. R20 : préférences persistantes par profil et progression de vitesse à faire. R01 : test navigateur supplémentaire fourni, bloqué avant navigation dans l'environnement de développement. 156 tests Node réussis.

## Avancement v0.6.3
Voir [note de version](26-RELEASE-v0.6.3.md). Pistes locales et préférences par profil codées, installation contrôlée et tests Windows encore requis. Reste : dépendances reproductibles, boucle A–B, pause/reprise, vitesse adaptative, curseur OSMD, calibration et repisse.

## Avancement v0.6.4
Voir [note de version](27-RELEASE-v0.6.4.md). R14 : boucle A–B d'écoute, accélération fixe, pause/reprise, métronome à la noire, navigation et clic de note ; fichiers d'accompagnement distincts par rôle conservés pendant la session. Restent transport de chant/MP3 avec pause et répétition, adaptation au score, persistance des boucles, synchronisation OSMD et validation physique. R01/R09 : 179 tests Node, typecheck et fermeture de serveurs réussis ; navigateur Windows à confirmer. Dépendances optionnelles non modifiées.
