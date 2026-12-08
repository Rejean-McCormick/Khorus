# Khorus — studio vocal local v0.6.0

Prototype évolutif, avec build statique `dist/` inclus. Pas de compte ni de serveur distant. La notation accepte les octaves sans modifier la tonalité. Les parcours v0.5 et la parité synthétique SwiftF0 ont été validés sur Windows ; les ajouts v0.6 et le chant humain restent à valider. Voir [état actuel](docs/18-IMPLEMENTATION-STATUS.md), [note de version](docs/24-RELEASE-v0.6.md) et [backlog restant](docs/20-REMAINING.md).

## Lancer sur Windows / PowerShell 7

Depuis la racine du dépôt :

```powershell
node tools/serve.mjs
```

Ouvrir http://localhost:4173. Node 22+ ; microphone sur localhost ou HTTPS. Ne pas ouvrir le HTML via file://.

## Développer

```powershell
npm install
npm test          # build propre + tests
npm run typecheck
npm run bench
npm start
```

TypeScript 5.8.3 est le seul devDependency de base. Le build de base n'a pas de dépendance npm au runtime. `npm install` nécessite le réseau ; si tsc 5.8.3 est installé globalement, le build fonctionne aussi sans registre. `npm run bench` utilise le build ; reconstruire avant le benchmark. Les agents doivent lire AGENTS.md et le backlog.

## Pratiquer

- Bibliothèque : MusicXML, MXL, MIDI, UltraStar TXT ou `.khorus` (mélodie seule, prototype). Six mélodies intégrées en comptant le refrain préexistant. Recherche par titre et filtre origine. Sélectionner une voix, écouter et approuver manuellement la mélodie. MusicXML sous-ensemble ; MXL/UltraStar nouveaux, non validés navigateur. Pour les anciens TXT UltraStar plusieurs conventions MIDI peuvent être proposées. Aucun choix automatique selon le score.
- Écoute et répète : écouter la référence, attendre le signal, chanter sans référence sonore. Le score synchronisé mesure la hauteur dans les fenêtres, pas les attaques distinctes. Une colonne séparée indique les indices d’attaques expérimentaux.
- Note par note : maintenir une hauteur dans la tolérance 300 ms, maximum 15 s. Le maintien et le score de la tentative complète sont distincts ; passage suivant manuel.
- Coach automatique : sélectionner une plage (1–100 notes), tenir chaque note 300 ms ; avance automatique, retry/skip, relâchement requis entre tentatives, premier essai et maîtrise exportés séparément. Résumé JSON et historique local distinct des scores de chanson en fin/arrêt.
- Analyse fichier synchronisée : régler vitesse et début/fin du passage. Une durée insuffisante est signalée comme partielle.
- Chant libre MP3 expérimental : sélectionner la plage de notes exacte et les bornes du fichier. L'algorithme segmente la voix puis aligne avec des coûts temporels sans déplacer la tonalité. Les segments ambigus restent incertains. Le tableau montre les bornes assignées. Ce mode ne permet pas encore une comparaison automatique fiable. Après analyse, écouter le MP3 et corriger les intervalles dans le formulaire (numéro, début, fin en secondes depuis le début du passage). Le champ « Ancrages de phrase » permet de découper la plage en tempos locaux indépendants (ex. `7 4.25`). Une comparaison entre deux rapports manuels complets est autorisée sous réserve des frontières confirmées.
- Audio Lab : fréquence/confiance Pitchy en direct, aucun score.
- Progression : profils locaux, rapports, export JSON, suppression ciblée de rapports, restauration JSON avec remplacement explicite. IndexedDB natif, migration locale automatique au premier lancement et protection contre les conflits de révision entre onglets. Pas de PCM persistant. Exporter une sauvegarde v0.4 avant migration ; utiliser le même origin (localhost, port 4173).

## Éditer et transférer une mélodie

Bibliothèque → Modifier : appliquer les changements par ligne, annuler/rétablir si besoin, enregistrer une nouvelle révision non approuvée. La portée SVG indique les hauteurs et la durée en temps ; ce n'est pas une gravure OSMD. Le bouton Exporter .khorus produit un ZIP limité à la mélodie, sans audio et sans approbation transférée. Les droits restent inconnus ; ne pas partager un contenu protégé sans autorisation.

