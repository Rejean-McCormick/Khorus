# ADR 004 — Modèle musical unique

**Contexte :** NoteLite ne déroule pas reprises ni tous tempos, OSMD possède un itérateur ; deux timelines risquent de diverger.
**Décision :** modèle canonique immutable, adaptateurs par format, OSMD candidat pour rendu et extraction, gate fixtures. Si échec, parser dédié support limité explicite, rendu réconcilié par IDs. MIDI via ToneMidi.
**Conséquences :** nécessité de tests de sémantique musicale et de validation d'import. Ne jamais promettre support MusicXML universel dès MVP.
