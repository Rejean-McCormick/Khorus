# Khorus — Documentation du projet

**Version de conception :** 0.1 · 2026-12-06  
**Statut :** spécification pré-implémentation, non certification de performances.

Khorus est un coach vocal local-first pour apprendre à chanter juste sur une mélodie importée. Il vise les débutants, enfants accompagnés d'un adulte et adultes, sans exiger de savoir lire une partition. Il sépare justesse, rythme, stabilité et couverture. Il permet de changer d'octave sans autoriser une correction implicite de tonalité.

## Lire dans cet ordre

| Document | Contenu |
|---|---|
| [01 — Produit](01-PRODUCT.md) | Besoins, périmètre, parcours, critères d'acceptation |
| [02 — Architecture](02-ARCHITECTURE.md) | Stack, frontières, flux, choix techniques |
| [03 — Dépôt et développement](03-DEVELOPMENT.md) | Monorepo, commandes prévues, conventions, CI |
| [04 — Modèle musical](04-MUSIC-MODEL.md) | Notes, tempo, répétitions, identités et format `.khorus` |
| [05 — Importateurs](05-IMPORTERS.md) | MusicXML, MIDI, UltraStar, ABC, validation |
| [06 — Audio](06-AUDIO-PIPELINE.md) | Capture, horloge, rééchantillonnage, détecteurs, latence |
| [07 — Notation](07-SCORING-SPEC.md) | Algorithme normatif, métriques, seuils et exemples |
| [08 — Alignement](08-ALIGNMENT.md) | Chant libre, synchronisé, notes répétées, incertitude |
| [09 — Pédagogie](09-COACHING.md) | Modes d'exercice, progression et sélection des difficultés |
| [10 — UX](10-UX-UI.md) | Écrans, interactions, accessibilité, rendu |
| [11 — Song Creator](11-SONG-CREATOR.md) | PDF, MP3, édition, outils facultatifs |
| [12 — Stockage](12-STORAGE-PRIVACY.md) | Dexie, OPFS, confidentialité, sauvegarde |
| [13 — Tests et benchmarks](13-TESTING-BENCHMARKS.md) | Oracles, fixtures, appareils, critères de sortie |
| [14 — Déploiement](14-DEPLOYMENT.md) | PWA, sécurité, cache, observabilité |
| [15 — Sources et licences](15-THIRD-PARTY.md) | Audit du snapshot, sélection des 23 dépôts |
| [16 — Roadmap](16-ROADMAP.md) | Lots exécutables, dépendances et définition de terminé |
| [17 — Risques](17-RISKS.md) | Risques, hypothèses, validations et décisions ouvertes |
| [Contrats TypeScript](contracts/core.ts) | Interfaces de référence, à adapter lors de l'implémentation |
| [Schéma du manifeste](contracts/song-manifest.schema.json) | Format de paquet v1 proposé |
| [Vecteurs de notation](contracts/scoring-vectors.json) | Cas de référence pour les tests |
| [ADR](adr/README.md) | Historique des décisions structurantes |
| [Manifest des sources](references.manifest.json) | Les 23 commits exacts du snapshot fourni |

## Convention normative

**DOIT** = invariant d'acceptation. **DEVRAIT** = recommandation modifiable par ADR. **PEUT** = extension facultative. Les seuils numériques notés « initial » sont des paramètres proposés à calibrer, non des résultats expérimentaux. La formule et les règles de dénominateur de la notation sont normatives pour v1. Toute modification qui affecte un score publié crée une nouvelle version de configuration ou d'algorithme.

## État initial

Sources disponibles dans le snapshot `singcoach-references_Code_snapshot.zip` : 23 dépôts, 18 453 fichiers recensés dans l'index (hors index embarqué), 620 893 252 octets recensés. Les références sont consultables mais ne font pas partie de la distribution de Khorus. Aucun code applicatif Khorus n'est livré avec cette documentation. Les commandes et chemins futurs sont des cibles de réalisation. Voir [15](15-THIRD-PARTY.md) pour les constats directement vérifiés et [17](17-RISKS.md) pour les inconnues.

## État de livraison
- [18 — État réel du prototype v0.2.0](18-IMPLEMENTATION-STATUS.md)
- [19 — Notes de version et validations](19-RELEASE-v0.2.md)
- [20 — Backlog restant](20-REMAINING.md)

## État de livraison 0.4.0
[Note de version v0.4](22-RELEASE-v0.4.md) · [État](18-IMPLEMENTATION-STATUS.md) · [Backlog](20-REMAINING.md). Les spécifications ci-dessus restent des objectifs, pas des revendications de fonctionnalités déjà validées.

## État de livraison 0.5.0
[Note de version v0.5](23-RELEASE-v0.5.md) · [État](18-IMPLEMENTATION-STATUS.md) · [Backlog](20-REMAINING.md). Les fichiers 01–17 sont la conception cible et non un inventaire du code présent.

## État de livraison 0.6.0
[Note de version v0.6](24-RELEASE-v0.6.md) · [État](18-IMPLEMENTATION-STATUS.md) · [Backlog](20-REMAINING.md).
