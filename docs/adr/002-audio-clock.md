# ADR 002 — Horloge et détecteurs

**Contexte :** alignement fiable et rétroaction rapide ; SwiftF0 nécessite dix hops futurs selon source, une seule inférence peut être trop lente en direct.
**Décision :** AudioWorklet PCM et sample indices, Pitchy rapide, SwiftF0 final après parity, workers, repli versionné. Pas de `performance.now()` comme temps de capture.
**Conséquences :** deux moteurs et resampling à tester, score live provisoire. Si benchmark montre un seul moteur suffisant, simplifier par ADR sans modifier scores historiques.
