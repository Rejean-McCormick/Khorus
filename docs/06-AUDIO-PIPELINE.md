# 06 — Audio, DSP et horloge

## Capture
`getUserMedia` via geste utilisateur et contexte sécurisé ; mono souhaité. Demander `autoGainControl:false`, `noiseSuppression:false`, `echoCancellation:false` pour mesure sèche, inspecter settings réels (contraintes non garanties). Mode haut-parleur séparé expérimental avec AEC. Une seule acquisition ; AudioWorklet transmet PCM float32, sample index, taille, sampleRate et epoch. Pas de DOM, allocations répétées, inférence neuronale ou I/O bloquante dans `process()`. Buffer circulaire borné ; SharedArrayBuffer uniquement si isolation cross-origin, sinon transfert de buffers réutilisables. Overflow => enregistrer trou temporel, ne pas recoller les blocs.

## Horloge et latence
Le sample index se rapporte au contexte audio et au segment de capture. `timeSec = (sampleIndex - originSample)/sampleRate`; enregistrer fenêtre, convention de timestamp (centre pour Pitchy ; convention de hop début pour SwiftF0 conforme upstream), remap après resampling. Planifier audio de référence via AudioContext time ; map transport par segments `{audioStartSample, songStartSec, speed}` ; pause/seek ouvre un nouveau segment. `currentFrame` ou compteur aligné à `currentFrame` dans worklet ; détecter changement de périphérique/suspension. Mesurer latence entrée/sortie par test loopback/calibrage, ne pas déduire d'un timestamp Worker. `performance.now()` sert uniquement à métriques de latence et animation. Décalage estimé et incertitude persistés ; ne pas optimiser le décalage pour maximiser la justesse.

## Détecteurs
| | Live | Final |
|---|---|---|
| Technologie | Pitchy MPM | SwiftF0 ONNX Runtime Web |
| Entrée | PCM mono natif | PCM mono 16 kHz |
| Fenêtre initiale | 2048 à 48 kHz (42,7 ms), 4096 si graves | Modèle et wrapper de référence |
| Hop initial | ~10–16 ms | 256 échantillons = 16 ms |
| Confiance | clarté, seuil initial 0,90 | score voisement, seuil upstream 0,50 |
| Exécution | Worker, frame continue | Worker, batch après session |

Garder valeurs brutes (Hz, confiance, RMS, peak, clipping, flags), pas de quantification MIDI avant notation. Seuils ne sont pas comparables entre détecteurs. Évaluer 65–1200 Hz initialement (réglable ; ne pas filtrer vers la note cible). Détection de silence numérique, bruit, clipping et signal trop faible distincte de confiance. Lisser uniquement l'affichage ou un mode de traitement versionné ; ne pas supprimer arbitrairement vibrato ni glissés.

## Port SwiftF0 — contrat vérifié dans snapshot
`swift_f0/core.py` : audio float32 `[1,N]`, entrées scalaires `fmin`, `fmax` float32, sorties `pitch`, `confidence`. 16 kHz, hop 256, plage 46,875–2093,75 Hz ; fenêtre de blocs 1875 frames, contexte gauche 11, anticipation 10 (160 ms). `timestamps = frameIndex*0.016`. Seuil peak < 0,001 => confiance 0 pour silence numérique. Conserver le même comportement pour audio court (<hop), fin de bloc et troncature ; reproduire les tests de parity de sortie (batch/stream et Python/web). Model `SwiftF0/swift_f0/model.onnx` = 135090 octets dans snapshot ; hash dans audit. Les performances web ne sont pas démontrées. Rééchantillonner avec filtre anti-aliasing stateful, convention de délai documentée ; test sur 44,1/48/96 kHz. Épingler runtime/model et versions ; WASM 1 thread de base, multi-thread seulement isolé et mesuré, WebGPU facultatif. Ne jamais faire dépendre le moteur final de disponibilité GPU.

## Budget et repli
Objectifs initiaux : feedback p95 <100 ms (capture→affichage, hors calibration ; mesurer sur appareil), rendu jusqu'à 60 FPS, pas de dropout sur 5 min. Fenêtre 4096 peut compromettre la latence, comparer compromis. Limiter file live à frames récentes ; final utilise PCM complet, pas seulement frames affichées. En cas de panne ONNX, offrir reprise ou analyse Pitchy explicitement versionnée, non comparable sans avertissement. PCM 48 kHz float32 mono ≈11,52 Mo/min ; spool par chunks vers OPFS/IndexedDB si nécessaire, limites configurables. Effacer fichiers temporaires par défaut.

## Référence sonore et fuite
Mode écoute-répète : jouer référence, attendre fin réelle du son + guard initial 150 ms ajusté au périphérique, seulement ensuite ouvrir fenêtre notée. Mode écouteurs recommandé pour karaoké. Haut-parleur + microphone : détecter risque de repisse via corrélation avec référence et signal de contrôle, invalider ou signaler ; ne pas prétendre séparer parfaitement les voix. Tests avec microphone captant uniquement le playback obligatoires. Pas de retour micro vers haut-parleurs par défaut. Volume réglable, sans forcer la voix de l'utilisateur vers une tessiture inconfortable.
