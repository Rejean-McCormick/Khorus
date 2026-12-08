# v0.6.4+lyrics.5 — Correction des paroles du catalogue

Base exacte : `znapshot_Khorus_12071526.zip` (`0.6.4+lyrics.4`).

## Correction

- Les six titres, identifiants, hashes musicaux, hauteurs, durées, tempos et approbations restent inchangés. Les textes traditionnels déjà intégrés restent inchangés.
- Les trois textes inventés livrés en R3/R4 ne sont plus affichés. Les anciennes copies IndexedDB correspondant exactement à un texte R2 ou R3/R4 sont corrigées en lecture ; aucun effacement de base, aucune migration destructrice. Les textes personnels divergents sont conservés.
- **Douce nuit — début** : les deux premières lignes de la version française F13, identifiée comme domaine public par son éditeur. Les 14 occurrences sont associées manuellement à ces syllabes, avec deux mélismes. Source : https://www.chantonseneglise.fr/voir-texte/12267 (Joseph Mohr / Franz Xaver Gruber ; version française F13).
- **Ode à la joie — Beethoven** : début de l'Hymne à l’universelle humanité de Maurice Bouchor (1855–1929), publié dans *L’Œuvre*, 30 janvier 1927, p. 5. Texte historique sur la musique de Beethoven, distinct des autres versions françaises. Les 30 occurrences de la mélodie simplifiée correspondent aux quatre premières lignes. Source : https://fr.wikisource.org/wiki/Hymne_%C3%A0_l%27universelle_humanit%C3%A9 ; notice BnF https://catalogue.bnf.fr/ark:/12148/cb455422822 .
- **Vive le vent — refrain simplifié** : la mélodie est conservée mais les paroles françaises connues de Francis Blanche (mort en 1974) ne sont pas redistribuées. Attribution : https://www2.banq.qc.ca/ressources_en_ligne/bibliographie_quebec/refonte_2020/atvs-1107506399652704640.html ; durée et transition au Canada : https://www.cb-cda.gc.ca/en/unlocatable-owners/general-information-0 . Le panneau indique explicitement l'absence de ce texte, sans substitution inventée ni retour à l'anglais.

## Saisie locale

Dans le panneau Paroles du catalogue intégré, cliquer « Saisir les paroles », coller le texte découpé en une syllabe par occurrence, séparées par des espaces ; utiliser `↳` pour un mélisme, `·` pour une note sans syllabe. Vive le vent exige 25 éléments. Le bouton Enregistrer vérifie le nombre, demande confirmation et écrit un snapshot IndexedDB transactionnel. En cas d'échec le texte n'est pas appliqué. Ce changement explicite concerne uniquement les paroles : il ne crée pas de nouvelle référence musicale, ne change pas l'approbation, ne touche pas aux MP3 ni aux historiques. Les autres chansons continuent d'utiliser l'éditeur de révisions existant. Les textes personnels restent locaux (mais inclus dans l'export JSON utilisateur). Le démarrage relit désormais la copie locale de la chanson démo, y compris après restauration ou rechargement. Aucun téléchargement de paroles ni service tiers.

## Validation

- `npm test` : 189/189.
- `npm run typecheck` : PASS.
- `python -m py_compile tools/lyrics-browser-smoke.py` : PASS.
- `python -u tools/lyrics-browser-smoke.py` : tentative bloquée par `ERR_BLOCKED_BY_ADMINISTRATOR` sur localhost ; à exécuter sur Windows. Ce test vérifie notamment la migration exacte, le refus d'un mauvais nombre de syllabes, la persistance de la saisie et la synchronisation déjà existante.
- La prosodie et les transcriptions simplifiées doivent encore être vérifiées en chantant. La version Bouchor est une version historique identifiée, pas une promesse de correspondre à la traduction familière de chaque utilisateur. Le répertoire catholique et les imports sans paroles restent à compléter séparément. Aucune validation acoustique nouvelle.
