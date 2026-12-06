# 05 — Importateurs et validation

## Interface commune
`importSong(input, options) → { songDraft, warnings, sourceDigest, candidates }`. Détection par signature/contenu, pas extension seule. Analyse en worker si possible, annulation, quotas, état de progression. Sélection de piste/voix via aperçu tessiture et écoute. Un import ne devient une référence qu'après validation explicite. Conserver original si l'utilisateur le souhaite.

## MusicXML / MXL (MVP)
Candidat principal : OSMD pour rendu + extraction d'une timeline via son modèle musical et son itérateur déroulé. Adapter isolé ; test de conformité avant adoption. Le code du snapshot `OSMD/src/MusicalScore/MusicParts/MusicPartManagerIterator.ts` expose `CurrentBpm`, `CurrentVoiceEntries`, `CurrentEnrolledTimestamp`, `CurrentSourceTimestamp` et informations de répétition. Les tests OSMD de répétitions sont des références, pas une garantie de couverture des partitions de Khorus.

Le parser NoteLite (`practice-web/src/score.js`) sert de repli documenté pour un sous-ensemble : score-partwise, divisions, durées, transpose, backup/forward, accords et liens tie. Son code ne déroule pas les reprises et ne retient que le premier tempo ; ne pas l'utiliser tel quel comme source canonique générale. Adaptation éventuelle après revue de licence par composant.

Gates : score-partwise, anacrouse, changements de divisions/tempo/mètre, voix/staff, accidents, transpose, notes liées, silences, reprises avec fins alternatives, accords et sauts D.C./D.S. Vérifier par fixtures manuelles et music21 comme comparaison indépendante. MXL : lire `META-INF/container.xml`, valider rootfile ; interdire résolution d'entités externes et ressources distantes. MusicXML timewise : convertir via outil validé ou afficher `UNSUPPORTED_FORMAT`, sans résultat approximatif. Ne pas injecter XML/HTML non assaini dans UI. Si l'adapter n'extrait pas un élément, signaler et bloquer score complet ou proposer explicitement une plage supportée.

## MIDI (MVP)
Utiliser @tonejs/midi derrière adapter. Sélection d'une piste ou voix monodique, lecture tempo map, PPQ, ticks et événements notes. Vérifier note-on velocity zero, note-off, chevauchements, percussion canal 10, pitch bend et SMPTE (support explicite ou refus). Les paroles peuvent être absentes. Ne pas extraire automatiquement une mélodie d'un arrangement polyphonique sans confirmation. La durée d'une note MIDI est dérivée de ses timestamps, pas des numéros de mesures inventés.

## UltraStar TXT (P4)
Importer métadonnées, BPM, GAP, événements notes, lignes, tags de rap/freestyle/golden et fins. Tenir compte des versions et des conventions pitch et unités temporelles ; confronter les parsers UltraStarScore/USDX sans copier du code GPL. Valider conversion pitch → MIDI avec fixtures et référence audible ; la signification des pitches diffère selon version, ne pas appliquer un offset universel. Les notes freestyle/rap non chantées ne font pas partie du dénominateur pédagogique, signaler la plage exclue avant le test. Défilement et audio utilisent une timeline commune avec offset explicite. Ne pas télécharger automatiquement un MP3 depuis un lien trouvé dans le TXT.

## ABC (P6)
ABCJS chargé à la demande ; sélectionner tune et voix, clé, longueurs, repeats et tempo ; convertir en modèle canonique et vérifier. Autoriser import de sources traditionnelles dont la licence est connue. Les bases communautaires ne garantissent pas les droits de redistribution.

## Erreurs et UX
`INVALID_FORMAT`, `UNSUPPORTED_FEATURE`, `POLYPHONIC_SELECTION`, `MISSING_TEMPO`, `INVALID_TIMELINE`, `UNTRUSTED_REFERENCE`, `LIMIT_EXCEEDED`, `CANCELLED`. Si tempo absent, proposer 100 BPM initial affiché et demandé en confirmation. Ne pas transformer une erreur en succès silencieux. Toute note supprimée apparaît dans le rapport d'import. L'utilisateur peut corriger puis créer une nouvelle version de référence.
