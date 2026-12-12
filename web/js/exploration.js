// Exploration territoriale : filtres synchronisés, carte Leaflet, comparaison communes, bivariée, profils et 90 planches R.
const Z_ALL = (window.ZONES || []).map(z => evaluer(z, CONFIG.regles));
const ATLAS_DOCS = window.ATLAS || [];

const VARS_EXPO = {
  hauteur_eau_cm: "Hauteur d'eau (cm)",
  nb_inondations: "Inondations (nb)",
  altitude_m: "Altitude (m)",
  pente_pct: "Pente (%)",
  impermeabilisation_pct: "Imperméabilisation (%)",
  ndvi: "NDVI",
  pluie_mm: "Pluie annuelle (mm)",
  distance_route_km: "Distance route (km)",
  surface_ha: "Surface (ha)"
};

const COUL_OCC = { Agricole: "#E6AB02", "Forêt": "#1B7837", Habitat: "#7A0177", "Sol nu": "#A6761D" };
const profilsIds = [];

// Carte Leaflet synchronisée
const carteExpo = L.map("carte-expo", { preferCanvas: true });
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; contributeurs OpenStreetMap" }).addTo(carteExpo);
if (window.COUCHES?.thies?.geojson) {
  L.geoJSON(window.COUCHES.thies.geojson, { style: { color: "#102B46", weight: 1.8, fill: false } }).addTo(carteExpo);
}
L.control.scale({ imperial: false }).addTo(carteExpo);
const coucheExpoPts = L.layerGroup().addTo(carteExpo);

function ajouterProfil(id) {
  if (!id || profilsIds.includes(id)) return;
  if (profilsIds.length >= 4) profilsIds.shift();
  profilsIds.push(id);
  rendreProfils();
}

function rendreProfils() {
  const boite = $("expo-profils");
  if (!profilsIds.length) {
    const p = el("p", "Aucune zone sélectionnée pour la comparaison. Utilisez le menu ci-dessus ou cliquez sur un point de la carte.");
    p.className = "etat-vide";
    boite.replaceChildren(p);
    return;
  }
  const sel = profilsIds.map(id => Z_ALL.find(z => z.zone === id)).filter(Boolean);
  const champs = [
    ["Commune", z => z.commune],
    ["Priorité", z => z.priorite],
    ["Risque observé", z => z.risque === "Non renseigné" ? "Non disponible" : z.risque],
    ["Hauteur d'eau (cm)", z => fmtDispo(z.hauteur_eau_cm, 2)],
    ["Inondations", z => fmtDispo(z.nb_inondations, 0)],
    ["Drainage", z => fmtDispo(z.drainage)],
    ["Occupation", z => fmtDispo(z.occupation)],
    ["Altitude (m)", z => fmtDispo(z.altitude_m, 1)],
    ["Pente (%)", z => fmtDispo(z.pente_pct, 1)],
    ["Imperméabilisation (%)", z => fmtDispo(z.impermeabilisation_pct, 1)],
    ["NDVI", z => fmtDispo(z.ndvi, 3)],
    ["Qualité données", z => z.qualite]
  ];
  const t = el("table");
  const thead = t.createTHead().insertRow();
  thead.append(el("th", "Variable"));
  sel.forEach(z => thead.append(el("th", `${z.zone} (${z.commune})`)));
  const tbody = t.createTBody();
  champs.forEach(([label, fn]) => {
    const tr = tbody.insertRow();
    tr.append(el("td", label));
    sel.forEach(z => tr.append(el("td", String(fn(z)))));
  });
  boite.replaceChildren(t);
}

function zonesFiltrees() {
  const c = $("f-commune").value;
  const r = $("f-risque").value;
  const p = $("f-priorite").value;
  const d = $("f-drainage").value;
  return Z_ALL.filter(z =>
    (c === "Toutes" || z.commune === c) &&
    (r === "Tous" || (r === "Non disponible" ? z.risque === "Non renseigné" : z.risque === r)) &&
    (p === "Toutes" || z.priorite === p) &&
    (d === "Tous" || z.drainage === d)
  );
}

