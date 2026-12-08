# v0.6.4+lyrics.2 — Paroles du catalogue intégré

L'overlay est cumulatif sur v0.6.4 et v0.6.4+lyrics.1. Le panneau Paroles de lyrics.1 fonctionnait, mais les six chansons intégrées ne fournissaient pas de texte. `catalog-lyrics.ts` ajoute un texte traditionnel ou du domaine public, syllabe par occurrence, sans changer MIDI, tempo, durées, identifiants, empreintes musicales historiques ni calcul de scores. Les empreintes musicales historiques ne constituent pas une empreinte du nouveau texte ; les exports .khorus disposent de leur empreinte d'intégrité propre. Une ancienne copie approuvée est enrichie en lecture seulement, si son identifiant, empreinte, tempo et notes correspondent exactement au catalogue et si aucun texte utilisateur n'est présent. Pas de migration destructive, pas d'écriture automatique dans IndexedDB. Les révisions, imports et extensions ne sont pas modifiés.

| Mélodie | Paroles | Occurrences |
|---|---|---:|
| Frère Jacques | français traditionnel, canon complet | 32 |
| Au clair de la lune | français traditionnel, premier couplet | 22 |
| Ah ! vous dirai-je, maman | français traditionnel, couplet | 42 |
| Ode à la joie | allemand original, Schiller | 30 |
| Douce nuit — début | allemand original, Joseph Mohr, extrait | 14 |
| Vive le vent — refrain simplifié | anglais original Jingle Bells, James Lord Pierpont | 25 |

Le symbole ↳ demande de prolonger la syllabe précédente sur une autre note. Les syllabes sont adaptées manuellement aux transcriptions simplifiées existantes ; les versions musicales et le placement linguistique doivent encore être vérifiés à l'écoute. Pas de nouvelle approbation automatique. Les traductions françaises modernes de chants d'origine étrangère ne sont pas incluses. Le pack catholique v0.1.0 et les chansons importées sans texte restent à compléter via l'éditeur. Les paroles déjà présentes dans une chanson utilisateur sont conservées.

Validation locale : 185 tests Node, `npm run typecheck` ; nouveau scénario navigateur pour une ancienne copie approuvée de Frère Jacques et le scénario synthétique de lyrics.1. Chromium Windows reste à valider. Aucune certification acoustique.
