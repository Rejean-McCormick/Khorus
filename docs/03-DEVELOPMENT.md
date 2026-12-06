# 03 — Structure du dépôt et développement

## Arborescence cible
```
Khorus/
  AGENTS.md
  README.md
  docs/
  apps/web/src/
    features/{library,practice,karaoke,editor,reports,audio-lab}/
    workers/
    components/
    routes/
  packages/
    audio/src/{capture,detectors,resampling,synthesis}/
    music/src/{model,importers,exporters,timeline}/
    evaluation/src/{pitch,alignment,scoring,reports}/
    coaching/src/
    storage/src/
  tools/{song-creator,pdf-import,benchmarks}/
  fixtures/{synthetic,public-domain}/
  tests/e2e/
  .github/workflows/
  pnpm-workspace.yaml
  pnpm-lock.yaml
  tsconfig.base.json
```

Dépôts de référence en dehors du workspace (par ex. `../singcoach-references`), jamais copiés dans le build. Pour les agents, exclure `node_modules`, `dist`, caches, poids non nécessaires et snapshots volumineux de l'indexation. Conserver les commits exacts dans `docs/references.manifest.json`.

## Bootstrap prévu
Les commandes ci-dessous seront implémentées au lot P0 ; elles ne sont pas exécutables dans le ZIP de documentation seul.
```
corepack enable             # si disponible sur la distribution Node choisie
pnpm install --frozen-lockfile
pnpm dev                    # Vite, localhost
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm bench:audio
pnpm build
pnpm preview
```
Pour la première génération du lockfile, utiliser `pnpm install` sans frozen. Épingler pnpm via `packageManager`, Node via `.node-version`, Python via `pyproject.toml`/`uv.lock`. Sur Windows utiliser PowerShell 7 et éviter les scripts shell non portables. Préférer des scripts Node ou Python multi-plateformes.

## Qualité et conventions
TypeScript strict, `noUncheckedIndexedAccess`, entrées externes validées, fonctions pures dans evaluation, noms d'unités explicites (`durationSec`, `sampleIndex`, `errorCents`). Éviter `any` et conversions implicites. Tests près des modules ; fixtures en fichiers versionnés. Imports via exports publics, pas de deep import non documenté sans adapter et test. Gestion des erreurs discriminée (`code`, `stage`, `recoverable`, `message`, `details` sans données personnelles). Aucune exception non capturée de worker.

## Workflow Git
Branche courte par lot, commits atomiques, PR avec résumé, test plan, résultat de tests, performance si DSP et notes de licence. CI : install verrouillé → lint/typecheck → unit → browser tests → build → contrôle bundle/artefacts. Caches par lockfile. Pas de secrets dans frontend. Pas de code des références ajouté par inadvertance.

## Gestion des versions
SemVer de l'app ; versions distinctes de `SongModel`, `ScoringConfig`, `ScoringAlgorithm`, `AlignmentAlgorithm`, `Detector` et `StorageSchema`. Une migration ne recalcule jamais les résultats historiques sans action explicite. Versionner le hash du modèle ONNX et les paramètres de rééchantillonnage. Les rapports gardent la version originale et un statut de comparabilité.

## Journal de travail agent
Pour chaque lot : spécification concernée, fichiers touchés, tests passés/échoués/non exécutés, mesures matérielles, décisions, limites. Toute divergence normative doit produire un ADR ou une correction avant fusion.