function actualiserExpo() {
  const d = zonesFiltrees();
  $("expo-compte").textContent = `${d.length} zone(s)`;

  const params = {};
  if ($("f-commune").value !== "Toutes") params.commune = $("f-commune").value;
  if ($("f-priorite").value !== "Toutes") params.priorite = $("f-priorite").value;
  if ($("f-drainage").value !== "Tous") params.drainage = $("f-drainage").value;
  if ($("f-risque").value !== "Tous" && $("f-risque").value !== "Non disponible") params.risque = $("f-risque").value;
  $("expo-lien-decision").href = lienPage("decision.html", params);

  // KPIs
  const h = valeursNumeriques(d, "hauteur_eau_cm");
  const manq = d.reduce((s, z) => s + (z.nb_manquants || 0), 0);
  const kpis = [
    ["Zones sélectionnées", fmt(d.length, 0)],
    ["Risque fort", fmt(d.filter(z => z.risque === "Fort").length, 0)],
    ["Priorité P1", fmt(d.filter(z => z.priorite === "P1").length, 0)],
    ["Hauteur médiane (cm)", fmtDispo(quantile(h, 0.5), 1)],
    ["Mesures hauteur dispo.", `${h.length} / ${d.length}`],
    ["Valeurs manquantes (total)", fmt(manq, 0)]
  ];
  $("expo-kpi").className = "chiffres";
  $("expo-kpi").replaceChildren(...kpis.map(([t, v]) => {
    const k = el("div"); k.className = "kpi"; k.append(el("b", v), el("span", t)); return k;
  }));

  // Carte
  coucheExpoPts.clearLayers();
  const pts = [];
  for (const z of d) {
    if (z.latitude != null && z.longitude != null) {
      pts.push([z.latitude, z.longitude]);
      const m = L.circleMarker([z.latitude, z.longitude], {
        radius: 6,
        color: "#FFFFFF",
        weight: 1.3,
        fillColor: CONFIG.risques[z.risque] || "#9AA3AD",
        fillOpacity: 0.9
      });
      m.bindTooltip(el("span", `${z.zone} (${z.commune}) · ${z.risque} · ${fmtDispo(z.hauteur_eau_cm, 1)} cm`));
      m.on("click", () => ajouterProfil(z.zone));
      coucheExpoPts.addLayer(m);
    }
  }
  if (pts.length) carteExpo.fitBounds(pts, { padding: [20, 20], maxZoom: 13 });

  // Graphique comparaison des communes
  const cr = { Faible: CONFIG.risques.Faible, "Modéré": CONFIG.risques["Modéré"], Fort: CONFIG.risques.Fort, "Non renseigné": CONFIG.risques["Non renseigné"] };
  const comms = [...new Set(d.map(z => z.commune))].sort();
  if (comms.length) {
    barres("expo-comp-graph", comms.flatMap(c => Object.keys(cr).map(r => {
      const g = d.filter(z => z.commune === c && z.risque === r);
      return { nom: r === "Modéré" ? c : "", v: g.length, couleur: cr[r] };
    })), "Communes", "Zones");
    legendeSous("expo-comp-graph", { Faible: cr.Faible, "Modéré": cr["Modéré"], Fort: cr.Fort, "Non disponible": cr["Non renseigné"] });
  } else {
    $("expo-comp-graph").replaceChildren(el("p", "Aucune zone pour ces filtres."));
  }

  // Tableau comparatif
  const lignesComp = comms.map(c => {
    const g = d.filter(z => z.commune === c);
    const hv = valeursNumeriques(g, "hauteur_eau_cm");
    const iv = valeursNumeriques(g, "impermeabilisation_pct");
    return {
      commune: c,
      n: g.length,
      p1: g.filter(z => z.priorite === "P1").length,
      fort: g.filter(z => z.risque === "Fort").length,
      medH: fmtDispo(quantile(hv, 0.5), 1),
      medImp: fmtDispo(quantile(iv, 0.5), 1)
    };
  });
  tableTriable("expo-comp-table", lignesComp, {
    commune: "Commune",
    n: "Zones (n)",
    p1: "Priorité P1",
    fort: "Risque fort",
    medH: "Hauteur médiane (cm)",
    medImp: "Imperméab. médiane (%)"
  });

  // Exploration bivariée
  const x = $("expo-x").value;
  const y = $("expo-y").value;
  const ptsXY = d.filter(z => typeof z[x] === "number" && typeof z[y] === "number");
  nuage("expo-nuage", ptsXY.map(z => ({
    x: z[x],
    y: z[y],
    couleur: COUL_OCC[z.occupation] || "#5B6B7C",
    nom: `${z.zone} (${z.commune}) : ${fmt(z[x], 2)} / ${fmt(z[y], 2)}`,
    clic: () => ajouterProfil(z.zone)
  })), VARS_EXPO[x], VARS_EXPO[y]);
  if (ptsXY.length) {
    legendeSous("expo-nuage", COUL_OCC);
    const mx = moyenne(ptsXY.map(p => p[x]));
    const my = moyenne(ptsXY.map(p => p[y]));
    const som = f => ptsXY.reduce((a, p) => a + f(p), 0);
    const denom = Math.sqrt(som(p => (p[x] - mx) ** 2) * som(p => (p[y] - my) ** 2));
    const r = denom > 0 ? som(p => (p[x] - mx) * (p[y] - my)) / denom : NaN;
    $("expo-nuage").append(el("p", `Corrélation de Pearson (descriptive) : r = ${Number.isFinite(r) ? r.toFixed(2) : "Non disponible"} ; n = ${ptsXY.length} cas complets.`));
  }
}

