# Audit technique, UI/UX, géomatique et véracité

**Projet :** Plateforme webmapping — Risques d'inondation (Thiès, Mbour, Tivaouane, Khombole)  
**Date de l'audit :** 2026-12-11  
**Méthodologie :** Lecture intégrale des scripts R (`Script/*.R`) et du site (`web/*.html`, `web/css/style.css`, `web/js/*.js`), recalcul des indicateurs sous R (`Rscript 4.5.2`) à partir de `Resultat/Phase7/base_finale.csv`, et tests réels sur serveur HTTP local (`http://localhost:8765/web/`) via Chrome headless (desktop `1366×900`, mobile `375×812`, réseau ralenti Slow 3G).

---

## 1. Tableau des constats (Audit)

Format : `[ID] [gravité] [fichier:ligne] [constat] [cause] [correction]`

### 1.1 Erreurs, chemins cassés, code mort et cas limites

| ID | Gravité | Fichier : ligne | Constat | Cause | Correction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-01** | Critique | `Script/00_config.R:5-6,54-59` | Le dossier `Data/` (`zones.csv`, `environnement.xlsx`, `pluie_mensuelle.txt`, `Data/shp/`) est absent du dépôt. | Seuls `Resultat/`, `Script/` et `web/` sont présents dans l'espace de travail ; `executer_tout.R` échoue si lancé en l'état. | Fournir ou documenter l'emplacement des données brutes dans `Data/` et vérifier leur présence au lancement du script R unique. |
| **AUD-02** | Majeure | `web/js/diagnostic.js:75` | `Object.keys(D.correlation[0])` lève une `TypeError` si `D.correlation` est vide. | Absence de garde sur la longueur du tableau `D.correlation` avant d'accéder à l'index `0`. | Ajouter une vérification `if (D.correlation?.length)` et afficher un état vide explicite sinon. |
| **AUD-03** | Majeure | `web/js/diagnostic.js:52-53` | `D.inertie[0].inertie_pct` et `D.inertie[1].inertie_pct` sont lus sans garde. | Si `D.inertie` est vide ou incomplet, le rendu du graphique ACP plante. | Utiliser `D.inertie?.[0]?.inertie_pct?.toFixed(1) ?? "—"` et gérer le cas `points.length === 0`. |
| **AUD-04** | Mineure | `web/js/carte.js:57-66` | `plusProche(z)` recrée un objet `L.geoJSON(e.geojson)` à chaque clic sur une zone et `equipements` est absent de `window.COUCHES`. | Aucun cache de la couche équipements et absence de `equipements.shp` lors de l'export Phase 9 (`Resultat/Phase9/console.txt:32`). | Pré-calculer ou mettre en cache les centroïdes si la couche existe, sinon ne pas afficher de donnée inventée. |
| **AUD-05** | Mineure | `web/presentationen_60s.html` & `web/video_risque_inondation_60s.mp4` | `presentationen_60s.html` (32,4 Ko) est un fichier orphelin non lié ; la vidéo pèse 3,9 Mo (> seuil 1–2 Mo). | Ancienne présentation conservée dans `web/` sans lien dans `PAGES` (`commun.js:17-24`). | Supprimer ou archiver `presentationen_60s.html` et compresser/externaliser la vidéo si conservée. |
| **AUD-06** | Mineure | `web/css/style.css:11,38` | `.badge` est inutilisé dans tout le HTML/JS ; 4 alias CSS (`--bleu-900`, `--bleu-700`, `--bleu-100`, `--ambre`) doublonnent les variables principales. | Reliquats d'une version antérieure conservés pour compatibilité. | Nettoyer les classes mortes et unifier les variables CSS `:root` lors de la refonte. |
| **AUD-07** | Mineure | `web/js/accueil.js:5-9`, `web/js/vues.js:15-16`, `web/js/diagnostic.js:9` | Calcul de médiane dupliqué dans 3 fichiers JS différents. | Absence de fonction utilitaire partagée dans `commun.js`. | Centraliser `mediane()` / `quantile()` dans `commun.js`. |
| **AUD-08** | Info | `web/*.html` (tests Chrome) | 0 erreur console, 0 exception JS, 0 erreur 404 sur les 6 pages ; 18 images PNG chargées sur `cartes.html`. | Bon fonctionnement sur serveur local HTTP (`python -m http.server`). | Maintenir un chargement propre via `fetch()` sur GeoJSON/CSV en serveur local / GitHub Pages. |

### 1.2 Incohérences (unités, formats, légendes, R vs site)

