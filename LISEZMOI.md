# Aide à la décision : risque d'inondation (Thiès, Mbour, Tivaouane, Khombole)

Arborescence : Script/ (R), Data/ (vos fichiers sources), Resultat/ (produit), web/ (site).

Lancer : ouvrir ce dossier comme dossier de travail dans R, puis `source("Script/executer_tout.R")`.
(Ou définir la variable d'environnement PROJET_RACINE.) Aucun chemin absolu n'est utilisé.

Principe : aucune donnée simulée ni imputée. Valeur invalide -> manquante (journal) ; valeur manquante -> reste vide.
Le site (web/index.html) s'ouvre directement dans un navigateur ; l'atlas lit les images dans Resultat/Phase8/.
