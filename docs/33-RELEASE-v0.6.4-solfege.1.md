# Khorus 0.6.4+solfege.1

Base : `znapshot_Khorus_12081431.zip` (0.6.4+lyrics.5.local.1).

## Fonctionnalités

- Six séquences originales monodiques intégrées : gamme de do majeur, cinq notes, tierces, arpège, articulation de notes répétées, notes longues. Références déterministes, identifiants stables, sans paroles ni enregistrement ajouté. Les chansons déjà présentes gardent leurs données musicales et paroles.
- Classification optionnelle `Song.exercise` (absence = chanson normale), modifiable dans la bibliothèque et persistée via le snapshot IndexedDB transactionnel. Fonctionne aussi pour les imports, révisions et chants d'extension. La classification ne modifie ni les hauteurs, ni le hash musical, ni l'approbation. Elle est conservée dans les sauvegardes JSON et les paquets mélodie `.khorus`; l'import d'un paquet reste à approuver.
- Mode `solfege` : noms des notes en do fixe (avec altérations), sur le panneau de paroles et le graphique, sans réécrire les syllabes. Ouverture d'un exercice : sélection automatique de ce mode. Il reste disponible pour les chansons normales et peut être changé à tout moment hors séance.
- Durée choisie pour chaque note : 0,3 / 0,5 / 1 / 1,5 / 2 s, 1 s par défaut, indépendamment de la valeur rythmique et du tempo. Barre de progression selon les supports de frames audio valides, voicées et dans la tolérance. Silence, fréquence invalide, frame invalide ou incertaine, discontinuité, changement d'époque ou écart réinitialisent la continuité. Aucune correction de tonalité. L'option octave libre reste inchangée.
- Réutilisation du moteur `CoachSession` : préécoute optionnelle, décompte, capture fraîche par note, relâchement vocal observé après la première tentative. Validation automatique puis respiration et note suivante. Aucun bouton passer en solfège ; au-delà de 15 s, réessayer la même note ou arrêter. Plage maximale : 100 notes par séance. Aucun rythme noté. L'ancien coach conserve sa durée de 300 ms et la possibilité explicite de passer.
- Historique `solfege-hold-1` et champ `holdDurationSec` validé ; anciens historiques compatibles. Les préférences locales acceptent le mode et la durée. Aucune nouvelle dépendance ni transfert audio.
- Cache PWA incrémenté et nouveau module ajouté ; icône SVG locale minimale fournie car le fichier référencé par le manifeste et le service worker manquait dans le snapshot initial.

## Validation

- `npm test` : 198/198 (192 tests préexistants dans cette base + 6 nouveaux). Les nouveaux tests vérifient classification, stabilité des exercices, conservation des paroles, altérations, durée continue, silence/écart/frames invalides, interruptions et changements d'époque, notes répétées, refus du passage sans réussite, historique, préférences et paquet portable.
- `npm run typecheck` : PASS (TypeScript 5.8.3).
- `python -u tools/solfege-browser-smoke.py` : bloqué avant le chargement de la page par Chromium `ERR_BLOCKED_BY_ADMINISTRATOR` sur localhost. Test navigateur fourni pour exécution sur Windows. Ce test simule les frames du détecteur ; il ne valide pas le micro réel.
- Non vérifiés : rendu et interactions navigateur de bout en bout, installation effective du cache hors ligne, précision acoustique et confort de chant sur matériel réel. Aucun chiffre de performance revendiqué.

## Installation

Fermer l'ancien serveur Khorus. Sauvegarder le dossier de projet et, idéalement, exporter les données locales depuis l'onglet Historique. Extraire l'archive sur le dossier du projet en conservant les fichiers personnels (`repertoires-local`, pistes, etc.) et le même port/URL `http://localhost:4173` afin de conserver le stockage IndexedDB du même navigateur. Le build statique `dist/` est fourni. Lancer `Launch-Khorus.cmd`. Si une ancienne version est encore en cache, fermer les autres onglets Khorus et recharger la page (Ctrl+F5). Ne pas effacer les données du site. Pour reconstruire : `npm install`, `npm run build`. Pour valider : `npm test`, `npm run typecheck`.
