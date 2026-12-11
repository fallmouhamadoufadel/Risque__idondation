// Carte Leaflet : zones (points), couches facultatives, légende, équipement le plus proche.
const carte = L.map("carte", { preferCanvas: true });
const fond = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  { maxZoom: 19, attribution: "&copy; contributeurs OpenStreetMap" }).addTo(carte);
let erreursTuiles = 0;
fond.on("tileerror", () => { if (++erreursTuiles === 3) { const m = el("div", "Fond OpenStreetMap indisponible (connexion ?). Les zones restent affichées."); m.className = "avertissement-fond"; $("carte").append(m); } });
const groupeZones = L.layerGroup().addTo(carte);
const marqueurs = new Map();

const superpositions = { "Zones cadastrales": groupeZones };
for (const [nom, c] of Object.entries(window.COUCHES || {})) {
  const style = CONFIG.styleCouches[nom] || {};
  const fond_admin = nom === "senegal" || nom === "thies";
  const couche = L.geoJSON(c.geojson, {
    style, interactive: nom === "equipements" || fond_admin,
    pointToLayer: (f, ll) => L.circleMarker(ll, { ...style, radius: 4 }),
    onEachFeature: (f, l) => {
      if (nom === "equipements") l.bindPopup(el("span", f.properties.nom || "Équipement"));
      if (fond_admin && f.properties.nom) l.bindTooltip(el("span", f.properties.nom), { sticky: true });
    }
  });
  superpositions[c.titre] = couche;
  if (nom !== "batiments") couche.addTo(carte);
  if (nom === "senegal" || nom === "thies") couche.bringToBack();
}
L.control.layers({ "OpenStreetMap": fond }, superpositions).addTo(carte);
L.control.scale({ imperial: false }).addTo(carte);
const legende = L.control({ position: "bottomright" });
legende.onAdd = () => { const d = el("div"); d.className = "legende"; d.id = "legende"; return d; };
legende.addTo(carte);
const titreCarte = L.control({ position: "topleft" });
titreCarte.onAdd = () => { const d = el("div"); d.className = "legende"; d.id = "titre-carte"; return d; };
titreCarte.addTo(carte);
const nord = L.control({ position: "topright" });
nord.onAdd = () => { const d = el("div"); d.className = "legende nord"; d.append(el("b", "N"), el("div", "▲")); return d; };
nord.addTo(carte);

function dessiner(zones, surClic) {
  groupeZones.clearLayers(); marqueurs.clear();
  const theme = THEMES[document.getElementById("theme").value || "priorite"];
  const classes = theme.classes(toutes);
  document.getElementById("titre-carte").textContent = `${theme.titre}`;
  document.getElementById("legende").replaceChildren(...classes.map(k => {
    const l = el("div"), s = el("span"); s.className = "pastille"; s.style.background = k.couleur;
    l.append(s, `${k.nom} (${zones.filter(k.test).length})`); return l; }));
  for (const z of zones) {
    const m = L.circleMarker([z.latitude, z.longitude],
      { radius: 6, color: "#222", weight: 1, fillColor: (classes.find(k => k.test(z)) || { couleur: "#000" }).couleur, fillOpacity: .9 });
    m.bindTooltip(el("span", `${z.zone} · ${theme.titre} : ${z[theme.champ] ?? "non renseigné"}`)); m.on("click", () => surClic(z.zone));
    groupeZones.addLayer(m); marqueurs.set(z.zone, m);
  }
}
function cadrer(zones) {
  if (zones.length) carte.fitBounds(zones.map(z => [z.latitude, z.longitude]), { padding: [25, 25], maxZoom: 14 });
}
// Équipement (point ou centre de l'emprise) le plus proche, à vol d'oiseau.
function plusProche(z) {
  const e = window.COUCHES?.equipements; if (!e) return null;
  let meilleur = null;
  L.geoJSON(e.geojson).eachLayer(l => {
    const ll = l.getLatLng ? l.getLatLng() : l.getBounds().getCenter();
    const d = carte.distance([z.latitude, z.longitude], ll);
    if (!meilleur || d < meilleur.d) meilleur = { d, nom: l.feature.properties.nom || "sans nom" };
  });
  return meilleur;
}
