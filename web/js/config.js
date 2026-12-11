// Réglages modifiables sans toucher au reste du code.
const CONFIG = {
  // seuils du sujet (cm) ; seuil d'inondations = règle proposée
  regles: { seuilModere: 12, seuilFort: 25, seuilInondations: 2 },
  priorites: {
    "P1": "#d7191c", "P2": "#ff7f00", "P3": "#4daf4a", "À documenter": "#555555"
  },
  // champ -> titre des filtres à cases à cocher
  categories: { priorite: "Priorité", commune: "Commune", risque: "Risque observé",
                drainage: "Drainage", occupation: "Occupation", qualite: "Qualité des données" },
  curseurs: { hauteur_eau_cm: "Hauteur d'eau min. (cm)", nb_inondations: "Inondations min.",
              impermeabilisation_pct: "Imperméabilisation min. (%)" },
  vues: {
    "Tout": {},
    "Urgences": { priorite: ["P1"], risque: ["Fort"], min: { nb_inondations: 2 } },
    "Habitat mal drainé": { occupation: ["Habitat"], drainage: ["Mauvais"] },
    "À vérifier sur le terrain": { qualite: ["Valeur(s) manquante(s)", "Aucun relevé"] }
  },
  styleCouches: { senegal: { color: "#555", weight: 1, fill: false }, thies: { color: "#b2182b", weight: 2.5, fill: false },
    limites: { color: "#333", weight: 2, fill: false }, routes: { color: "#8a6d3b", weight: 1 },
    hydro: { color: "#1f78b4", weight: 2 }, batiments: { color: "#999", weight: .5 }, equipements: { color: "#6a3d9a" } }
};
