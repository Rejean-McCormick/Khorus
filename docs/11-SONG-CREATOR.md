# 11 — Song Creator : importation avancée

## Frontière
Hors MVP. Service local facultatif ou CLI, pas de serveur distant obligatoire. Job `import → preprocess → infer → review → export` avec état, progress, logs sans audio, annulation, répertoire temporaire et nettoyage. Tous les modèles et licences vérifiés séparément. Les fichiers restent locaux ; aucune URL de téléchargement arbitraire exécutée.

## PDF → MusicXML
Audiveris externe (AGPL) avec version et options figées, CLI à confirmer par version ; Java selon build retenu. Ne pas embarquer le moteur modifié avant revue licence. Importer sortie `.mxl` / MusicXML via pipeline standard, afficher mesures invalides, voix superposées, notes manquantes, key/tempo suspect. Comparaison visuelle PDF/partition, édition manuelle et approbation. Un OMR est une proposition, pas une vérité terrain. Pour partitions déjà numériques préférer MusicXML original plutôt que reconnaissance optique. Gérer PDF volumineux/endommagé par limites, sandbox locale et timeout.

## Audio → mélodie
1. Décoder fichier, resampling et niveau de signal préservé ; choisir extrait.
2. Si mix, séparation Demucs en mode local (voix, accompagnement) ; possibilité de fournir stem vocal déjà isolé. Conserver audio original et hash si opt-in. Séparation peut produire artefacts et n'est pas garantie.
3. SwiftF0 sur stem vocal mono → courbe continue. Basic Pitch propose notes/attaques et durées, pas oracle ; fusion par confiance et écoute. Gérer bruit, harmoniques, notes réarticulées, glissés, rap, chœurs et doublages. Extraire une ligne monodique après sélection, jamais convertir tous les sons en notes cibles.
4. Déduire tempo et grille seulement comme hypothèse modifiable ; conserver timings originaux et quantification séparés. Ne pas transposer automatiquement.
5. Transcription paroles facultative Whisper/WhisperX (non dans snapshot sous forme de dépôt dédié, nouvelle dépendance à auditer), ou paroles fournies par utilisateur. Alignement monotone avec corrections. Pas de redistribution de paroles protégées sans droits.
6. Éditeur piano roll : déplacer début/fin, split/merge, modifier pitch, marquer non chanté, écouter source et synthèse, undo/redo. Conserver provenance et corrections. Référence non approuvée = score non validé.
7. Export `.khorus`, MIDI, MusicXML si notation définie. Vérification reimport et timeline. Export de paroles/audio selon autorisation.

## Optimisations
Ne pas installer PyTorch/Demucs dans bundle PWA. Exécuter modèles séquentiellement, libérer ressources entre étapes, cache par hash d'entrée + config, limiter CPU/RAM et fichiers temporaires. GPU optionnel, fallback CPU explicitement plus lent. Port Python local sous `tools/song-creator` avec uv lock, sorties JSON versionnées. Si API locale devient nécessaire : bind loopback, auth token éphémère, CORS restrictif, chemins confinés, pas de shell injection, file de jobs bornée.

## Acceptation
Sur voix synthétique/chant public autorisé, mesurer onset precision/recall, erreurs de pitch et durées face à annotation indépendante. Afficher incertitude par note. Sur chansons réelles, validation humaine avant notation. UltraSongs (`python/transcribe_service.py`, `app/lib/align.ts`) est référence GPL, pas base automatiquement réutilisée. Aucun test de qualité de transcription n'a encore été exécuté pour Khorus.
