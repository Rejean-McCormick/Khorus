# 07 — Spécification normative de notation v1

## Contrat
Entrées figées : référence sélectionnée, occurrences attendues, frames valides/invalides, alignement monotone, configuration, versions des moteurs. Sorties : un résultat par occurrence, résumé, exclusions déclarées avant l'exercice, diagnostics. Fonction pure : mêmes entrées → mêmes résultats, indépendamment de l'UI. Les frames du détecteur final sont la source du rapport final ; score live provisoire. Aucun LLM.

## Erreur d'intonation
Pour une fréquence positive finie f et une cible t positive finie : `raw = 1200 * log2(f/t)`. Octaves libres : `e = raw - 1200 * floor((raw+600)/1200)` (intervalle [-600,600), convention +600 ramené à -600). Octaves strictes : `e=raw`. Une fréquence nulle/invalide donne null, jamais zéro. Ne jamais arrondir f à un MIDI avant cette opération. L'octave neutralisée est une équivalence de pitch class, pas une transposition estimée de toute la mélodie. À proximité de ±600, ne pas interpréter le signe comme une direction de correction fiable.

```ts
export function pitchErrorCents(f: number, t: number, octaveFree = true): number | null {
  if (![f, t].every(x => Number.isFinite(x) && x > 0)) return null;
  const raw = 1200 * (Math.log2(f) - Math.log2(t));
  if (!octaveFree) return raw;
  const wrapped = raw - 1200 * Math.floor((raw + 600) / 1200);
  return Math.abs(Math.abs(wrapped) - 600) <= 1e-6 ? -600 : wrapped;
}
```

Utiliser le résultat non arrondi pour la décision ; tolérance numérique 1e-6 cent pour les frontières. Référence A4 440 par défaut. Aucune estimation de tonalité utilisée pour améliorer le score. Une transposition explicite crée une référence différente avant la séance.

## Fenêtre d'évaluation
Pour chaque occurrence, l'alignement fournit `[start,end)` en temps de capture et qualité/ambiguïté. Une frame contribue sur son intervalle de support non chevauchant (délimité par milieux entre timestamps voisins, borné par hop nominal ; trous ne sont pas remplis). Intersecter avec l'intervalle assigné. Exclure les bords d'attaque/relâchement : `guard = min(0.04, 0.15*durationSec)` de chaque côté (paramètre initial). Pas de recherche de sous-fenêtre maximisant justesse. Fenêtre centrale C. Pour notes très courtes, garder fenêtres et signaler insuffisance plutôt que fusionner. Calculer le poids en secondes de chaque frame retenue. Le détecteur indépendant indique voiced/confiance, signal quality, fréquence et limites ; un signal valide mais faux reste valide.

