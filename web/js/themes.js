// Types de carte disponibles. Chaque classe : nom, couleur (lue depuis tokens.css), test.
// Règle : une variable = un système de couleurs (daltonien-compatible, « Sans mesure » en gris #9AA3AD).
const couleurCSS = (v, repli) => (typeof cssVar === "function" ? cssVar(v, repli) : repli);

const categoriel = (champ, titre, couleurs) => ({
  champ,
  titre,
  classes: () => [
    ...Object.entries(couleurs).map(([nom, [varCSS, repli]]) => ({
      nom,
      couleur: couleurCSS(varCSS, repli),
      test: z => z[champ] === nom
    })),
    {
      nom: "Non disponible",
      couleur: couleurCSS("--sans-mesure", "#9AA3AD"),
      sansMesure: true,
      test: z => absent(z[champ]) || z[champ] === "Non renseigné"
    }
  ]
});

const numerique = (champ, titre, bornes, couleurs) => ({
  champ,
  titre,
  classes: () => [
    ...couleurs.map(([varCSS, repli], i) => ({
      couleur: couleurCSS(varCSS, repli),
      nom: i === 0 ? `≤ ${bornes[0]}` : i === bornes.length ? `> ${bornes[i - 1]}` : `${bornes[i - 1]} à ${bornes[i]}`,
      test: z => !absent(z[champ]) && (i === 0 || z[champ] > bornes[i - 1]) && (i === bornes.length || z[champ] <= bornes[i])
    })),
    {
      nom: "Non disponible",
      couleur: couleurCSS("--sans-mesure", "#9AA3AD"),
      sansMesure: true,
      test: z => absent(z[champ])
    }
  ]
});

// Rampe séquentielle bleue pour la hauteur d'eau (#DCEBF7 -> #08306B)
const BLEUS_EAU = [
  ["--eau-seq-1", "#DCEBF7"],
  ["--eau-seq-2", "#9ECAE1"],
  ["--eau-seq-3", "#4292C6"],
  ["--eau-seq-4", "#2171B5"],
  ["--eau-seq-5", "#08306B"]
];

// Rampe séquentielle neutre/ambre pour variables physiques
const CHAUDS = [
  ["", "#FEF0D9"],
  ["", "#FDCC8A"],
  ["", "#FC8D59"],
  ["", "#E34A33"],
  ["", "#B30000"]
];

const THEMES = {
  priorite: {
    champ: "priorite",
    titre: "Priorité (famille indigo)",
    classes: () => [
      { nom: "P1", couleur: couleurCSS("--prio-p1", "#3B2E8F"), test: z => z.priorite === "P1" },
      { nom: "P2", couleur: couleurCSS("--prio-p2", "#7A72C9"), test: z => z.priorite === "P2" },
      { nom: "P3", couleur: couleurCSS("--prio-p3", "#C9C5EC"), test: z => z.priorite === "P3" },
      { nom: "À documenter", couleur: couleurCSS("--prio-doc", "#9AA3AD"), sansMesure: true, test: z => z.priorite === "À documenter" }
    ]
  },
  risque: {
    champ: "risque",
    titre: "Risque observé",
    classes: () => [
      { nom: "Faible", couleur: couleurCSS("--risque-faible", "#F4D58D"), test: z => z.risque === "Faible" },
      { nom: "Modéré", couleur: couleurCSS("--risque-modere", "#E9822B"), test: z => z.risque === "Modéré" },
      { nom: "Fort", couleur: couleurCSS("--risque-fort", "#B3261E"), test: z => z.risque === "Fort" },
      { nom: "Non disponible", couleur: couleurCSS("--sans-mesure", "#9AA3AD"), sansMesure: true, test: z => absent(z.risque) || z.risque === "Non renseigné" }
    ]
  },
  hauteur: numerique("hauteur_eau_cm", "Hauteur d'eau (cm)", [5, 12, 25, 35], BLEUS_EAU),
  inondations: numerique("nb_inondations", "Inondations (nb)", [0, 2, 4, 6], BLEUS_EAU),
  drainage: categoriel("drainage", "Drainage", {
    Bon: ["", "#2171B5"],
    Moyen: ["", "#E9822B"],
    Mauvais: ["", "#B3261E"]
  }),
  occupation: categoriel("occupation", "Occupation du sol", {
    Agricole: ["", "#E6AB02"],
    "Forêt": ["", "#1B7837"],
    Habitat: ["", "#7A0177"],
    "Sol nu": ["", "#A6761D"]
  }),
  sol: categoriel("sol", "Type de sol", {
    Argileux: ["", "#8C510A"],
    "Latéritique": ["", "#D6604D"],
    Sableux: ["", "#DFC27D"]
  }),
  altitude: numerique("altitude_m", "Altitude (m)", [20, 35, 50, 65], CHAUDS),
  pente: numerique("pente_pct", "Pente (%)", [3, 8], [["", "#FEF0D9"], ["", "#FC8D59"], ["", "#B30000"]]),
  impermeabilisation: numerique("impermeabilisation_pct", "Imperméabilisation (%)", [10, 25, 50, 75], CHAUDS),
  ndvi: numerique("ndvi", "NDVI", [0.2, 0.4, 0.6, 0.8], [["", "#F7FCB9"], ["", "#ADDD8E"], ["", "#41AB5D"], ["", "#238443"], ["", "#005A32"]]),
  pluie: numerique("pluie_mm", "Pluie annuelle (mm)", [500, 540, 580, 620], BLEUS_EAU),
  distance: numerique("distance_route_km", "Distance à la route (km)", [1, 2, 3, 5], CHAUDS),
  perception: categoriel("perception", "Perception du risque", {
    Faible: ["--risque-faible", "#F4D58D"],
    Moyen: ["--risque-modere", "#E9822B"],
    Fort: ["--risque-fort", "#B3261E"]
  }),
  lisa: categoriel("lisa", "Moran local (exploratoire)", {
    "Haut-Haut": ["", "#B3261E"],
    "Bas-Bas": ["", "#2171B5"],
    "Haut-Bas": ["", "#E9822B"],
    "Bas-Haut": ["", "#9ECAE1"],
    "Non significatif": ["--sans-mesure", "#D9D9D9"]
  })
};
