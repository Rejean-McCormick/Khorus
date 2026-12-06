# 04 — Modèle musical et format Khorus

## Concepts
`Song` est la ressource musicale importée, avec identifiant, titre, provenance, licence et état de validation. `SourceNote` est la note écrite. `NoteOccurrence` est une occurrence jouée après déroulement des reprises. Deux passages de la même mesure ont des IDs d'occurrence distincts ; une liaison de prolongation est un événement soutenu avec plusieurs sources. Deux notes identiques réarticulées restent distinctes.

Un `PracticeReference` est une vue figée d'une voix monodique sélectionnée et d'une plage d'occurrences, avec accordage, tempo, transposition explicite (défaut 0), hash et timeline. Les scores se réfèrent à cette vue, jamais au document mutable.

## Unités et temps
Positions musicales rationnelles en noires depuis début (MusicXML divisions, MIDI ticks convertis en fractions réduites). Unité interne de tempo : noires/minute, quelle que soit l'unité de la marque de métronome. `TempoEvent` donne position et BPM > 0. Calcul par intégration par morceaux : pour Δq noires au tempo b, Δt = 60 Δq / b. Les silences et anacrouses gardent leur durée réelle. Temps en secondes float64 pour planification ; indices audio entiers pour capture. Pas d'accumulation par `setInterval`.

Exemple : 2 noires à 120 puis 2 à 60 → 3 s. Une noire pointée à 80 correspond à 120 noires/min. Toute note qui franchit un changement de tempo a une durée calculée sur les deux segments. Un tempo de pratique 0,75 multiplie les BPM, jamais les fréquences ; stocker le facteur. Les répétitions peuvent rejouer les événements de tempo ; valider les sauts et terminaisons. Borner le déroulement pour éviter les cycles malformés.

## Modèle de référence
Voir [contrats](contracts/core.ts). Conserver pitch écrit et pitch de concert ; les instruments transpositeurs sont convertis explicitement. MIDI réel permet microtonalité si le format l'offre ; v1 limite l'évaluation standard à tempérament égal A4 configurable (440 Hz défaut) et signale les autres tempéraments. `freq = a4 * 2^((midi-69)/12)`. Les glissandos, ornements et éléments non mesurés sont signalés ; exclure de la référence AVANT la tentative, pas après un échec.

## Identité et validation
IDs source déterministes par part/staff/voice/position/ordinal ; IDs occurrence par source + numéro de passage ; après édition, version de référence nouvelle. Canonicaliser JSON (ordre des clés stable, tableaux ordonnés, rationnels normalisés), SHA-256 sur données musicales et paramètres de référence pertinents. Contrôles : nombres finis, notes >0 de durée, tempos positifs, ordre monotone, aucune superposition dans voix évaluée, limites de taille, IDs uniques, provenance. La référence validée est immutable. Référence non validée utilisable en écoute, pas pour comparer des scores pédagogiques fiables.

## Conteneur `.khorus` v1
ZIP, noms ASCII réservés pour les fichiers internes. Obligatoires : `manifest.json`, `melody.json`. Facultatifs : `score.musicxml`, `lyrics.json`, `reference.ogg`, `accompaniment.ogg`, `cover.webp`. Le manifeste référence les fichiers autorisés, type, taille, hash SHA-256. Schéma : [song-manifest.schema.json](contracts/song-manifest.schema.json). La mélodie contient le `SongModel` canonique ; en import vérifier hashes et cohérence. Le MusicXML est conservé pour affichage et provenance, pas comme deuxième source indépendante du score.

Limites initiales proposées : archive 100 MiB, total extrait 250 MiB, 128 entrées, profondeur de chemin 4, 100 000 occurrences et 2 h max pour un paquet ; ajuster après tests. Refuser chemins absolus, `..`, doublons de noms normalisés, liens symboliques, entrées chiffrées, types inattendus, ratio extrême et décompression au-delà du budget. Ne jamais exécuter de contenu importé. Stocker les droits séparément pour partition, paroles, audio et illustration ; `unknown` par défaut interdit le partage intégré.