## Couverture et stabilité
- `observedCoverage` = durée techniquement observée / durée C (silences compris).
- `voicedCoverage` = durée de frames valides voicées / durée C.
- `inToleranceRatio` = durée valide voicée avec |e| ≤ tolerance / durée valide voicée.
- `inToleranceCoverage` = même numérateur / durée C.
- `medianAbsErrorCents` = médiane pondérée des |e| ; `signedMedianCents` = médiane pondérée des e, null si wrap ambigu près de ±600. Ne pas confondre médiane signée et justesse (erreurs opposées peuvent s'annuler).
- `stabilityCents` = médiane pondérée des écarts absolus de pitch continu autour de la médiane (MAD non normalisé) dans la note ; employer la hauteur réelle en cents, non repliée à chaque instant, afin de détecter sauts d'octave. Flag distinct pour saut d'octave possible du détecteur. Ne pas masquer vibrato ; la stabilité n'est pas un diagnostic.
- `timingErrorMs` = attaque observée − attaque attendue sur le transport original (si mode synchronisé et attaque fiable), pas erreur après DTW. Null en mode libre v1 sauf ancrage explicite.

Médiane pondérée déterministe : trier valeur croissante, retourner première dont cumul atteint ≥ moitié du poids total ; en absence de poids, null. Toute frame a un poids unique et non réutilisé par deux occurrences.

## Classification et règle de réussite
Paramètres initiaux v1 : tolérance très juste 25 cents, presque juste 50 cents, imprécis 100 cents ; observedCoverage ≥ 0,8, voicedCoverage ≥ 0,6, inToleranceRatio ≥ 0,7, au moins 3 frames valides et ≥ 40 ms validés. Ces paramètres peuvent être calibrés par benchmark mais figés/versionnés pour tout rapport. L'alignement doit être non ambigu pour classer la hauteur. Priorité :

1. `unattempted` : occurrence non atteinte par arrêt utilisateur, reste au dénominateur si incluse dans plage initiale.
2. `uncertain` : qualité technique insuffisante (trou, bruit/repisse indéterminée), alignement ambigu, observation insuffisante ou durée de voix trop courte pour mesurer ; ne pas inventer de note.
3. `missed` : suppression confirmée par alignement fiable ou silence observé dans la fenêtre complète (absence de frames voicées et signal de qualité connu). Ne pas confondre micro défaillant et silence.
4. `uncertain` : si voicedCoverage ou nombre/durée de frames insuffisant mais présence vocale.
5. `very_correct` : médiane absolue ≤25 et ratio dans ±25 ≥0,7.
6. `close` : médiane absolue ≤50 et ratio dans ±50 ≥0,7.
7. `imprecise` : médiane absolue ≤100 mais critères de `close` non satisfaits.
8. `wrong` : médiane absolue >100.

Cas mixte : médiane faible mais ratio insuffisant => `imprecise` avec `unstable` flag. Paramètre de réussite configurable (pédagogique normal = 50) : `accepted = evaluable && medianAbs <= tolerance && inToleranceRatio >= minRatio`. Les classes descriptives fixes restent basées sur 25/50/100 ; si tolérance personnalisée, montrer séparément le nombre accepté et les classes. Les intervalles sont inclusifs à leur borne supérieure, classés par priorité. `unattempted`, `missed`, `uncertain` jamais acceptés.

## Agrégation
`N = nombre d'occurrences pitchées évaluables au sens de la référence (pas du signal), incluses avant le test`. `K = nombre accepted`. `successRate = K/N` (null si N=0). Toutes les notes de la plage pèsent 1, quelle que soit leur durée. Aucune suppression des ratés après la tentative. `N = very_correct+close+imprecise+wrong+missed+uncertain+unattempted`. Les notes exclues à l'import (rap, freestyle, non pitchées, non supportées) sont comptées et affichées à part. Résumé : médiane des médianes absolues des notes mesurables (même poids), médiane de MAD, couverture moyenne par note, counts et rythme distinct. Un score de jeu facultatif peut pondérer durée et combo mais doit s'intituler jeu, pas justesse.

Exemple : 10 notes dont 3 très justes, 2 proches, 2 imprécises, 1 fausse, 1 manquante, 1 incertaine => 5/10 = 50 % au seuil 50, jamais 5/8. Une chanson de 10 notes toutes transposées de +200 cents doit obtenir 0/10 si alignement correct. Un la 220, 440, 880 Hz accepté face à 440 en mode octaves libres ; 415,3047 Hz => -100, non accepté à ±50. Voir [vecteurs](contracts/scoring-vectors.json).

## Rapport reproductible
Persist `referenceHash`, IDs de la plage, tempo, A4, transposition explicite, detector id/version/modelHash, preprocessing version, alignment id/version/config/hash, scoring version/config/hash, frames digest si conservées, per-note metrics et flags. Précision stockée brute, affichage arrondi. Comparaison exige référence, plage, scoring config/version et detector pipeline identiques ; pour justesse, vitesse différente peut être affichée mais comparaison directe doit indiquer la différence. Les scores historiques ne changent pas après upgrade.
