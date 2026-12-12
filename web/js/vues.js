// Rendu des indicateurs, du tableau, de la fiche détaillée et des exports (CSV / GeoJSON).
const COLONNES = {
  zone: "Zone",
  commune: "Commune",
  priorite: "Priorité",
  risque: "Risque",
  hauteur_eau_cm: "Hauteur (cm)",
  nb_inondations: "Inondations",
  drainage: "Drainage",
  qualite: "Données"
};
const NUM_COLS = new Set(["hauteur_eau_cm", "nb_inondations"]);
const tri = { champ: "priorite", sens: 1 };
const rang = { "P1": 1, "À documenter": 2, "P2": 3, "P3": 4 };

function trier(zones) {
  return zones.toSorted((a, b) => {
    const k = tri.champ;
    const x = k === "priorite" ? rang[a[k]] : a[k];
    const y = k === "priorite" ? rang[b[k]] : b[k];
    if (x == null) return 1;
    if (y == null) return -1;
    return (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "fr")) * tri.sens
      || (b.hauteur_eau_cm ?? -1) - (a.hauteur_eau_cm ?? -1);
  });
}

function indicateurs(zones) {
  const h = valeursNumeriques(zones, "hauteur_eau_cm");
  const med = quantile(h, 0.5);
  const nbP1 = zones.filter(z => z.priorite === "P1").length;
  const nbFort = zones.filter(z => z.risque === "Fort").length;
  const nbSans = zones.filter(z => z.hauteur_eau_cm == null).length;
  const pctFort = zones.length ? Math.round(100 * nbFort / zones.length) : 0;

  const items = [
    ["Zones affichées", fmt(zones.length, 0)],
    ["Priorité P1", fmt(nbP1, 0)],
    ["Risque fort (%)", zones.length ? `${nbFort} (${pctFort} %)` : "0"],
    ["Hauteur médiane (cm)", fmtDispo(med, 1)],
    ["Sans mesure", fmt(nbSans, 0)]
  ];
  document.getElementById("indicateurs").replaceChildren(...items.map(([t, v]) => {
    const d = el("div");
    d.className = "kpi";
    d.append(el("b", v), el("span", t));
    return d;
  }));
}

function pastilleValeur(champ, val) {
  const sp = el("span");
  sp.className = "pastille-etat";
  const dot = el("i");
  const mapCouleur = champ === "priorite" ? CONFIG.priorites : CONFIG.risques;
  dot.style.background = mapCouleur[val] || cssVar("--sans-mesure", "#9AA3AD");
  sp.append(dot, document.createTextNode(val || "Non disponible"));
  return sp;
}

function tableau(zones, surClic, surTri) {
  const t = el("table");
  const tete = t.createTHead().insertRow();
  const corps = t.createTBody();

  for (const [k, titre] of Object.entries(COLONNES)) {
    const th = el("th");
    if (NUM_COLS.has(k)) th.className = "num";
    const actif = tri.champ === k;
    th.setAttribute("aria-sort", actif ? (tri.sens > 0 ? "ascending" : "descending") : "none");
    const btn = el("button", titre + (actif ? (tri.sens > 0 ? " ▲" : " ▼") : ""));
    btn.type = "button";
    btn.className = "tri-btn";
    btn.onclick = () => {
      tri.sens = tri.champ === k ? -tri.sens : 1;
      tri.champ = k;
      surTri();
    };
    th.append(btn);
    tete.append(th);
  }

  for (const z of trier(zones)) {
    const tr = corps.insertRow();
    tr.dataset.zone = z.zone;
    tr.tabIndex = 0;
    tr.onclick = () => surClic(z.zone);
    tr.onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        surClic(z.zone);
      }
    };
    for (const k of Object.keys(COLONNES)) {
      const td = el("td");
      if (NUM_COLS.has(k)) td.className = "num";
      if (k === "priorite" || k === "risque") {
        td.append(pastilleValeur(k, z[k] === "Non renseigné" ? "Non disponible" : z[k]));
      } else {
        td.textContent = fmtDispo(z[k], k === "hauteur_eau_cm" ? 1 : 0);
      }
      tr.append(td);
    }
  }

  if (!zones.length) {
    const v = el("p", "Aucune zone ne correspond aux filtres. Modifiez ou réinitialisez la sélection.");
    v.className = "etat-vide";
    document.getElementById("tableau").replaceChildren(v);
    return;
  }
  document.getElementById("tableau").replaceChildren(t);
}

