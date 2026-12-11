// Types de carte disponibles. Chaque classe : nom, couleur, test.
const categoriel = (champ, titre, couleurs) => ({ champ, titre, classes: () => [
  ...Object.entries(couleurs).map(([nom, couleur]) => ({ nom, couleur, test: z => z[champ] === nom })),
  { nom: "Non renseigné", couleur: "#000", test: z => absent(z[champ]) }] });
const numerique = (champ, titre, bornes, couleurs) => ({ champ, titre, classes: () => [
  ...couleurs.map((couleur, i) => ({ couleur,
    nom: i === 0 ? `≤ ${bornes[0]}` : i === bornes.length ? `> ${bornes[i - 1]}` : `${bornes[i - 1]} à ${bornes[i]}`,
    test: z => !absent(z[champ]) && (i === 0 || z[champ] > bornes[i - 1]) && (i === bornes.length || z[champ] <= bornes[i]) })),
  { nom: "Non renseigné", couleur: "#000", test: z => absent(z[champ]) }] });
const BLEUS = ["#eff3ff", "#bdd7e7", "#6baed6", "#3182bd", "#08519c"];
const CHAUDS = ["#ffffb2", "#fecc5c", "#fd8d3c", "#f03b20", "#bd0026"];
const THEMES = {
  priorite: categoriel("priorite", "Priorité", CONFIG.priorites),
  hauteur: numerique("hauteur_eau_cm", "Hauteur d'eau (cm)", [5, 12, 25, 35], BLEUS),
  risque: categoriel("risque", "Risque observé", { Faible: "#4daf4a", "Modéré": "#ff7f00", Fort: "#d7191c" }),
  inondations: numerique("nb_inondations", "Inondations", [0, 2, 4, 6], BLEUS),
  drainage: categoriel("drainage", "Drainage", { Bon: "#2c7bb6", Moyen: "#fdae61", Mauvais: "#d7191c" }),
  occupation: categoriel("occupation", "Occupation du sol", { Agricole: "#e6ab02", "Forêt": "#1b7837", Habitat: "#c51b7d", "Sol nu": "#a6761d" }),
  sol: categoriel("sol", "Type de sol", { Argileux: "#8c510a", "Latéritique": "#d6604d", Sableux: "#f1c453" }),
  altitude: numerique("altitude_m", "Altitude (m)", [20, 35, 50, 65], CHAUDS),
  pente: numerique("pente_pct", "Pente (%)", [3, 8], ["#ffffb2", "#fd8d3c", "#bd0026"]),
  impermeabilisation: numerique("impermeabilisation_pct", "Imperméabilisation (%)", [10, 25, 50, 75], CHAUDS),
  ndvi: numerique("ndvi", "NDVI", [0.2, 0.4, 0.6, 0.8], ["#f7fcb9", "#d9f0a3", "#78c679", "#31a354", "#006837"]),
  pluie: numerique("pluie_mm", "Pluie annuelle (mm)", [500, 540, 580, 620], BLEUS),
  distance: numerique("distance_route_km", "Distance à la route (km)", [1, 2, 3, 5], CHAUDS),
  perception: categoriel("perception", "Perception du risque", { Faible: "#4daf4a", Moyen: "#ff7f00", Fort: "#d7191c" }),
  lisa: categoriel("lisa", "Moran local (exploratoire)", { "Haut-Haut": "#d7191c", "Bas-Bas": "#2c7bb6", "Haut-Bas": "#fdae61", "Bas-Haut": "#abd9e9", "Non significatif": "#d9d9d9" })
};
