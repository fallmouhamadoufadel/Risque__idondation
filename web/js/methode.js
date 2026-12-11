// Page « Méthode et données » : contenu en grande partie calculé à partir des données chargées.
const Z = window.ZONES || [], D = window.DIAG;
const racine = $("methode");
function section(titre, ...noeuds) { const s = el("section"); s.className = "bloc"; s.append(el("h2", titre), ...noeuds); racine.append(s); return s; }
const p = t => el("p", t);
function liste(items) { const u = el("ul"); items.forEach(i => u.append(el("li", i))); return u; }

if (!Z.length || !D) { racine.append(p("Données absentes : exécuter Script/executer_tout.R.")); }
else {
  const communes = [...new Set(Z.map(z => z.commune))].sort();
  const sansReleve = Z.filter(z => !z.releve).length;
  section("1. Origine des données",
    p(`${Z.length} zones réparties en ${communes.length} secteurs (${communes.join(", ")}), campagne 2025. Les données proviennent des fichiers fournis avec le sujet du TP : zones.csv (géométrie ponctuelle et caractéristiques physiques), environnement.xlsx (relevés par zone : occupation, sol, drainage, NDVI, imperméabilisation, pluie, hauteur d’eau, inondations) et pluie_mensuelle.txt (pluie mensuelle par secteur).`),
    p(`${Z.length - sansReleve} zones disposent d’un relevé environnemental ; ${sansReleve} n’en ont aucun (elles sont classées « À documenter »). Fonds de carte : OpenStreetMap, limites administratives du Sénégal et de Thiès (Shapefiles du dossier Data).`));

  const manq = ["surface_ha", "altitude_m", "pente_pct", "distance_route_km", "ndvi", "impermeabilisation_pct", "pluie_mm", "occupation", "sol", "drainage", "perception", "hauteur_eau_cm", "nb_inondations"]
    .map(v => [v, Z.filter(z => z.releve || ["surface_ha","altitude_m","pente_pct","distance_route_km"].includes(v)).filter(z => z[v] == null).length]).filter(([, n]) => n > 0);
  section("2. Aucune donnée simulée ni estimée",
    p("Le traitement ne génère aucune valeur : pas de tirage aléatoire de données, pas d’imputation par la moyenne, la médiane ou une moyenne mobile, pas de catégorie fictive. Une valeur invalide (hors plage physique) devient « manquante » et est tracée dans le journal ; une valeur manquante reste vide et s’affiche « — »."),
    p("Chaque statistique et chaque test utilise les zones où les variables concernées sont renseignées ; l’effectif n est toujours indiqué. L’ACP porte sur les zones complètes pour ses 7 variables."),
    el("h3", "Valeurs manquantes restantes (zones avec relevé)"),
    manq.length ? liste(manq.map(([v, n]) => `${v} : ${n} zone(s)`)) : p("Aucune."));

  const j = D.journal || [];
  section("3. Journal de nettoyage", p(`${j.length} intervention(s) réelle(s) :`),
    liste(j.map(x => x.variable === "ligne entière" ? `${x.cle} : ${x.motif.toLowerCase()}` : `${x.cle}, ${x.variable} : valeur ${x.avant} retirée (${x.motif.toLowerCase()})`)),
    p("Détail complet dans la page Diagnostic spatial."));

  const r = CONFIG.regles;
  section("4. Risque et priorité",
    p(`Risque observé d’après la hauteur d’eau maximale : Faible jusqu’à ${r.seuilModere} cm, Modéré de ${r.seuilModere} à ${r.seuilFort} cm, Fort au-delà de ${r.seuilFort} cm (seuils du sujet, pédagogiques). Inondations répétées : ${r.seuilInondations} événements ou plus (règle proposée).`),
    liste(["P1 : risque Fort, ou risque Modéré avec inondations répétées.", "P2 : risque Modéré, ou inondations répétées malgré une hauteur faible.", "P3 : risque Faible et peu d’événements.", "À documenter : aucune hauteur d’eau mesurée (jamais classée « faible » par défaut)."]),
    p("Ces règles sont un choix de l’auteur, à valider avec les gestionnaires. Elles sont modifiables dans la page Décision."));

  section("5. Méthodes statistiques",
    liste(["Association entre variables qualitatives : khi-deux, V de Cramer (Fisher Monte-Carlo si effectifs théoriques < 5).", "Variables numériques : corrélation de Spearman (Pearson donné à titre de comparaison) ; ordinales : Kendall tau-b.", "Comparaison de deux groupes : Student/Welch ou Mann-Whitney selon normalité et variances.", "ACP normée sur 7 variables, axes lus avec le critère de Kaiser et l’éboulis.", "Autocorrélation spatiale : I de Moran global et local, 6 plus proches voisins, 999 permutations (test d’inférence, les observations ne sont pas modifiées), correction de Benjamini-Hochberg."]));

  section("6. Limites",
    liste(["Données du sujet de TP, non validées sur le terrain.", "Zones figurées par un point, sans polygone ni topologie ; proximité visuelle différente d’une dépendance spatiale testée.", "Plusieurs tests réalisés sans correction pour comparaisons multiples ; une association n’est pas une causalité.", "Les seuils de 12 et 25 cm sont pédagogiques ; la règle P1/P2/P3 n’est pas une norme.", "Les « pistes d’action » sont des suggestions à valider, pas des prescriptions.", "Données à collecter pour un usage opérationnel : MNT, réseau de drainage, hauteurs d’eau datées, pluie horaire, limites cadastrales, historique des inondations."]));

  section("7. Reproduire les résultats",
    liste(["Placer zones.csv, environnement.xlsx et pluie_mensuelle.txt dans Data/ (Shapefiles facultatifs dans Data/shp/).", "Ouvrir le dossier du projet comme dossier de travail dans R.", "Lancer source(\"Script/executer_tout.R\") : les 9 phases s’exécutent et alimentent ce site (dossier web/data)."]),
    p(`Dernier export des données : ${D.date}${D.revision ? " (révision du " + D.revision + ")" : ""}.`));

  const g = el("dl");
  for (const [t, d] of [["Hauteur d’eau", "Hauteur maximale de l’eau observée sur la zone (cm)."], ["NDVI", "Indice de végétation, de 0 (sol nu) à 1 (végétation dense)."], ["Imperméabilisation", "Part de la surface recouverte (bâti, routes), en %."], ["ACP", "Analyse en composantes principales : résume plusieurs variables en quelques axes."], ["I de Moran", "Mesure de la ressemblance entre zones voisines (proche de 0 : pas de structure)."], ["LISA", "Indicateur local d’association spatiale (Moran local)."]])
    g.append(el("dt", t), el("dd", d));
  section("8. Glossaire", g);
}
