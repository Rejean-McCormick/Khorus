# Khorus 0.6.4+solfege.3 — correction du passage entre notes

Base : 0.6.4+solfege.2. Le coach exigeait un silence observé après chaque note. Le micro est réouvert entre notes ; le relâchement effectué avant la nouvelle capture pouvait donc être perdu, et un Ré juste après Do restait non validé. La capture utilisateur est compatible avec ce défaut, sans preuve de l'état interne de sa séance.

- En solfège, après une note maîtrisée, une frame valide dans la tolérance de la nouvelle hauteur et hors de celle de la précédente permet de démarrer le maintien sans silence préalable. Une fréquence dans les deux zones ne constitue pas à elle seule une preuve de changement. Le compteur reste continu, avec les mêmes seuils et la même durée.
- Les notes répétées, y compris les équivalences d'octave si autorisées, et le coach historique conservent le contrôle du relâchement. Le message de relâchement a priorité sur la direction de justesse lorsque ce contrôle est obligatoire. Le micro reste rouvert à chaque note ; pour une répétition, attendre le message de chant avant de relâcher si nécessaire.
- Les nouveaux historiques sont `solfege-hold-3`. `releaseObserved` reste faux si le changement de hauteur a permis la réussite sans silence détecté. Les versions 1 et 2 restent acceptées ; les versions 2 et 3 sont sans chrono.
- La fenêtre glissante de 8 s est conservée. Pas de changement de seuil de détecteur, de tolérance ou du moteur de score musical.

Validation : 205 tests Node, dont quatre nouveaux tests (Do–Ré–Mi sans silence, répétition équivalente en octave, frontière partagée de tolérance, signal sinusoïdal synthétique analysé par Pitchy à 48 kHz). Les trois premiers tests échouaient avant la correction. Compilation et typecheck réussis. Le smoke navigateur a été tenté, mais localhost est bloqué (ERR_BLOCKED_BY_ADMINISTRATOR). Le microphone réel et le rendu navigateur restent à valider. Aucun lint dédié configuré.
