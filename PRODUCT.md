# PRODUCT.md — Aide à la décision : risque d'inondation

## Identité et contexte
- **Nom** : Aide à la décision : risque d'inondation (Thiès, Mbour, Tivaouane, Khombole — Campagne 2025)
- **Public cible** : Décideurs et gestionnaires du territoire, jury universitaire et public lors d'une soutenance (Licence 3 Géomatique, Université Iba Der Thiam de Thiès).
- **Objectif principal** : Hiérarchiser les visites de terrain selon le niveau de risque d'inondation observé et la récurrence, en toute transparence sur la qualité des données.
- **Ton et langue** : Sobre, institutionnel, clair, scientifique — Français (`fr`).

## Contraintes et principes de véracité
- **Architecture** : Site statique HTML5 / CSS3 / JavaScript natif + Leaflet (bibliothèques auto-hébergées dans `web/lib/`), hébergeable gratuitement (GitHub Pages / local).
- **Charte** : 3 couleurs de marque (`#0b3c5d` bleu profond, `#0b6e99` bleu eau, `#edae49` ambre) + neutres (`#f6f9fb`, `#ffffff`, `#1a2530`, `#8a8f94`). Couleurs de risque/priorité réservées aux données (`P1 #d7191c`, `P2 #ff7f00`, `P3 #4daf4a`, `À documenter #8a8f94`), toujours accompagnées d'une étiquette texte.
- **Données** : 240 zones ponctuelles issues du sujet de travaux pratiques (non validées sur le terrain). Aucune valeur inventée ou imputée ; toute absence reste « Non disponible » / « À documenter ».
- **Logique métier préservée** : Seuils 12 cm et 25 cm et règles P1/P2/P3 inchangés dans `web/js/regles.js`.
