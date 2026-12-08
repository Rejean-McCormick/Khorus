# Khorus v0.6.1 — Practice controls

## Base de mise à jour
L'archive utilisateur `znapshot_Khorus_12061857.zip` annonce 0.5.0 dans package.json. Les fichiers communs à la distribution 0.5.0 sont identiques. L'overlay cumule les modifications 0.6.0 et 0.6.1, sans remplacer les fichiers personnalisés du snapshot (launcher, scripts de snapshot, diagnostics privés, runtime ONNX installé). Ne pas extraire sur une branche différente sans revue.

## Utilisation
- En mode phrase ou synchronisé : vitesse 25–150 %, référence non transposée, bouton Écouter indépendant, Chanter / Réessayer. Avant de chanter : chaque fois, première tentative du passage, première note, ou directement. Compte à rebours 0/1/3/5 s. Une préécoute conserve une garde minimale de 500 ms ; la capture a aussi un court délai de démarrage. Le coach conserve sa règle de relâchement.
- Le premier essai est suivi en mémoire de la page par profil, chanson/révision, notes, vitesse, octave et mode. Le choix de préécoute est mémorisé par mode pendant la page, pas au redémarrage.
- Mode Karaoké : choisir piste instrumentale, chanson originale avec voix ou mélodie synthétisée. Brancher les écouteurs et confirmer. Importer le MP3/WAV local si nécessaire. Renseigner la position de la PREMIÈRE NOTE SÉLECTIONNÉE dans le fichier à vitesse originale (à ajuster pour chaque passage). Le fichier doit contenir toute la durée du passage. Le tempo de la référence doit correspondre à l'enregistrement original. Le volume est indépendant. Le fichier est relâché au changement de chanson ; aucun upload.
- À 100 % avec piste instrumentale déclarée : transport Web Audio existant à l'horloge d'échantillonnage, diagnostic non sauvegardé (non certifié sans calibration et contrôle de repisse).
- Mélodie synthétisée : même horloge Web Audio que le micro, durée ajustée, hauteur inchangée sauf octave explicite. Chanson originale ou instrumental à vitesse différente de 100 % : lecteur HTMLAudioElement, defaultPlaybackRate/playbackRate, preservesPitch activé ; affichage du curseur selon la position média. Cette conservation de hauteur dépend du navigateur et n'a pas encore été mesurée sur matériel. Le micro et le média ne partagent pas une origine sample-clock garantie, et le fichier peut contaminer le micro. Ces trois cas ne calculent ni score, ni validation de note, ni rapport historique : fréquence brute du signal capté seulement. La réécoute est facultative en mémoire. Utiliser le mode synchronisé a cappella pour un score.
- Arrêt, annulation, erreur et page masquée arrêtent la lecture et le micro. Le test de navigateur reste requis pour ces parcours.

## Validation
156 tests Node réussis, dont sept nouveaux ; compilation stricte réussie ; benchmark Pitchy exécuté. Chromium bloqué avant navigation (`ERR_BLOCKED_BY_ADMINISTRATOR`) dans l'environnement de développement. Les tests de classe média utilisent un faux HTMLAudioElement et ne valident pas le DSP de conservation de hauteur, le vrai micro, l'autoplay ou la synchronisation perceptive. Le script `tools/practice-browser-smoke.py` est fourni pour Chromium Windows. Les résultats historiques de v0.5 sur Windows et la parité ONNX sur les neuf conditions synthétiques restent documentés dans v0.6 ; ils ne certifient pas v0.6.1.

## Reste à faire
- Préférences persistantes par profil ; raccourcis, boucle A–B automatique, pause/reprise et progression adaptative de vitesse.
- Transport audio à vitesse variable réellement synchronisé sample-clock et vérification de hauteur, compensation physique de latence et repisse. Évaluation vocale accompagnée seulement après validation.
- Test navigateur et micro physique, vérification de la correspondance de la partition avec le MP3, OSMD complet et Song Creator. Voir le backlog R01–R23.
