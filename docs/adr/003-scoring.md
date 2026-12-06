# ADR 003 — Notation déterministe

**Contexte :** score karaoké pondéré par temps et correction de tonalité ne répondent pas au besoin de compter les notes justes.
**Décision :** calcul continu en cents, octave seule par défaut, aucune correction automatique de tonalité. Une occurrence = un poids. Dénominateur fixé avant test, incertitude visible. Rythme et stabilité distincts. Alignement contraint indépendant.
**Conséquences :** résultats parfois sévères, référence fiable indispensable. Versionner tous les paramètres et ne pas comparer sans contexte. Seuils pédagogiques à calibrer via tests, pas via modification rétroactive.
