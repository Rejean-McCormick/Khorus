# 15 — Audit des sources, dépendances et licences

## Provenance
Snapshot utilisateur du 2026-12-06, 23 dépôts et commits exacts dans [manifest](references.manifest.json). L'audit est ciblé : inventaire, licences racines, contrats critiques ; pas de revue exhaustive ligne par ligne, pas de build complet ou certification juridique. Les stratégies ci-dessous sont des décisions de conception. Les licences racines n'établissent pas automatiquement les droits des modèles, ressources, datasets, modules importés ou dépendances transitives.

| Dépôt | Licence déclarée/racine | Usage retenu |
|---|---|---|
| Pitchy | 0BSD | Dépendance live |
| SwiftF0 | MIT | Modèle et wrapper portés, vérifier provenance modèle |
| NoteLite | MIT racine ; AudiverisCore AGPL | Référence / adaptation practice-web après audit |
| OSMD | BSD-3-Clause | Rendu + candidat timeline |
| ToneMidi | MIT | MIDI |
| ToneJS | MIT | Option synthèse, pas nécessaire initialement |
| ABCJS | MIT | Extension import ABC |
| OpenVox | AGPL-3.0-only | Référence seulement |
| UltraStarScore | GPL-3.0-or-later | Référence seulement |
| UltraStarDeluxe | GPL v2 (texte racine, variante à vérifier) | Référence gameplay/format |
| Vocaluxe | GPL v3 (texte racine, variante à vérifier) | Référence gameplay |
| UltraSongs | GPL v3 (texte racine, variante à vérifier) | Référence création de chanson |
| Audiveris | AGPL v3 | CLI externe optionnel, revue intégration |
| BasicPitch | Apache-2.0 | Outil optionnel |
| Demucs | MIT | Outil optionnel, modèles séparés |
| Music21 | BSD-3-Clause | Validation indépendante |
| TorchCREPE | MIT | Benchmark offline |
| CREPE | MIT | Référence, redondant pour MVP |
| Librosa | ISC | Benchmark pYIN |
| FastDTW | MIT | Référence algorithmique |
| Synctoolbox | MIT déclaré | Référence alignement |
| AlphaTab | MPL-2.0 | Alternative, non intégrée |
| VexFlow | MIT | Indirect via OSMD, pas d'import direct initial |

## Constats directs et fichiers cibles
| Référence du snapshot | Constat / conséquence |
|---|---|
| `SwiftF0/swift_f0/core.py` lignes 11–27, 143–212, 263–285 | 16 kHz, hop 256, contexte 11/10, 1875 frames, silence peak <1e-3. Porter wrapper, ne pas exécuter le modèle naïvement en fenêtres sans contexte. |
| `NoteLite/practice-web/src/session.js` | `PracticeSession` associe par MIDI exact ; erreur intonation >35 cents n'empêche pas retour correct ; `PitchGate` silence/répétitions. Réutiliser concept mais adapter durée et règle d'acceptation. |
| `NoteLite/practice-web/src/score.js` | Gère divisions/transpose/tie ; warning reprises non déroulées ; premier tempo seulement. Pas de timeline canonique complète. |
| `NoteLite/practice-web/package.json` | pitchy 4.1.0, OSMD 2.1.3, fflate 0.8.2 ; versions du snapshot, pas nécessairement choix finaux. |
| `NoteLite/apple/AudiverisCore/LICENSE` | AGPL présente dans sous-composant ; ne pas supposer MIT global. |
| `OSMD/src/MusicalScore/MusicParts/MusicPartManagerIterator.ts` | `CurrentBpm`, `CurrentEnrolledTimestamp`, `CurrentVoiceEntries`, logique répétitions ; tests dédiés présents. Candidat à valider. |
| `UltraStarScore/src/ultrastar_score/scoring.py` lignes 16–25, 76–82, 187–245 | tolérance 0/1/2 demi-tons ; notes_hit somme beats_hit ; score pondéré durée ; rap ignore pitch si voicé. Ne pas reprendre comme score pédagogique. |
| `OpenVox/src/core/audio/audioEngine.ts`, `pitchDetector.ts`, `public/worklets/audio-processor.js` | architecture audio à examiner pour comparaison ; utiliser horloge PCM propre à Khorus. |
| `UltraSongs/python/transcribe_service.py`, `app/lib/align.ts` | fichiers de référence pour pipeline audio et alignement textuel ; GPL, pas de copie directe. |
| `Synctoolbox/synctoolbox/dtw/mrmsdtw.py` et features | référence pour alignement multirésolution ; ne pas assimiler alignement musical général à notation syllabe par syllabe. |

## Règles de réutilisation
Dépendance directe pour composants permissifs vérifiés ; pour code adapté, dossier provenance et notices conservées, fichier source/commit, modifications, vérification licence du fichier et contributions. Les projets copyleft servent de références à ce stade, sans copier d'extraits ni dériver un module avant décision de licence. Une séparation en processus, service ou dépôt ne garantit pas l'absence d'obligations GPL/AGPL ; obtenir avis adapté avant distribution. Ne pas décider implicitement que Khorus sera propriétaire ou open source : licence finale à choisir par propriétaire. Documenter aussi licences fonts, modèles, audio et partitions, y compris assets téléchargés.

## Supply chain
Produire SBOM lors de build, inventaire `THIRD_PARTY_NOTICES` à générer, hash des modèles, lockfiles, versions et URL upstream. Contrôler transitive deps, vulnérabilités, licenses et provenance. Ne pas vendor le snapshot complet. Les catalogues communautaires (USDB, Wikifonia, ABC) sont sources potentielles et ne constituent pas autorisation de redistribuer. Les fixtures publiques doivent être originales, domaine public vérifié ou licence compatible ; les fichiers personnels restent exclus.

## Empreinte du modèle inspecté

`SwiftF0/swift_f0/model.onnx` : 135090 octets ; SHA-256 `6385e8c2ebc3872e82c9ff5946228de44cd3be77a750ea53698b7dbfe94b0a22`. Empreinte du snapshot, pas une preuve de licence ou de performance.
