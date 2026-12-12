// Carte Leaflet : zones (points), fond adapté clair/sombre, légende dynamique, coordonnées au survol, sélection.
const carte = L.map("carte", { preferCanvas: true });

const fondsDisponibles = {
  osm: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; contributeurs OpenStreetMap"
  }),
  topo: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    maxZoom: 17,
    attribution: "&copy; OpenStreetMap &copy; OpenTopoMap"
  })
};

let fondActif = fondsDisponibles.osm;
fondActif.addTo(carte);

let erreursTuiles = 0;
const gererErreurTuile = () => {
  if (++erreursTuiles === 3 && !document.querySelector(".avertissement-fond")) {
    const m = el("div", "Fond cartographique indisponible (connexion ?). Les zones restent affichées.");
    m.className = "avertissement-fond";
    $("carte").append(m);
  }
};
Object.values(fondsDisponibles).forEach(f => f.on("tileerror", gererErreurTuile));

// Redessine les marqueurs et la légende lors du changement de thème clair/sombre
window.addEventListener("themechange", () => {
  if (typeof visibles !== "undefined" && typeof selectionner === "function") dessiner(visibles, selectionner);
});

const groupeZones = L.layerGroup().addTo(carte);
const marqueurs = new Map();
let zoneSelectionneeId = null;
let anneauSelection = null;

const superpositions = { "Zones d'étude (points)": groupeZones };
const couchesGeoJSON = [];
for (const [nom, c] of Object.entries(window.COUCHES || {})) {
  const style = CONFIG.styleCouches[nom] || {};
  const fondAdmin = nom === "senegal" || nom === "thies";
  const couche = L.geoJSON(c.geojson, {
    style,
    interactive: nom === "equipements" || fondAdmin,
    pointToLayer: (f, ll) => L.circleMarker(ll, { ...style, radius: 4 }),
    onEachFeature: (f, l) => {
      if (nom === "equipements") l.bindTooltip(el("span", f.properties.nom || "Équipement"));
      if (fondAdmin && f.properties.nom) l.bindTooltip(el("span", f.properties.nom), { sticky: true });
    }
  });
  superpositions[c.titre] = couche;
  couchesGeoJSON.push(couche);
  if (nom !== "batiments") couche.addTo(carte);
  if (fondAdmin) couche.bringToBack();
}

L.control.layers({
  "OpenStreetMap": fondsDisponibles.osm,
  "OpenTopoMap (relief)": fondsDisponibles.topo
}, superpositions).addTo(carte);

L.control.scale({ imperial: false }).addTo(carte);

// Titre et opacité des couches
const titreCarte = L.control({ position: "topleft" });
titreCarte.onAdd = () => {
  const d = el("div");
  d.className = "legende";
  d.id = "titre-carte";
  return d;
};
titreCarte.addTo(carte);

// Nord
const nord = L.control({ position: "topright" });
nord.onAdd = () => {
  const d = el("div");
  d.className = "legende nord";
  d.setAttribute("aria-label", "Orientation Nord");
  d.append(el("b", "N"), el("div", "▲"));
  return d;
};
nord.addTo(carte);

// Légende repliable
const legende = L.control({ position: "bottomright" });
legende.onAdd = () => {
  const details = el("details");
  details.open = true;
  details.className = "legende legende-repliable";
  const sum = el("summary", "Légende");
  const contenu = el("div");
  contenu.id = "legende";
  details.append(sum, contenu);
  L.DomEvent.disableClickPropagation(details);
  return details;
};
legende.addTo(carte);

// Coordonnées au survol (WGS84)
const coordsCtrl = L.control({ position: "bottomleft" });
coordsCtrl.onAdd = () => {
  const d = el("div", "Survolez la carte (WGS84)");
  d.className = "legende tabular-nums";
  d.id = "coords-survol";
  return d;
};
coordsCtrl.addTo(carte);

carte.on("mousemove", e => {
  const elCoords = document.getElementById("coords-survol");
  if (elCoords) elCoords.textContent = `${e.latlng.lat.toFixed(5)}° N, ${e.latlng.lng.toFixed(5)}° E`;
});

function marquerSelectionCarte(id) {
  zoneSelectionneeId = id;
  if (anneauSelection) { carte.removeLayer(anneauSelection); anneauSelection = null; }
  const m = marqueurs.get(id);
  if (m) {
    anneauSelection = L.circleMarker(m.getLatLng(), {
      radius: 11,
      color: cssVar("--turquoise", "#27C6B5"),
      weight: 3,
      fill: false,
      interactive: false
    }).addTo(carte);
  }
}

function dessiner(zones, surClic) {
  groupeZones.clearLayers();
  marqueurs.clear();
  if (anneauSelection) { carte.removeLayer(anneauSelection); anneauSelection = null; }

  const theme = THEMES[document.getElementById("theme").value || "priorite"];
  const classes = theme.classes(toutes);
  document.getElementById("titre-carte").textContent = `${theme.titre} · Localisations ponctuelles`;
  document.getElementById("legende").replaceChildren(...classes.map(k => {
    const l = el("div");
    const s = el("span");
    s.className = k.sansMesure ? "pastille sans-mesure" : "pastille";
    s.style.background = k.couleur;
    l.append(s, `${k.nom} (${zones.filter(k.test).length})`);
    return l;
  }));

  for (const z of zones) {
    const cls = classes.find(k => k.test(z)) || { couleur: cssVar("--sans-mesure", "#9AA3AD") };
    const m = L.circleMarker([z.latitude, z.longitude], {
      radius: 6,
      color: "#FFFFFF",
      weight: 1.4,
      fillColor: cls.couleur,
      fillOpacity: 0.92
    });
    const valAffichee = fmtDispo(z[theme.champ], 2);
    m.bindTooltip(el("span", `${z.zone} (${z.commune}) · ${theme.titre} : ${valAffichee}`));
    m.on("mouseover", () => m.setStyle({ radius: 8, weight: 2.2 }));
    m.on("mouseout", () => m.setStyle({ radius: 6, weight: 1.4 }));
    m.on("click", () => surClic(z.zone));
    groupeZones.addLayer(m);
    marqueurs.set(z.zone, m);
  }
  if (zoneSelectionneeId && marqueurs.has(zoneSelectionneeId)) marquerSelectionCarte(zoneSelectionneeId);
}

function cadrer(zones) {
  if (zones.length) carte.fitBounds(zones.map(z => [z.latitude, z.longitude]), { padding: [25, 25], maxZoom: 14 });
}

// Équipement (point ou centre de l'emprise) le plus proche, à vol d'oiseau (avec cache).
let cacheEquipements = null;
function plusProche(z) {
  const e = window.COUCHES?.equipements;
  if (!e) return null;
  if (!cacheEquipements) {
    cacheEquipements = [];
    L.geoJSON(e.geojson).eachLayer(l => {
      const ll = l.getLatLng ? l.getLatLng() : l.getBounds().getCenter();
      cacheEquipements.push({ ll, nom: l.feature?.properties?.nom || "sans nom" });
    });
  }
  let meilleur = null;
  for (const eq of cacheEquipements) {
    const d = carte.distance([z.latitude, z.longitude], eq.ll);
    if (!meilleur || d < meilleur.d) meilleur = { d, nom: eq.nom };
  }
  return meilleur;
}
