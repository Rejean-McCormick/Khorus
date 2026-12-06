# ADR 005 — Réutilisation sélective

**Contexte :** 23 dépôts, nombreuses redondances, licences hétérogènes. Alternative : fork complet OpenVox ou UltraStar, ou tout réécrire.
**Décision :** Khorus neuf avec dépendances permissives vérifiées, adaptation ciblée NoteLite si revue, projets copyleft en référence tant que licence finale non choisie. Pas de snapshot dans runtime.
**Conséquences :** code central à écrire et tester, moins de dépendances concurrentes. Toute réutilisation trace commit, fichiers et notices ; revue juridique avant distribution selon intégration.
