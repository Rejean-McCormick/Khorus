# v0.6.4+lyrics.4 — Rétablissement des titres du catalogue

Base exacte : `znapshot_Khorus_12071515.zip`, version `0.6.4+lyrics.3`.

- Rétablit `Vive le vent — refrain simplifié`, nom du catalogue v0.6.4. La R3 avait renommé cette référence `Dans la neige — air de Jingle Bells` sans demande explicite.
- La correction en lecture ne renomme que les copies correspondant au titre R3 et à la référence musicale d'origine, avec paroles R3 exactes, anciennes paroles R2 exactes ou paroles absentes. Les titres personnalisés et les paroles éditées ne sont pas écrasés. Aucun effacement ni écriture de migration IndexedDB.
- Les paroles françaises alternatives livrées en R3 ne changent pas. Le panneau Paroles indique clairement leur nature, même si la chanson est approuvée. Cela concerne Vive le vent, Douce nuit et Ode à la joie ; il ne s'agit pas de leurs paroles françaises usuelles. Leur remplacement par les véritables paroles nécessite une source autorisée et un alignement musical vérifié. Aucun nouveau texte n'est inventé dans cette révision.
- Pas de changement du moteur audio, du score, de la bibliothèque catholique ou du stockage des pistes. Cache PWA actualisé.

## Validation locale

- `npm test` : 188/188, dont 2 nouveaux tests sur les titres, la migration et la provenance des paroles.
- `npm run typecheck` : PASS.
- Comparaison des catalogues exécutables v0.6.4 (snapshot 12071333) et lyrics.4 : six titres, identifiants, hashes, notes (hors paroles), tempi, voix et approbations identiques (165 notes).
- `python -m py_compile tools/lyrics-browser-smoke.py` : PASS. Exécution Chromium bloquée sur localhost par `ERR_BLOCKED_BY_ADMINISTRATOR` ; validation Windows requise.
- Les paroles et leur prosodie restent à vérifier musicalement. Aucun test ne certifie la précision acoustique réelle.

Installer sur lyrics.3 après sauvegarde ; ne pas réinstaller les dépendances optionnelles. Ne pas modifier le catalogue ou substituer des paroles sans une demande explicite.
