# 01 — Produit et périmètre

## Vision
Permettre à un utilisateur d'importer une chanson qu'il aime, d'entendre la mélodie, de s'exercer sans connaissances musicales puis de savoir exactement quelles notes il a reproduites. Un parent peut créer un profil local distinct pour un enfant et comparer des séances sur une référence identique. Khorus n'est ni un outil de diagnostic vocal ni un juge du talent musical.

## Parcours de référence

| ID | Parcours | Acceptation |
|---|---|---|
| U01 | Importer MusicXML/MXL ou MIDI | Aperçu, sélection voix/piste, avertissements, lecture correcte |
| U02 | Écouter une note et la répéter | La référence s'arrête ; l'utilisateur voit trop haut/bas, peut réessayer |
| U03 | Répéter une phrase | Choix de passage et tempo, résultat de chaque occurrence |
| U04 | Chanter synchronisé | Notes défilantes, repère temps, pause et reprise cohérentes |
| U05 | Consulter le rapport | N notes acceptées / total ; erreur médiane, stabilité, couverture et avertissements |
| U06 | Comparer deux profils | Même mélodie, plage, mode, paramètres et moteur ; sinon avertissement de non-comparabilité |
| U07 | Importer un MP3 vocal | Décodage local, alignement choisi, analyse et possibilité de corriger l'alignement |
| U08 | Créer une chanson | Import PDF ou MP3, édition, validation avant utilisation notée |
| U09 | Utiliser hors ligne | Après préparation des ressources, ouvrir, chanter et consulter les rapports sans réseau |
| U10 | Exporter et effacer | Fichier portable, effacement local explicite et vérifié |

## Périmètre par version
**MVP (P0–P3)** : microphone, calibrage, détecteur live, analyse finale versionnée, import MusicXML/MXL monodique et MIDI sélectionné, écoute, entraînement note/phrase, historique local minimal et rapports. Pas de backend requis. Si SwiftF0 web ne passe pas le benchmark, garder un mode expérimental ou moteur final de repli explicitement identifié.

**V1 (P4–P5)** : karaoké, UltraStar TXT, import MP3, chant libre avec estimation de confiance, édition des correspondances, comparaison et export. **Extensions (P6–P7)** : ABC, PDF, séparation et transcription audio, coach adaptatif, bibliothèque de chansons autorisées.

Hors périmètre initial : polyphonie chantée simultanée, détection automatique de paroles en direct, réseau social, compétition globale, diagnostic médical, correction de pitch en sortie audio, streaming de catalogues propriétaires, authentification cloud.

## Indicateurs produit
Temps import → premier exercice, proportion de séances terminées, notes cibles réussies sur un passage constant, progression entre tentatives, taux de rapports non évaluables et réessais. Pas de télémétrie externe par défaut ; mesurer localement en environnement de test. Les utilisateurs ne sont pas classés par talent. Pour les enfants, utiliser un langage neutre et des objectifs de pratique plutôt que des comparaisons sociales.

## Règles de comparaison
Un score doit être accompagné de son contexte : chanson et hash de référence, plage, version du moteur, profil de tolérance, accordage, octave, mode et qualité du signal. Toute modification explicite de tonalité crée un nouvel exercice. Ne jamais présenter une transposition d'exercice comme un score de la tonalité d'origine.
