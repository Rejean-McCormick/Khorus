# 09 — Moteur pédagogique

## Modes et principes
Écoute-répète : jouer une note ou phrase, silence de garde, capter, montrer direction et stabilité, réécouter. Note par note : progression après réussite ou skip explicite. Phrases : segments de 3–8 notes ou groupements de paroles/respirations, tempo ralenti configurable. Karaoké : lecture synchronisée. Analyse MP3 : diagnostic, non exercice. Toujours possibilité de changer d'octave de lecture explicitement pour confort, sans modifier pitch class ; conserver la configuration. Ne jamais demander de pousser la voix ou de maintenir une note inconfortable.

## Progression adaptative (proposition déterministe)
Niveau 1 reproduire note, 2 la tenir, 3 deux notes, 4 trois à cinq notes, 5 phrase lente, 6 paroles, 7 tempo original, 8 sans référence. Pour une phrase de difficulté actuelle : si deux tentatives consécutives avec ≥80% acceptées et couverture ≥80%, proposer passage suivant ou vitesse +10 points de %. Si <50% ou plusieurs notes incertaines, proposer segment plus court ou revoir micro ; ne pas pénaliser un signal non fiable. Tempo initial de phrase 0,75x. Limites 0,5–1x en progression, personnalisables. Tous ces seuils sont initiaux ; la personne peut désactiver adaptation.

## Sélection d'exercices
Calculer priorité à partir des erreurs récentes sur la même référence et le même niveau de seuil : médiane absolue, répétition des ratés, faiblesse de transition, couverture et récence. Distinguer note isolée, intervalle, phrase. Une note incertaine reçoit priorité « qualité du signal », pas « fausse note ». Choisir passage autour de l'occurrence (1–2 notes de contexte), garder ordre musical. Historique conserve premier essai, meilleur essai et dernier essai sans les mélanger.

## Feedback
- En direct : indication continue `plus haut / plus bas / dans la zone` avec confiance suffisante ; sinon `signal insuffisant`.
- Après : une force mesurée, une cible précise (ex. « la troisième note était souvent trop basse »), proposition de répétition et lecture A/B.
- Enfant : symboles + textes, animation discrète, aucune humiliation, pas de classement global, pas de comparaison adulte/enfant par défaut. Les récompenses concernent pratique et amélioration ; la note objective demeure inchangée.

## États de session
`idle`, `ready`, `referencePlaying`, `guard`, `recording`, `paused`, `analyzing`, `report`, `error`, `cancelled`. Les transitions sont testables sans React. Un retry crée tentative liée, pas réécriture du score. Pause interrompt transport/capture notée ; resume ouvre segment. Stop est toujours accessible. Une session interrompue produit rapport partiel explicitement identifié.
