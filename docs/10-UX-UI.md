# 10 — UX, UI et visualisation

## Navigation
Accueil : reprendre un exercice, Coach, Karaoké, Analyse, Bibliothèque, Song Creator, Progression. Les fonctionnalités futures affichent état non disponible plutôt que fausse action. Profil local actif et bouton changer profil. Sur mobile navigation basse (max 5 destinations), desktop sidebar, modes en sous-pages. Français Canada par défaut ; internationalisation via dictionnaires, noms de notes do/ré/mi et lettres C/D/E configurables.

| Écran | Comportements |
|---|---|
| Bibliothèque | Recherche locale, filtres tessiture/difficulté/source, import drag/drop et fichier, état validation |
| Import review | Aperçu notes/tempo, pistes, lecture, avertissements, sélection plage, validation |
| Audio Lab | Permission, niveau, confiance, Hz/cents, test silence, calibrage, comparaison moteurs |
| Practice | Note cible, écoute, micro, indicateur haut/bas, feedback et retry, skip |
| Phrase / Karaoké | Canvas timeline, courbe chantée, notes cibles, paroles, transport, tempo, boucle |
| Partition | OSMD, curseur d'occurrence déroulée, zoom, sélection mesures, couleur accessible |
| Report | K/N, counts, qualité, erreur médiane, timing, courbe, détails par occurrence et écoute A/B |
| Compare | Deux séances compatibles, même échelle et référence, différences, avertissement si incompatibles |
| Song Creator | Timeline éditable, source audio, notes incertaines, sélection et validation |
| Settings | Micro, langue, octave, seuil, audio, stockage, export/effacer |

## Rendu
Canvas 2D pour courbes et piano roll, temps x, cents/pitch y ; note cibles en bandes avec tolérance affichée. Afficher la courbe dans l'octave de référence si mode octaves libres, mais offrir vue pitch réel et afficher indicateur d'octave ; les sauts d'octave réels restent visibles dans rapport. Éviter saut visuel à ±600 par rupture de ligne. Canvas utilise horloge transport, requestAnimationFrame, décimation min/max des points par pixel, devicePixelRatio borné (initial 2), virtualization des notes hors viewport ; UI React rafraîchie au plus 10–20 Hz. Utiliser SVG OSMD pour partitions ; les sélections de répétitions se réfèrent à IDs occurrence/source, pas coordonnées à l'écran.

## Design system
Style clair et sombre, accent turquoise, cible neutre, succès vert + icône, erreur ambre/rouge + texte, incertain gris + motif. Contraste WCAG AA objectif, zones tactiles ~44px, focus visible, clavier, réduction de mouvement, aria-label et synthèse textuelle des graphes. Ne jamais transmettre un état uniquement par couleur. En mode enfant : 1 action centrale par écran, grosses commandes, textes courts ; les paramètres avancés restent dans menu adulte local (ce n'est pas une barrière de sécurité).

## États obligatoires
Chargement modèle, permission refusée, micro absent, interruption, codec non supporté, quota dépassé, fichier invalide, modèle indisponible offline, analyse annulée, signal trop faible, haut-parleur susceptible de fausser score, alignement ambigu. Chaque état offre explication et récupération réelle. Aucune note de réussite affichée sans données. Rapport final indique moteur et paramètres ; live clairement provisoire. Les changements de tolérance après session produisent simulation explicitement distincte du rapport original.