function fiche(z) {
  const f = document.getElementById("fiche");
  const dl = el("dl");
  const lignes = [
    ["Commune", z.commune],
    ["Coordonnées (WGS84)", (z.latitude != null && z.longitude != null) ? `${z.latitude.toFixed(5)}, ${z.longitude.toFixed(5)}` : "Non disponible"],
    ["Priorité (règle projet)", z.priorite],
    ["Risque observé", z.risque === "Non renseigné" ? "Non disponible" : z.risque],
    ["Hauteur d'eau (cm)", fmtDispo(z.hauteur_eau_cm, 2)],
    ["Inondations (2025)", fmtDispo(z.nb_inondations, 0)],
    ["Drainage", fmtDispo(z.drainage)],
    ["Occupation du sol", fmtDispo(z.occupation)],
    ["Type de sol", fmtDispo(z.sol)],
    ["Altitude (m)", fmtDispo(z.altitude_m, 1)],
    ["Pente (%)", fmtDispo(z.pente_pct, 1)],
    ["Imperméabilisation (%)", fmtDispo(z.impermeabilisation_pct, 1)],
    ["NDVI", fmtDispo(z.ndvi, 3)],
    ["Pluie annuelle (mm)", fmtDispo(z.pluie_mm, 1)],
    ["Surface (ha)", fmtDispo(z.surface_ha, 2)],
    ["Valeurs manquantes", fmtDispo(z.nb_manquants, 0)],
    ["Qualité des données", z.qualite],
    ["Source", "Sujet de TP L3 Géomatique (non validé terrain)"]
  ];
  const p = plusProche(z);
  if (p) lignes.push(["Équipement le plus proche", `${p.nom} (${Math.round(p.d)} m)`]);
  for (const [k, v] of lignes) dl.append(el("dt", k), el("dd", String(v)));

  const motif = el("p", "Explication de la classification : " + z.motif);
  motif.className = "motif";

  const titreReco = el("h2", "Recommandations conditionnelles");
  const noteReco = el("p", "Pistes indicatives issues des seuils du projet (à valider sur le terrain, distinctes des mesures observées).");
  noteReco.className = "aide";
  const ul = el("ul");
  actions(z).forEach(a => ul.append(el("li", a)));

  const btnImprimer = el("button", "Imprimer cette fiche");
  btnImprimer.type = "button";
  btnImprimer.onclick = () => window.print();

  const l = el("a", `Analyser ${z.commune} dans le diagnostic →`);
  l.className = "lien-fiche";
  l.href = lienPage("diagnostic.html", { secteur: z.commune });

  f.replaceChildren(
    el("h2", "Zone " + z.zone),
    motif,
    el("h2", "Observations & caractéristiques"),
    dl,
    titreReco,
    noteReco,
    ul,
    btnImprimer,
    l
  );
}

function exporterCSV(zones) {
  const champs = [...Object.keys(COLONNES), "occupation", "sol", "altitude_m", "pente_pct", "impermeabilisation_pct", "ndvi", "pluie_mm", "latitude", "longitude"];
  const cellule = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const texte = [
    champs.join(";"),
    ...trier(zones).map(z => champs.map(c => cellule(typeof z[c] === "number" ? String(z[c]).replace(".", ",") : z[c])).join(";"))
  ].join("\r\n");
  const a = el("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + texte], { type: "text/csv;charset=utf-8" }));
  a.download = "zones_selection.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

// Export GeoJSON ponctuel (WGS84) de la sélection filtrée (aucune géométrie surfacique inventée)
function exporterGeoJSON(zones) {
  const fc = {
    type: "FeatureCollection",
    name: "zones_inondation_selection",
    crs_note: "WGS84 (EPSG:4326) - géométrie ponctuelle uniquement",
    features: trier(zones)
      .filter(z => typeof z.longitude === "number" && typeof z.latitude === "number")
      .map(z => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [z.longitude, z.latitude] },
        properties: {
          zone: z.zone,
          commune: z.commune,
          priorite: z.priorite,
          risque: z.risque,
          hauteur_eau_cm: z.hauteur_eau_cm,
          nb_inondations: z.nb_inondations,
          drainage: z.drainage,
          occupation: z.occupation,
          qualite: z.qualite
        }
      }))
  };
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json;charset=utf-8" }));
  a.download = "zones_selection.geojson";
  a.click();
  URL.revokeObjectURL(a.href);
}