| ID | Gravité | Fichier : ligne | Constat | Cause | Correction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-09** | Majeure | `Script/00_config.R:90`, `Script/phase7_synthese.R:28`, `web/js/regles.js:6`, `web/js/themes.js:4,9` | La classe des valeurs manquantes porte 4 noms différents : `NA` (R config), `"Sans mesure"` (R carte + KPI `vues.js:18`), `"Non renseigné"` (`regles.js`, `themes.js`), `"À documenter (sans mesure)"` (`accueil.js:35`). | Libellés écrits indépendamment dans les scripts R et chaque module JS. | Harmoniser sur un libellé unique (`"Non disponible"` / `"Sans mesure"`) entre R, `metadata.json` et le site. |
| **AUD-10** | Majeure | `web/js/vues.js:18` vs `web/js/accueil.js:56` vs `Resultat/Phase7/synthese_recommandations.md:11` | Précision décimale incohérente : `15,135 cm` dans `decision.html` (3 décimales via `fmt()`), 1 décimale dans `accueil.js` (`11,1 cm`), 2 décimales dans la synthèse R (`11,09 cm`). | `fmt()` autorise 3 décimales par défaut alors que d'autres vues arrondissent manuellement. | Définir un format d'affichage homogène par unité (ex. 1 décimale pour cm et %, 2 décimales pour ha). |
| **AUD-11** | Majeure | `web/js/themes.js:14-27` | Palettes rouge/vert/orange (`#d7191c`, `#ff7f00`, `#4daf4a`) non accessibles aux daltoniens ; noir `#000` utilisé pour `"Non renseigné"` se confond avec la bordure `#222` (`carte.js:48`). | Choix de palettes ColorBrewer classiques sans test de daltonisme. | Remplacer par une rampe daltonien-compatible (ex. Viridis/Okabe-Ito ou bleu-ambre-magenta) et gris neutre `#94a3b8` pour les manquants. |
| **AUD-12** | Mineure | `web/index.html:17`, `web/js/accueil.js:28`, `web/apropos.html:20` | Alternance entre « communes » et « secteurs » pour désigner Thiès, Mbour, Tivaouane et Khombole. | Rédaction manuelle non uniformisée. | Utiliser « communes » partout (ou préciser « communes (secteurs d'étude) »). |
| **AUD-13** | Mineure | `web/js/carte.js:10` | La couche de points est nommée `"Zones cadastrales"` dans le contrôle Leaflet alors que les zones sont des points sans géométrie cadastrale (`apropos.html:90`). | Nom hérité trompeur par rapport à la réalité géométrique des données. | Renommer en `"Zones d'étude (points)"`. |

### 1.3 Véracité des données (priorité absolue)

| ID | Gravité | Fichier : ligne | Constat | Cause | Correction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-14** | Critique | `Resultat/Phase7/base_finale.csv`, `web/data/zones.js`, `web/decision.html` | Les données proviennent d'un **sujet de TP pédagogique** non validées sur le terrain (`apropos.html:78`). Cette nature n'est rappelée qu'en bas de page (`index.html:70`, footer), pas sur la carte de décision ni dans un fichier de métadonnées. | Absence de `data/metadata.json` et de bandeau d'avertissement sur `decision.html`. | Créer `data/metadata.json` avec le statut explicite de chaque couche (`réel` / `calculé` / `simulé` / `pédagogique`) et afficher un badge visible sur le site. |
| **AUD-15** | Majeure | `web/js/commun.js:56`, `web/js/apropos.js:10` | La mention `"campagne 2025"` est codée en dur en JS sans provenir des données R. | Chaîne statique écrite dans `gabarit()` et `apropos.js`. | Lire la date/campagne depuis `data/metadata.json` (ou marquer `"non disponible"` si absente). |
| **AUD-16** | Majeure | `web/js/regles.js:20-28` | Les « pistes d'action » affichées dans la fiche zone sont des règles textuelles codées en dur en JS. | Règles métier heuristiques ajoutées côté client. | Les signaler explicitement comme **suggestions automatiques (calculées à partir des seuils)** et les documenter dans Méthodologie. |
| **AUD-17** | Majeure | Architecture cible | Les indicateurs d'exposition demandés (surface inondable ha/%, population exposée, équipements à risque) et scénarios (10/50/100 ans) sont absents des données actuelles. | Données non fournies dans le jeu de TP actuel. | Marquer explicitement **« non disponible »** toute donnée absente (ex. population, scénarios 10/50/100 ans) sans jamais inventer de valeur. |

#### Vérification par recalcul R (5+ indicateurs clés)

Recalcul effectué directement sous R (`Resultat/Phase7/base_finale.csv`) comparé aux valeurs affichées par le site (`web/data/zones.js`, `index.html`, `decision.html`, `diagnostic.html`) :

| Indicateur | Valeur recalculée (R) | Valeur affichée (Site) | Statut véracité |
| :--- | :--- | :--- | :--- |
| Nombre total de zones | `240` | `240` (`index.html`, `decision.html`, `diagnostic.html`) | **CALCULÉ / CONFORME** (données TP) |
| Zones en priorité P1 | `110` | `110` (`index.html`, `decision.html`) | **CALCULÉ / CONFORME** (seuils TP 12/25 cm, n ≥ 2) |
| Zones en risque Fort (> 25 cm) | `65` | `65` (`index.html`, `diagnostic.html`) | **CALCULÉ / CONFORME** |
| Zones sans mesure de hauteur | `2` (`Z004`, `Z018`) | `2` (`index.html`, `decision.html`, `diagnostic.html`) | **CALCULÉ / CONFORME** |
| Hauteur d'eau médiane globale | `15,135 cm` | `15,135` (`decision.html`, `diagnostic.html`) | **CALCULÉ / CONFORME** |
| Médiane drainage Bon / Mauvais | `11,09 cm` / `24,29 cm` | `11,1` / `24,3` (`accueil.js`) | **CALCULÉ / ARRONDI DIFFÉRENT** |
| Surface totale des zones (non NA) | `9899,377 ha` | Non affichée en KPI | **CALCULÉ (R)** |

### 1.4 UI/UX, accessibilité (WCAG AA) et mobile

| ID | Gravité | Fichier : ligne | Constat | Cause | Correction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-18** | Majeure | `web/css/style.css:33,76,79,86,130` | Sur mobile (`375×812`), **25 à 37 éléments interactifs** ont une hauteur inférieure à 44 px (bouton `Menu` 34 px, boutons de vues 33 px, liens/boutons 36 px, `<select>` 34–37 px, logo 30×30 px). | `padding` insuffisant et absence de `min-height: 44px` sur les cibles tactiles. | Appliquer `min-height: 44px` et `min-width: 44px` (ou padding adapté) sur les boutons, liens de navigation, onglets et contrôles. |
| **AUD-19** | Majeure | `web/js/vues.js:25`, `web/js/graphiques.js:49` | Les en-têtes `<th>` de tri des tableaux sont cliquables uniquement à la souris (non atteignables au clavier, pas d'`aria-sort`). | Événement `onclick` posé directement sur `<th>` sans `<button>` ni `tabindex`. | Placer un `<button type="button">` dans chaque `<th>` triable et gérer `aria-sort="ascending|descending|none"`. |
| **AUD-20** | Majeure | `web/js/graphiques.js:18,23,32` | Les barres et points SVG cliquables (`.cliquable`) ne sont pas accessibles au clavier. | Absence de `tabindex="0"`, `role="button"` et écouteur `keydown` (Entrée/Espace). | Ajouter `tabindex="0"`, `role="button"` et le support clavier sur les éléments SVG interactifs. |
| **AUD-21** | Mineure | `web/decision.html:21`, `web/js/filtres.js:6` | La recherche ne filtre que par identifiant exact/partiel (`z.zone`, ex. `Z067`), pas par commune ni attribut. | `filtres.js:6` teste uniquement `z.zone.toLowerCase().includes(etat.texte)`. | Étendre la recherche à `zone` + `commune` (et quartier si disponible) avec autocomplétion/liste rapide. |
| **AUD-22** | Mineure | `web/css/style.css:6,50` | La couleur `--sable` (`#e9b44c`) sur fond blanc a un contraste de **1,89:1** (< 4,5:1 WCAG AA). | Usage d'une teinte claire comme couleur d'accent sans fond sombre systématique. | Réserver les teintes d'accent claires aux fonds sombres (`#102B46`) ou assombrir le texte/bordure sur fond clair. |

### 1.5 Modernité, performance et architecture

| ID | Gravité | Fichier : ligne | Constat | Cause | Correction |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-23** | Majeure | `web/css/style.css:17` | Police système par défaut, absence de mode clair/sombre, charte actuelle (`#0b3c5d` / `#0f7c82`) différente de la charte cible (`#102B46` / `#27C6B5`). | Feuille de style conçue sans thème sombre ni typographie unifiée (`Inter` / `IBM Plex Sans`). | Intégrer les variables `:root` pour la charte `#102B46` / `#27C6B5`, mode clair/sombre, chiffres tabulaires et police unique. |
| **AUD-24** | Majeure | `Script/phase9_analyse_spatiale_web.R:62-101` | Le site consomme des scripts JS (`window.ZONES`, `window.COUCHES`) au lieu de fichiers standard `GeoJSON` + `CSV` + `data/metadata.json`. | Contournement historique pour l'ouverture directe en `file://`. | Migrer vers un script R unique exportant `data/*.geojson`, `data/*.csv` et `data/metadata.json` (< 1–2 Mo/fichier), lus via `fetch()` avec serveur local / GitHub Pages. |
| **AUD-25** | Mineure | `web/js/carte.js:26-36` | Absence de contrôle d'opacité des couches, de coordonnées au survol, d'outil de mesure, de comparaison de scénarios et d'export PNG de la carte. | Fonctionnalités non implémentées dans la v1. | Ajouter ces outils dans le lot d'amélioration du site après validation du plan. |
