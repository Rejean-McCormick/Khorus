# ADR 001 — Local-first

**Contexte :** coaching familial, voix personnelles, besoin de fonctionnement hors ligne. Alternatives : SaaS centralisé, natif, PWA locale.
**Décision :** PWA statique React/TS, IndexedDB/OPFS, aucun compte ni serveur obligatoire. CLI/service local seulement pour traitements avancés. Capacitor si besoin démontré.
**Conséquences :** quotas navigateur, permissions et compatibilité à tester ; pas de sync automatique. Les données ne sont pas envoyées par défaut. Réévaluer si besoins utilisateurs de synchronisation explicite ou codecs non supportés.
