// Page « Méthode et données » : documentation scientifique, dictionnaire des variables et qualité.
const Z = window.ZONES || [], D = window.DIAG;
const racine = $("methode");

function section(titre, ...noeuds) {
  const s = el("section");
  s.className = "bloc";
  s.append(el("h2", titre), ...noeuds);
  racine.append(s);
  return s;
}
const p = t => el("p", t);
function liste(items) {
  const u = el("ul");
  items.forEach(i => u.append(el("li", i)));
  return u;
}

if (!Z.length || !D) {
  racine.append(p("Données absentes : exécuter Script/executer_tout.R."));
} else {
  const communes = [...new Set(Z.map(z => z.commune))].sort();
  const sansReleve = Z.filter(z => !z.releve).length;

  section("1. Origine des données et système de coordonnées",
    p(`${Z.length} zones réparties dans ${communes.length} communes (${communes.join(", ")}), campagne 2025. Les données proviennent des fichiers du sujet de TP : zones.csv (géométrie ponctuelle et variables topographiques), environnement.xlsx (relevés environnementaux par zone) et pluie_mensuelle.txt (pluie mensuelle par commune).`),
    p(`${Z.length - sansReleve} zones disposent d’un relevé environnemental ; ${sansReleve} n’en ont aucun (Z004 et Z018, classées « À documenter »). Coordonnées géographiques exportées en WGS 84 (EPSG:4326) ; calculs métriques et autocorrélation spatiale effectués sous R en UTM 28N (EPSG:32628).`));

  // Chaîne de traitement visuelle
  const etapes = [
    ["1. Données sources", "zones.csv, environnement.xlsx, pluie_mensuelle.txt, Shapefiles"],
    ["2. Importation", "Phase 1 : contrôle des colonnes et types"],
    ["3. Jointures", "Phase 2 : appariement par identifiant de zone"],
    ["4. Qualité & nettoyage", "Phase 3 : doublons et hors-plage -> NA journalisé"],
    ["5. Statistiques & ACP", "Phases 4–6 : tests non paramétriques, ACP normée"],
    ["6. Indicateurs P1/P2/P3", "Phase 7 : seuils 12/25 cm et récurrence >= 2"],
    ["7. Cartes & Moran", "Phases 8–9 : 90 planches PNG, Moran global/local"],
    ["8. Export web", "Phase 9 : web/data/*.js (GeoJSON simplifiés + tables)"],
    ["9. Plateforme SIG", "Site statique HTML5/CSS3/JS/Leaflet sans serveur"]
  ];
  const ol = el("ol");
  ol.className = "pipeline";
  etapes.forEach(([t, d]) => {
    const li = el("li");
    const b = el("b", t);
    li.append(b, document.createTextNode(d));
    ol.append(li);
  });
  section("2. Chaîne de traitement (R → Site web)", ol);

  // Dictionnaire des variables consultable
  const dico = [
    ["zone", "Identifiant unique de la zone", "Texte", "—", "Analyse & jointure"],
    ["commune", "Commune d'appartenance", "Catégorielle", "—", "Filtres & comparaisons"],
    ["latitude / longitude", "Coordonnées ponctuelles", "Numérique", "Degrés (WGS84)", "Cartographie Leaflet"],
    ["surface_ha", "Superficie déclarée de la zone", "Numérique", "ha", "Descriptif & ACP"],
    ["altitude_m", "Altitude du point", "Numérique", "m", "Descriptif, ACP, Moran"],
    ["pente_pct", "Pente locale", "Numérique", "%", "Descriptif & ACP"],
    ["distance_route_km", "Distance à la route", "Numérique", "km", "Accessibilité"],
    ["hauteur_eau_cm", "Hauteur d'eau maximale observée", "Numérique", "cm", "Risque, priorité, Moran"],
    ["nb_inondations", "Nombre d'événements en 2025", "Entier", "nb", "Priorité & récurrence"],
    ["drainage", "Qualité du drainage (Bon/Moyen/Mauvais)", "Ordinale", "—", "Filtres & diagnostic"],
    ["occupation", "Occupation du sol", "Catégorielle", "—", "Filtres & diagnostic"],
    ["sol", "Type de sol", "Catégorielle", "—", "Diagnostic"],
    ["ndvi", "Indice de végétation (0 à 1)", "Numérique", "indice", "ACP & corrélations"],
    ["impermeabilisation_pct", "Part de surface imperméabilisée", "Numérique", "%", "ACP & Moran"],
    ["pluie_mm", "Pluie annuelle locale", "Numérique", "mm", "ACP & corrélations"]
  ];
  const tableDico = el("table");
  const thRow = tableDico.createTHead().insertRow();
  ["Variable", "Description", "Type", "Unité", "Disponibles (n)", "Manquantes", "Utilisation"].forEach(h => thRow.append(el("th", h)));
  const tbDico = tableDico.createTBody();
  dico.forEach(([nom, desc, type, unite, usage]) => {
    const tr = tbDico.insertRow();
    let dispo = Z.length, manq = 0;
    if (nom !== "latitude / longitude") {
      dispo = Z.filter(z => z[nom] != null && z[nom] !== "").length;
      manq = Z.length - dispo;
    } else {
      dispo = Z.filter(z => z.latitude != null && z.longitude != null).length;
      manq = Z.length - dispo;
    }
    [nom, desc, type, unite, String(dispo), String(manq), usage].forEach((val, idx) => {
      const td = el("td", val);
      if (idx === 4 || idx === 5) td.className = "num";
      tr.append(td);
    });
  });
  section("3. Dictionnaire des variables", tableDico);

  // Qualité des données
  section("4. Qualité des données : zéro vs absent vs non mesuré",
    p("Le traitement R et l’interface web distinguent strictement : (a) une valeur mesurée égale à 0 (ex. 0 cm de hauteur d’eau ou 0 inondation), (b) une valeur invalide hors plage physique remise à NA et tracée dans le journal de nettoyage, et (c) une absence de relevé (Z004, Z018) classée « À documenter »."),
    p("Aucune valeur n’est simulée ni imputée par moyenne ou médiane. Toute statistique ou graphique est calculé sur les seuls cas observés, avec effectif n indiqué."));

  const j = D.journal || [];
  section("5. Journal de nettoyage", p(`${j.length} intervention(s) tracée(s) sous R :`),
    liste(j.map(x => x.variable === "ligne entière"
      ? `${x.cle} : ${x.motif.toLowerCase()}`
      : `${x.cle}, ${x.variable} : valeur ${x.avant} retirée (${x.motif.toLowerCase()})`)),
    p("Tableau complet consultable dans Diagnostic spatial."));

  const r = CONFIG.regles;
  section("6. Risque observé et priorité indicative",
    p(`Risque observé d’après la hauteur d’eau maximale : Faible jusqu’à ${r.seuilModere} cm, Modéré de ${r.seuilModere} à ${r.seuilFort} cm, Fort au-delà de ${r.seuilFort} cm (seuils pédagogiques du sujet). Récurrence : ${r.seuilInondations} événements ou plus.`),
    liste([
      "P1 : risque Fort, ou risque Modéré avec inondations répétées.",
      "P2 : risque Modéré, ou inondations répétées malgré une hauteur faible.",
      "P3 : risque Faible et peu d’événements.",
      "À documenter : aucune hauteur d’eau mesurée (jamais classée « faible » par défaut)."
    ]));

  section("7. Méthodes statistiques et limites",
    liste([
      "Tests bivariés : khi-deux / Fisher Monte-Carlo, corrélations de Spearman / Pearson, Kendall tau-b, Mann-Whitney / Welch.",
      "ACP normée sur 7 variables (~46,8 % d’inertie sur les deux premiers axes).",
      "Autocorrélation spatiale : I de Moran global et local (6 plus proches voisins en UTM 28N, 999 permutations, correction de Benjamini-Hochberg).",
      "Limites : données de TP non validées sur le terrain ; géométries ponctuelles sans polygones d’emprise ni MNT ; absence de correction multiple sur les tests exploratoires bivariés ; association statistique ≠ causalité."
    ]),
    p(`Dernier export des données R : ${D.date}${D.revision ? " (révision du " + D.revision + ")" : ""}.`));
}
