# 14 — Déploiement, sécurité, observabilité

## Distribution
Build Vite statique HTTPS (localhost pour développement). PWA installable lorsque navigateur le permet. Service worker precache shell, assets versionnés et ressources indispensables ; modèle ONNX et WASM téléchargés à la demande avec écran de préparation hors ligne. Ne pas précacher toute la bibliothèque ni gros modèles facultatifs. Aucun backend requis pour MVP. Pas d'appel CDN de runtime non épinglé ; servir modèles/WASM avec versions et intégrité. Tester cold start offline et après upgrade.

## Mises à jour
Nommer assets par hash, cache par version, nettoyage anciens caches après activation. Proposer refresh lorsque séance inactive ; ne pas mettre à jour scoring ou worker pendant une capture. Migration stockage avant nouvelle session. Rollback vers build antérieur seulement si schéma compatible ; préserver données. CI construit et vérifie artefacts statiques, licences, taille, test offline. Environnement preview séparé, données navigateur distinctes.

## En-têtes et politique réseau
HTTPS, CSP restrictive (self, workers et WASM nécessaires ; tester `wasm-unsafe-eval` si runtime le requiert), `Permissions-Policy: microphone=(self)`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, frame-ancestors none. Définir MIME audio/wasm corrects. COOP same-origin + COEP require-corp pour SharedArrayBuffer si déploiement le supporte ; garantir que toutes ressources respectent CORS/CORP. Sans isolation, repli buffers transférables et ONNX mono-thread. Ne pas introduire scripts externes uniquement pour obtenir une métrique. Vérifier droits de micro dans iframe (non supporté par défaut).

## Surface d'attaque
Imports non fiables : taille maximale, validation schema, limites XML/ZIP, pas d'entités ou ressources externes, pas de HTML utilisateur injecté, pas d'exécution de fichier, nom de chemin normalisé. Worker et outils locaux soumis aux quotas et timeout. Verrouiller dépendances, audit de vulnérabilités et notices ; code copié par agent considéré comme non approuvé avant review. Pour serveur local optionnel, aucun accès public par défaut.

## Observabilité locale
Diagnostic opt-in exportable : versions, appareil/navigateur, sample rates, dropped blocks, temps d'inférence, latence, niveaux agrégés, erreurs de permission, quotas et nombre de notes incertaines. Aucun PCM, paroles, nom de profil ou chemin privé dans logs par défaut. Redacter détails avant export. Ne pas confondre erreurs d'algorithme avec erreurs utilisateur ; afficher qualité de mesure. Les logs sont bornés et purgés.

## Support
Matrices d'appareils testés à publier ; navigateurs non compatibles : lecture/import possible, capture désactivée avec explication. Pas de promesse de PWA identique à natif iOS. Capacitor seulement après besoin démontré (permissions, codecs, background) avec audit de sécurité et stockage.
