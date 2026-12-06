# 02 — Architecture et stack

## Architecture cible

```mermaid
flowchart TD
  I[MusicXML / MIDI / UltraStar / ABC] --> M[Music adapter + canonical timeline]
  C[Song Creator externe] --> M
  M --> P[Playback scheduler]
  M --> E[Evaluation pure]
  A[Microphone ou fichier] --> W[AudioWorklet / PCM decoder]
  W --> L[Pitchy worker]
  W --> B[PCM local]
  B --> N[SwiftF0 ONNX worker]
  L --> V[Courbe live provisoire]
  N --> E
  E --> R[Rapport versionné]
  R --> K[Coaching]
  P --> V
  M --> V
  R --> S[(IndexedDB / OPFS)]
  K --> S
```

## Stack décidé / proposé
| Couche | Technologie | Politique |
|---|---|---|
| Web | React, TypeScript strict, Vite | SPA/PWA statique, routes et chargement différé |
| UI | Tailwind, shadcn/ui | Composants accessibles, tokens ; pas de dépendance graphique multiple |
| État | Zustand | Orchestration UI ; frames en buffers hors store |
| Audio | Web Audio API, AudioWorklet, Worker | Horloge audio native, synthèse minimale |
| Live | Pitchy | Dépendance 0BSD ; mesurer les latences |
| Final | SwiftF0 ONNX, onnxruntime-web | WASM en premier, worker, validation par rapport au wrapper Python |
| Partition | OSMD | Rendu et candidat pour chronologie déroulée ; gate de conformité |
| MIDI | @tonejs/midi | Adaptateur unique |
| Compression | fflate | MXL et .khorus, extraction bornée |
| Validation | Zod ou JSON Schema via adaptateur unique | Ne pas maintenir deux vérités divergentes |
| Stockage | Dexie/IndexedDB, OPFS | OPFS facultatif, repli IndexedDB |
| Graphique | Canvas 2D, SVG pour partition | Aucun moteur 3D |
| Tests | Vitest, Playwright, Python pytest | Tests synthétiques, browser et parity |
| Outils avancés | Python + uv, CLI Audiveris | Hors runtime MVP ; FastAPI seulement si besoin d'un service local |

Pin versions et lockfile au bootstrap ; aucune version non vérifiée imposée ici. Node LTS supporté par Vite choisi et épinglé (fichier `.node-version`). Démarrer avec une seule app et cinq packages. Ne pas intégrer simultanément Tone.js, alphaTab et VexFlow indépendamment d'OSMD. Tone.js facultatif si accompagnement complexe ; ABCJS chargé à la demande.

## Frontières
- `music` : parse, validation, modèle canonique, timeline en secondes, export. Ne lit pas le micro.
- `audio` : acquisition, décodage, DSP, fréquence, confiance, synthèse, horloge et statistiques techniques. Ne connaît pas la bonne note (pas de détecteur biaisé par la partition).
- `evaluation` : alignement et score purs ; entrées explicites et sérialisables. Ne connaît ni DOM, ni stockage, ni détecteurs concrets.
- `coaching` : exercices et règles d'adaptation à partir des rapports, aucun changement silencieux de score.
- `storage` : persistence, migrations, export, suppression, transactions ; aucune notation.
- `web` : UI, navigation, sessions, état, workers ; assemble les packages.

Dépendances dirigées : `web → tous`, `coaching → evaluation/music` (types), `evaluation → music/audio` (types), `storage → types sérialisables`. Pas de cycles. Isoler les types communs dans exports stables ; ne pas créer un package partagé avant nécessité.

## Flux d'une séance
1. Importer → vérifier → choisir voix → dérouler → générer une référence immutable et son hash.
2. Créer snapshot des paramètres et de la plage. Autoriser microphone après geste utilisateur, initialiser audio, mesurer bruit et calibrage facultatif.
3. Lecture / décompte ; `startSample` et segments de transport. Collecte PCM et frames rapides.
4. Stop → flush → analyse finale offline dans worker → alignement fixé → score → rapport → transaction stockage.
5. En cas d'échec final, garder rapport provisoire identifié ou permettre relance. Ne jamais remplacer silencieusement le moteur d'un score final.

## Optimisations structurantes
Un AudioContext par session, détecteurs instanciés une fois, buffers préalloués, file bornée, transferts de buffers, cache du modèle ONNX par hash, parsing et rendu différés. Pas de réexécution de l'import pour chaque tentative. Rendering Canvas via requestAnimationFrame ; aucune state update React par frame audio. Conserver les PCM seulement pendant la séance sauf opt-in.

## Décisions
Voir [ADR](adr/README.md). Toute optimisation doit préserver la vérité temporelle et les résultats versionnés ; si elle change un score, ce n'est pas seulement une optimisation.
