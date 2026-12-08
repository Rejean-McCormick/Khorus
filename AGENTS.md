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

## Reprise v0.6.0
Lire `docs/24-RELEASE-v0.6.md` et `docs/20-REMAINING.md`. Les résultats Windows v0.5 ne certifient pas les parcours v0.6. Ne pas transformer le diagnostic karaoké en score de progression tant que la repisse n'est pas maîtrisée. Ne jamais utiliser la correction rythmique pour augmenter la justesse. Conserver le seuil SwiftF0 0,5 et l'échec connu 220 Hz en diagnostic ; ne pas confondre parité et vérité terrain. Le visualiseur OSMD original ne fournit pas la référence de scoring. La réécoute est opt-in mémoire seulement ; effacer à la fin du cycle.

## Reprise v0.6.1
Lire `docs/25-RELEASE-v0.6.1.md`. Le lecteur natif préserve la hauteur via le navigateur, mais n'est pas un transport sample-clock certifié. Aucune notation, maîtrise ni progression pour chanson originale, guide synthétisé ou instrumental à vitesse variable. Le diagnostic instrumental 100 % reste hors historique. Ne pas abaisser les seuils SwiftF0 pour faire passer la sinusoïde 220 Hz. Les tests Node ne démontrent pas la précision physique. Respecter les fichiers personnalisés du snapshot.

## Reprise v0.6.2
Lire `UPDATE-v0.6.2.md`. Ne jamais masquer la réécoute avec le rapport ; ne jamais fabriquer de PCM. Une réécoute partielle doit être étiquetée comme telle. Ne pas modifier les seuils ni les scores pour réparer les tests.

## Reprise v0.6.3
Lire `docs/26-RELEASE-v0.6.3.md`. Ne jamais sauvegarder le micro dans les pistes associées. Aucun changement de score accompagné. Les pistes et préférences sont hors JSON et doivent être supprimées avec les données locales.

## Reprise v0.6.4
Lire `docs/27-RELEASE-v0.6.4.md`. Le transport de boucle est réservé à l'écoute ; aucun score pendant pause ou métronome. Ne jamais réutiliser une piste avec un autre rôle ou un décalage non confirmé. Ne pas confondre accélération fixe et coaching adaptatif. Conserver la version répertoire et la persistance.

## Reprise lyrics.5
Lire `docs/32-RELEASE-v0.6.4-lyrics.5.md`. Ne jamais substituer un texte inventé, renommer une chanson, ou modifier sa référence musicale pour adapter des paroles. Sources françaises authentiques et provenance explicite ; si le texte ne peut être redistribué, permettre sa saisie locale. Préserver les textes personnels, même si l'utilisateur change de version. Les tests de nombre de syllabes ne certifient pas la prosodie.

## Reprise solfege.1
Lire `docs/33-RELEASE-v0.6.4-solfege.1.md`. Le mode solfège est un maintien continu à durée choisie, non une mesure du rythme musical. Les syllabes do fixe sont une projection d'affichage ; ne pas les enregistrer comme paroles. Classification facultative locale, sans modification de référence. Le coach historique de 300 ms reste distinct. Le passage sans réussite est interdit en solfège. Les 198 tests Node ne valident pas le micro réel ; scénario navigateur fourni mais bloqué par l'environnement.

## Reprise solfege.2
Lire `docs/34-RELEASE-v0.6.4-solfege.2.md`. Le solfège a son onglet et ne doit pas réintroduire une échéance de capture liée à la fenêtre visuelle. Le tracé glissant ne modifie jamais les timestamps ni les preuves de maintien. Limiter les frames conservées en mémoire en solfège. Ne pas comparer le premier essai historique avec les séances sans délai. Les tests navigateur et micro restent à effectuer sur matériel réel.

## Reprise solfege.3
Lire `docs/35-RELEASE-v0.6.4-solfege.3.md`. Pour une hauteur distincte, une frame valide dans la nouvelle tolérance et hors de la précédente permet de commencer le maintien sans silence observé. Ne pas confondre ce changement de hauteur avec un relâchement réel. Les répétitions et le coach historique conservent le contrôle de relâchement.

## Reprise range.1
Lire `docs/36-RELEASE-v0.6.4-range.1.md`. L'étendue vocale est un relevé des notes confirmées en octave réelle, pas une tessiture ni un score. Ne pas déduire automatiquement un type de voix des extrêmes. Le filtre bref ne doit pas réintroduire le maintien pédagogique. La plage élargie du détecteur est réservée au mode range ; ne pas changer les autres modes. Seul le résumé opt-in est sauvegardé, dans le snapshot profil. Validation navigateur et micro réel encore nécessaire.
