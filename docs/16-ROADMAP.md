# 16 — Roadmap exécutable et critères de sortie

Plan par incréments ; pas d'estimation de durée. Chaque lot possède un objectif démontrable, des tests et un ADR si choix change. Priorité P0/P1 avant UI complète. Les dépendances suivent `P0 → P1 → P2 → P3 → P4 → P5`, P6/P7 après stabilité du noyau. P2 peut être prototypé en parallèle mais pas intégrer avant contrats stables.

| Lot | Travail | Gate / livrable |
|---|---|---|
| P0.1 | Bootstrap monorepo, CI, types, fixture generator | install reproductible, lint/typecheck/test/build |
| P0.2 | Capture PCM, horloge, worker, Pitchy, Audio Lab | sinusoïde et micro, permissions, dropped blocks visibles |
| P0.3 | SwiftF0 port ONNX, resampling, silence, bench | parity Python/web, résultats comparatifs et choix moteur final |
| P1.1 | Formule cents et classification | tous vecteurs normatifs + frontières |
| P1.2 | Agrégation par occurrence, rapport versionné | N fixe, missed/uncertain/unattempted, reproductibilité |
| P2.1 | Modèle musique, tempo map, sélection voix | fixtures et timeline testées |
| P2.2 | OSMD adapter, MXL, MIDI, synthèse | gates import ; alternative NoteLite subset si besoin |
| P3.1 | Écoute-répète, FSM et référence silencieuse | note stable tenue, répétées, skip, retry, tests repisse |
| P3.2 | Phrases et rapports, persistance, export/effacer | parcours complet hors ligne et profil local |
| P4.1 | Piano roll Canvas et transport karaoké | synchro, pause, tempo, tests mobile |
| P4.2 | UltraStar importer et audio associé | fixtures version/offset/rap, droits documentés |
| P5.1 | Import MP3 et segmentation | décodage, timestamps, erreurs codec |
| P5.2 | Alignement contraint, édition d'ancres, comparaison | benchmark annoté, adversariaux, incertitude visible |
| P6.1 | ABC / PDF CLI et validation | reimport, quotas, révision humaine |
| P6.2 | Song Creator audio, éditeur, export | jobs annulables, référence approuvée, licences |
| P7.1 | Coach adaptatif, profils, progression | règles testées, contexte compatible, UX enfant |

## Première tâche à confier à un agent
Lire AGENTS, architecture, audio, scoring, tests. Créer workspace et package audio/evaluation, contrats minimaux, tests de pitch math et générateur de PCM ; implémenter Audio Lab simple. Aucune bibliothèque de chansons, backend, OCR, cloud ou interface karaoké dans ce lot. Livrer commande reproductible et résultats observés. Si ONNX incompatible, documenter et poursuivre avec Pitchy versionné sans prétendre que le benchmark est réussi.

## Définition de terminé globale
- Fonctionnalité démontrée par tests automatiques et scénario utilisateur.
- Erreurs et récupération testées, offline si concerné.
- Documentation et contrats cohérents ; pas de changements implicites de scoring.
- Bench mesuré si DSP/temps ; aucun chiffre inventé.
- Licences et provenance enregistrées ; pas de données personnelles dans Git.
- Validation physique sur appareils visés pour release, accessibilité et stockage vérifiés.

## Release MVP
P0–P3 validés ; version app et scoring figées ; rapport de tests, SBOM, notices, limitations connues, support navigateur ; backup/export/effacer démontré ; voix personnelle jamais envoyée. P4–P7 optionnels pour release suivante, pas de placeholders présentés comme fonctions actives.
