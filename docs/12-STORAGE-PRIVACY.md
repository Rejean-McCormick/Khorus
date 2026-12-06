# 12 — Stockage local, confidentialité et portabilité

## Modèle de stockage
IndexedDB via Dexie pour métadonnées structurées ; OPFS pour gros fichiers si disponible, repli IndexedDB blobs/chunks. Tables initiales :

| Table | Clé / index | Données |
|---|---|---|
| profiles | id | nom local/pseudonyme, langue, préférences ; pas de date de naissance nécessaire |
| songs | id, title, updatedAt | métadonnées, droits, état validation, sourceHash |
| references | hash, songId | modèle canonique immutable et plage/version |
| sessions | id, profileId, referenceHash, createdAt | config, statut, versions, tentative parent |
| reports | sessionId | résumé, per-note metrics et diagnostics |
| assets | hash, ownerId | mime, taille, backend de stockage, état commit |
| settings | key | préférences versionnées |
| jobs | id, status | tâches locales, pointeurs temporaires |

Aucun compte requis. Séparation logique des profils, pas de promesse de protection contre un autre utilisateur du même navigateur. Export/import de bibliothèque et rapports en paquet versionné. Les données navigateur peuvent être évincées ; proposer sauvegarde et `navigator.storage.persist()` lorsque disponible, sans garantie.

## Cycle de vie des fichiers
Créer blob temporaire, vérifier taille/hash, puis enregistrer métadonnées en transaction ; finaliser ou rollback, nettoyage d'orphelins au démarrage. Déduplication par hash avec références explicites ; supprimer asset seulement quand plus de référence. OPFS et IndexedDB ne partagent pas une transaction : utiliser journal de commit, récupération et idempotence. Migrations transactionnelles de Dexie, backup avant migration destructive, test fixture ancienne version. Contrôler quotas via `navigator.storage.estimate()` ; si échec, ne pas perdre rapport ou source sans avertissement.

## Confidentialité
Audio PCM conservé temporairement pour analyse ; par défaut, supprimer brut après rapport. Historique métriques et profil local restent jusqu'à effacement. Opt-in distinct pour conserver enregistrement, et pour export de celui-ci. Un rapport exporté peut contenir données personnelles ; afficher contenu à exporter et demander confirmation. Aucune télémétrie externe, analytics, appel LLM, envoi de micro ni upload automatique. Aucun fichier de voix réelle d'enfant dans Git, CI, logs ou paquet documentation. Bibliothèque de chansons sous droits variables : conserver provenance et licences, partage non activé par défaut.

Effacement : supprimer séance + rapport + PCM + courbes dérivées non partagées ; effacement profil avec aperçu du nombre de séances ; effacement intégral avec confirmation, supprimer DB/OPFS et caches de contenu personnel, ne pas toucher aux fichiers exportés ailleurs. Une copie locale n'est pas un chiffrement ; proposer protection OS/appareil, pas de sécurité fictive. Si cloud ajouté, définir consentement, contrôle d'accès, rétention, sauvegardes, suppression et conformité applicable avant mise en service.

## Gestion des erreurs
Quotas, storage disabled, migration échouée, asset absent, hash invalide. Mode temporaire mémoire si stockage indisponible, utilisateur prévenu avant séance. Le rapport peut être exporté immédiatement. Export/import revalidé, chemin interne borné, migration explicite.