## SwiftF0 (optionnel, expérimental)

Le modèle ONNX MIT provenant du snapshot est inclus. Pour installer le runtime local :

```powershell
npm install --no-save --package-lock=false onnxruntime-web@1.22.0
npm run setup:swift
npm run build
npm start
```

Sélectionner SwiftF0 dans le mode fichier ou dans « Analyse finale du microphone » (phrase/synchronisé). Le PCM est conservé seulement en mémoire puis libéré, le microphone est arrêté avant inférence. Le score final n’utilise que SwiftF0 dans ce mode. Cet adaptateur n'a pas encore été exécuté avec ONNX Runtime réel dans l'environnement de livraison ; son contrat est testé avec un mock. Aucun fallback caché. Le direct reste Pitchy. Voir docs/19.

## Tests

138 tests Node passent (123 hérités, 15 nouveaux). En v0.2, une mutation volontaire de la formule a entraîné 29 échecs, puis la formule correcte a été restaurée. Le smoke test navigateur a été tenté et bloqué avant toute assertion par `ERR_BLOCKED_BY_ADMINISTRATOR` ; lancer `python tools/library-browser-smoke.py` (migration, bibliothèque, éditeur, `.khorus`) et `python tools/browser-smoke.py` après installation Playwright et configuration du chemin Chromium. Après installation de ONNX et Playwright, `python tools/swift-browser-smoke.py` teste le vrai modèle et éventuellement sa parité avec Python. Ce test n’a pas pu être exécuté ici. Les tests synthétiques ne démontrent pas la précision de chant humain. Voir docs/validation.

## Structure

`src/` TypeScript pur et UI DOM ; `public/` ressources, audio workers et modèle ; `dist/` build ; `tests/` ; `fixtures/` synthétiques ; `tools/` build/serve/bench/smoke/setup ; `docs/` spécifications et backlog ; `AGENTS.md` invariants.

Licences : voir THIRD-PARTY-NOTICES.md. Licence finale de Khorus à choisir. Aucun audio, partition ou profil personnel inclus.

## Reproduire une analyse

Le bouton « Exporter mesures (privé) » demande un consentement et exporte les frames, les intervalles, la référence et la configuration. Garder ce fichier hors Git.

```powershell
node tools/replay.mjs chemin-vers-rapport-prive.json
```

`matches: true` signifie que la notation est reproductible pour ces données figées, pas que la détection ou la segmentation est exacte. Le benchmark local optionnel (`python tools/voice-benchmark.py`) compare Pitchy et Praat sur des signaux connus. Installer `numpy` et `praat-parselmouth`, ainsi que FFmpeg pour tester ses propres MP3. Aucune voix n’est envoyée au réseau. Les résultats privés sont à garder dans `private/`.


## Nouveautés 0.6
- Karaoké expérimental : choisir une piste instrumentale locale, position de la première note dans le fichier, vitesse 100 %, confirmer écouteurs. Diagnostic seulement, exclu de l'historique ; repisse non vérifiée.
- Rythme indépendant (±80 ms), correction déclarée manuelle uniquement. Réécoute micro volontaire et temporaire. Comparaison des écarts médians par note, sans stocker les courbes brutes.
- OSMD optionnel : afficher un MusicXML original sans modifier la référence. Installer `opensheetmusicdisplay@2.1.3` localement, `npm run setup:osmd`, puis build. Si Swift est souhaité aussi, installer les deux packages dans la même commande (npm peut retirer les packages extraneous).
- 149 tests Node passent. Ports de tests dynamiques. Voir la [note de version](docs/24-RELEASE-v0.6.md) pour les nouvelles commandes, résultats Windows fournis et limites. Le diagnostic Swift conserve le cas d'échec de couverture sinusoïde 220 Hz.

## Mise à jour 0.6.1

