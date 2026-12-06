# AGENTS.md — Khorus

## Mission
Construire un coach vocal précis, explicable, local-first et adapté aux débutants. Lire `docs/README.md`, `docs/02-ARCHITECTURE.md`, `docs/07-SCORING-SPEC.md` et le document du module concerné avant toute modification. Ne pas confondre spécification et code existant.

## Invariants absolus
- Aucune correction automatique de tonalité, même si elle augmente le score. Octaves permises par défaut, désactivables explicitement. Ne jamais arrondir la fréquence à un MIDI entier avant le calcul en cents.
- Temps audio en indices d'échantillons et secondes dérivées ; jamais `Date.now()` ou `performance.now()` comme timestamp de capture. Conserver les interruptions et latences estimées.
- Référence monodique explicitement sélectionnée et validée ; ne pas confondre accords/accompagnement avec mélodie. Même chronologie pour lecture, rendu et notation.
- Toute note attendue possède un identifiant stable par occurrence. Les notes manquées, non évaluables et non tentées restent au dénominateur de la plage sélectionnée. Ne pas fusionner deux attaques répétées sans preuve.
- Le score final est déterministe sur des frames, une référence, un alignement et une configuration figés. Séparer rythme, justesse, stabilité, couverture et confiance.
- Ne jamais récompenser le silence, un signal invalide ou la référence jouée seule. Ne pas convertir un manque de confiance en preuve de fausseté.
- Aucun envoi de voix, identifiants d'enfants, télémétrie ou chanson personnelle par défaut. Pas d'assets privés dans Git, dans les fixtures publiques ou dans les logs.
- Ne pas copier de code GPL/AGPL/MPL ou d'assets/modèles non vérifiés sans décision de licence explicite. Dépendances permissives : notices et provenance obligatoires. Consulter `docs/15-THIRD-PARTY.md`.

## Manière de travailler
1. Choisir un seul lot de `docs/16-ROADMAP.md`. Inspecter code et tests actuels. Si une exigence est impossible, documenter le blocage ; ne pas masquer un test en échec.
2. Créer des tests d'abord pour les invariants DSP, chronologie et notation. Utiliser des fixtures synthétiques déterministes, pas des résultats estimés par un LLM.
3. Implémenter par contrats étroits : `audio` produit des frames ; `music` produit des événements ; `evaluation` est une fonction pure ; `coaching` consomme des rapports ; `web` orchestre et rend.
4. Garder les changements petits, ne pas ajouter de framework ou service sans besoin démontré. Ne pas analyser tout `singcoach-references` à chaque tâche ; cibler les fichiers de provenance.
5. Exécuter lint, typecheck, tests unitaires et scénarios concernés. Si un outil manque, noter ce qui n'a pas été exécuté. Aucun chiffre de performance sans mesures et configuration.
6. Mettre à jour docs, ADR et changelog lorsque les contrats changent. Versionner migrations et paramètres. Produire un résumé de commit, preuves de tests et limites.

## Interdictions spécifiques
Pas de score calculé dans React, pas de boucle d'inférence sur le thread de rendu, pas d'inférence ONNX dans AudioWorklet, pas de réseau obligatoire, pas de suppression silencieuse de notes, pas de modification implicite du fichier source. Ne pas appeler un service externe avec l'audio sans action explicite de l'utilisateur.

## Critère de fin
Un lot est terminé lorsque son comportement est démontré par tests, son erreur utilisateur est traitée, ses données sont versionnées, son accès hors ligne est vérifié si pertinent, ses licences sont documentées et ses objectifs de performance mesurés ou explicitement reportés.

## Prototype livré
Consulter `docs/18-IMPLEMENTATION-STATUS.md` pour les écarts actuels, le périmètre testé et les travaux restants. Ne pas considérer la roadmap comme intégralement réalisée.

## Reprise v0.2.0
Lire `docs/18-IMPLEMENTATION-STATUS.md`, `docs/19-RELEASE-v0.2.md` et `docs/20-REMAINING.md` avant de coder. Les documents de conception ne décrivent pas nécessairement les fonctions déjà implémentées. `npm test` recompile maintenant systématiquement. Les tests SwiftF0 simulés ne valident pas l’inférence réelle. Priorité R01–R09.

## Reprise v0.3.0
Lire `docs/21-RELEASE-v0.3.md` et `docs/20-REMAINING.md`. Le benchmark Praat/Pitchy est un diagnostic ; accord inter-détecteurs ≠ vérité terrain. Les comparaisons libres manuelles ne sont autorisées qu’avec tous les intervalles confirmés et une configuration compatible. Ne pas inclure les mesures privées dans Git. Les attaques restent des indices, jamais un diagnostic certain.

## Reprise v0.4.0
Lire `docs/22-RELEASE-v0.4.md` et le backlog actualisé. Ne pas confondre accord inter-détecteurs et justesse ; ne pas substituer Pitchy à SwiftF0 sans action explicite. Ancrages utilisateur = alignement semi-automatique expérimental, pas vérité terrain. Le coach exporte premier essai et maîtrise distincts, pas un score comparable à celui d’une chanson. Les 123 tests ne valident pas le vrai modèle ni le navigateur. Priorité : validation matérielle R01–R03/R05/R10, puis stockage et musique.

## Reprise v0.5.0
Lire `docs/23-RELEASE-v0.5.md`, `docs/20-REMAINING.md` et le statut. IndexedDB natif en snapshot global remplace localStorage ; ne jamais écraser une révision concurrente, ni basculer silencieusement vers l'ancien stockage. La migration est à vérifier sur navigateur réel. L'éditeur ne modifie jamais une référence approuvée en place ; importer un paquet `.khorus` exige une nouvelle approbation. Le format portable prototype ne prétend pas satisfaire le modèle canonique complet. La portée SVG n'est pas OSMD. Les 138 tests Node ne valident pas le navigateur. Priorité : valider moteur et stockage réels, puis R11/R14. Aucun fichier privé à inclure.
