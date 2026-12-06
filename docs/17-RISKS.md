# 17 — Risques, hypothèses et décisions ouvertes

| Risque | Impact | Mitigation / gate |
|---|---|---|
| Détecteur confond harmonique et F0, surtout voix aiguë | Score faux | Corpus annoté et mesures séparées ; flags octave/discordance |
| SwiftF0 ONNX Web incompatibilité ou latence | Analyse finale indisponible | parity P0 ; fallback explicite versionné |
| Playback capté par micro | Faux succès | Écoute-répète, écouteurs, test repisse, signal incertain |
| Latence inconnue / trous PCM | Rythme et alignement faux | horloge PCM, calibrage, flags et tests |
| Alignement trop permissif | Score gonflé | ancres indépendantes, contraintes, tests transposition |
| Notes répétées sans attaque nette | Double attribution | fenêtre explicite, incertitude, pas de duplication |
| Import XML incomplet | Référence fausse | validation timeline, review, refus sous-ensemble non supporté |
| OMR/audio auto imprécis | Mauvaise cible | éditeur et validation humaine |
| Quota, eviction, migration | Perte données | backup/export, journal, tests, mode mémoire |
| Copyleft/modèles/partitions | Distribution non conforme | audit par composant, notices, décision licence |
| iOS / Android hétérogènes | Micro ou PWA instable | tests physiques, repli progressif |
| Vibe coding multiplie frameworks | Dette / code fragile | AGENTS, lots petits, CI, ADR, frontières |
| Enregistrements d'enfants exposés | Confidentialité | local par défaut, opt-in, exclusion Git/logs, suppression |

## Décisions encore ouvertes
Licence Khorus et mode de distribution ; appareil de référence et navigateurs minimum ; modèle final après benchmark ; choix OSMD timeline ou adaptateur de repli ; paramètres de seuil, couverture et durée après calibration ; corpus vocal annoté autorisé ; taille maximum et rétention des PCM ; distribution des outils facultatifs et droits des catalogues. Ne pas prendre ces points pour des décisions utilisateur déjà approuvées. Toute nouvelle dépendance nécessite justification et pin.

## Ce qui est vérifié vs proposé
Le ZIP et son manifest ont été relus ; les contrats SwiftF0, NoteLite, UltraStarScore et l'itérateur OSMD ont été inspectés, ainsi que les déclarations de licences. Le modèle ONNX est disponible. Les performances relatives des moteurs, l'exactitude complète des imports, l'alignement libre et l'expérience sur appareils mobiles ne sont pas démontrés par cet audit. Les scores précédemment estimés sur des voix personnelles ne sont pas des annotations de référence. Aucune compilation complète ni nouvelle exécution de benchmark n'est revendiquée ici. Les règles de notation et seuils initiaux sont des spécifications nouvelles et explicites, destinées à être validées.