Le curseur de vitesse couvre 25–150 %. La préécoute est facultative et le compte à rebours est configurable. En karaoké, utiliser une piste instrumentale, la chanson originale ou la mélodie synthétisée pendant la capture. Avec la chanson originale ou la mélodie synthétisée, aucun score de justesse : la repisse n'est pas vérifiée. Le lecteur audio à vitesse variable conserve la hauteur via le navigateur mais n'est pas calibré avec le micro ; aucun score non plus dans ce cas. Le diagnostic instrumental à 100 % de la v0.6 reste non sauvegardé. Voir [note de version 0.6.1](docs/25-RELEASE-v0.6.1.md) et [installation overlay](UPDATE-v0.6.1.md). 156 tests Node réussis ; nouveau test navigateur fourni mais bloqué dans l'environnement de développement.

## Hotfix 0.6.2
See [UPDATE-v0.6.2.md](UPDATE-v0.6.2.md) for the independent replay panel, explicit incomplete PCM diagnostic, bounded test-server shutdown, and Windows validation steps.

## 0.6.3 — Local backing and practice preferences
See [release notes](docs/26-RELEASE-v0.6.3.md).

## 0.6.3 + répertoires
Voir [note de fusion](UPDATE-v0.6.3-repertoire.2.md). Importer un fichier .khoruspack dans Bibliothèque > Extensions de répertoire. Les préférences et pistes mémorisées restent disponibles.

## Mise à jour 0.6.4
Options d'écoute : boucle A–B bornée, vitesse progressive, pause/reprise, métronome, clic sur une note et pagination de la portée. Fichiers temporaires distincts pour instrumental et chanson originale. Ces options ne modifient pas la capture notée. Voir [note de version](docs/27-RELEASE-v0.6.4.md) et [installation](UPDATE-v0.6.4.md).

## Correctif lyrics.4
Rétablissement des titres d’origine du catalogue et identification explicite des textes français alternatifs. Voir [note de version](docs/31-RELEASE-v0.6.4-lyrics.4.md).

## Correctif lyrics.5

Suppression des paroles inventées R3/R4, sources françaises historiques pour Douce nuit et Ode à la joie, saisie locale des paroles du catalogue (sans modifier la référence musicale). Vive le vent conserve son titre et sa mélodie ; les paroles françaises protégées doivent être fournies localement. Voir [note de version](docs/32-RELEASE-v0.6.4-lyrics.5.md).

### Exercices de chant / solfège — 0.6.4+solfege.3

L'onglet **Solfège / Pratique** est distinct de l'onglet Entraînement. Les six exercices intégrés sont disponibles dans son sélecteur, et toute mélodie approuvée peut être pratiquée. Dans la bibliothèque, « Ouvrir » dirige un exercice vers Solfège ; « Pratiquer en solfège » ouvre une chanson dans cet espace. Les paroles d'origine ne sont pas modifiées. Les sélections de chanson et passage sont retenues séparément pendant la navigation ; le mode chant est restauré en revenant au studio. Les fichiers de référence/accompagnement non mémorisés doivent être rechargés si le changement d'espace change la chanson.

Choisis une durée de maintien de 0,3 à 2 s (1 s par défaut) et la tolérance de justesse. Le compteur ne cumule pas les morceaux séparés par un silence, un écart ou une interruption. La prochaine note arrive automatiquement après réussite. Une hauteur différente peut être enchaînée sans silence obligatoire ; pour une note répétée (ou équivalente avec octaves libres), relâche brièvement la voix lorsque le logiciel te le demande. Sans limite de 15 s : le micro reste actif et le graphique glisse dans une fenêtre de 8 s ; le bouton Arrêter reste disponible. Les données de maintien et l'historique du chant restent distincts. Voir [note de version](docs/35-RELEASE-v0.6.4-solfege.3.md).

### Étendue vocale (0.6.4+range.1)

Dans l'onglet **Étendue vocale**, commence une mesure libre et explore progressivement du grave à l'aigu sans forcer. Les notes courtes sont reconnues sans maintien pédagogique, avec un filtre de trois analyses successives pour écarter les détections isolées. La courbe défile sans limite de temps. Les extrêmes, l'étendue en demi-tons et les notes observées par octave restent visibles. Les repères basse/baryton/ténor/alto/mezzo/soprano sont indicatifs : ils ne déterminent pas la tessiture confortable ou le type de voix. La mesure peut être enregistrée explicitement pour le profil actif, avec les données locales habituelles ; aucun audio brut conservé. Voir `docs/36-RELEASE-v0.6.4-range.1.md` pour le contrat et les limites.