function initDocs() {
  const modale = $("modale-carte");
  if (typeof activerLightDismiss === "function") activerLightDismiss(modale);
  const ouvrirModale = (a, src) => {
    if (!modale || typeof modale.showModal !== "function") return false;
    $("modale-carte-titre").textContent = `${a.theme} · ${a.emprise}`;
    $("modale-carte-img").src = src;
    $("modale-carte-img").alt = `${a.theme} · ${a.emprise}`;
    $("modale-carte-meta").textContent = `Planche produite sous R (Phases 8–9) · Emprise : ${a.emprise} · Fichier : ${a.fichier}`;
    $("modale-carte-dl").href = src;
    $("modale-carte-dl").download = a.fichier.split("/").pop();
    modale.showModal();
    return true;
  };

  for (const [id, champ] of [["doc-theme", "theme"], ["doc-emprise", "emprise"]]) {
    for (const v of ["Tous", ...new Set(ATLAS_DOCS.map(a => a[champ]))]) {
      const o = el("option", v);
      $(id).append(o);
    }
  }
  $("doc-emprise").value = ATLAS_DOCS.length ? "Ensemble" : "Tous";
  const afficherDocs = () => {
    const t = $("doc-theme").value;
    const e = $("doc-emprise").value;
    const choix = ATLAS_DOCS.filter(a => (t === "Tous" || a.theme === t) && (e === "Tous" || a.emprise === e));
    $("doc-compte").textContent = ATLAS_DOCS.length ? `${choix.length} planche(s) sur ${ATLAS_DOCS.length}` : "Aucune planche : exécuter Script/executer_tout.R";
    $("doc-galerie").replaceChildren(...choix.map(a => {
      const f = el("figure");
      const l = el("a");
      const i = el("img");
      const c = el("figcaption", `${a.theme} · ${a.emprise}`);
      l.href = "../" + a.fichier;
      l.target = "_blank";
      l.rel = "noopener";
      l.onclick = ev => { if (ouvrirModale(a, l.href)) ev.preventDefault(); };
      i.src = l.href;
      i.loading = "lazy";
      i.alt = c.textContent;
      i.onerror = () => {
        const m = el("p", "Image introuvable : " + a.fichier);
        m.className = "etat-vide";
        l.replaceChildren(m);
      };
      l.append(i);
      const dl = el("a", "Télécharger PNG");
      dl.href = l.href;
      dl.download = a.fichier.split("/").pop();
      dl.className = "aide";
      f.append(l, c, dl);
      return f;
    }));
  };
  $("doc-theme").onchange = $("doc-emprise").onchange = afficherDocs;
  afficherDocs();
}

// Initialisation
if (!Z_ALL.length) {
  $("expo-compte").textContent = "Données absentes";
} else {
  const opt = (id, vals) => vals.forEach(v => { const o = el("option", v); o.value = v; $(id).append(o); });
  opt("f-commune", ["Toutes", ...[...new Set(Z_ALL.map(z => z.commune))].sort()]);
  opt("f-risque", ["Tous", "Faible", "Modéré", "Fort", "Non disponible"]);
  opt("f-priorite", ["Toutes", "P1", "P2", "P3", "À documenter"]);
  opt("f-drainage", ["Tous", "Bon", "Moyen", "Mauvais"]);

  for (const [k, t] of Object.entries(VARS_EXPO)) {
    const ox = el("option", t); ox.value = k; $("expo-x").append(ox);
    const oy = el("option", t); oy.value = k; $("expo-y").append(oy);
  }
  $("expo-x").value = "impermeabilisation_pct";
  $("expo-y").value = "hauteur_eau_cm";

  const pAjout = $("profil-ajout");
  pAjout.append(el("option", "— Choisir une zone —"));
  Z_ALL.toSorted((a, b) => a.zone.localeCompare(b.zone)).forEach(z => {
    const o = el("option", `${z.zone} (${z.commune})`);
    o.value = z.zone;
    pAjout.append(o);
  });
  pAjout.onchange = () => { if (pAjout.value && pAjout.value !== "— Choisir une zone —") { ajouterProfil(pAjout.value); pAjout.selectedIndex = 0; } };
  $("profil-vider").onclick = () => { profilsIds.length = 0; rendreProfils(); };

  const P = lireParams();
  if (P.get("commune") && [...$("f-commune").options].some(o => o.value === P.get("commune"))) $("f-commune").value = P.get("commune");

  ["f-commune", "f-risque", "f-priorite", "f-drainage", "expo-x", "expo-y"].forEach(id => $(id).onchange = actualiserExpo);
  $("f-reset").onclick = () => {
    $("f-commune").value = "Toutes";
    $("f-risque").value = "Tous";
    $("f-priorite").value = "Toutes";
    $("f-drainage").value = "Tous";
    actualiserExpo();
  };

  rendreProfils();
  actualiserExpo();
}
initDocs();
