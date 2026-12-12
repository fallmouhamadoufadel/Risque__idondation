// Réglages modifiables sans toucher au reste du code.
// Les couleurs s'appuient sur les variables CSS de tokens.css pour garantir la cohérence carte / légende / graphiques.
const CONFIG = {
  // Seuils du sujet (cm) ; seuil d'inondations = règle proposée (non normative)
  regles: { seuilModere: 12, seuilFort: 25, seuilInondations: 2 },

  // Priorités : réservées aux données, toujours accompagnées d'une étiquette texte
  priorites: {
    "P1": "#d7191c",
    "P2": "#ff7f00",
    "P3": "#4daf4a",
    "À documenter": "#8a8f94"
  },

  // Risque : réservé aux données, toujours accompagné d'une étiquette texte
  risques: {
    "Faible": "#4daf4a",
    "Modéré": "#ff7f00",
    "Fort": "#d7191c",
    "Non renseigné": "#8a8f94"
  },

  // Champ -> titre des filtres à cases à cocher
  categories: {
    priorite: "Priorité",
    commune: "Commune",
    risque: "Risque observé",
    drainage: "Drainage",
    occupation: "Occupation",
    qualite: "Qualité des données"
  },

  curseurs: {
    hauteur_eau_cm: "Hauteur d'eau min. (cm)",
    nb_inondations: "Inondations min.",
    impermeabilisation_pct: "Imperméabilisation min. (%)"
  },

  vues: {
    "Tout": {},
    "Toutes les P1": { priorite: ["P1"] },
    "Urgences": { priorite: ["P1"], risque: ["Fort"], min: { nb_inondations: 2 } },
    "Habitat mal drainé": { occupation: ["Habitat"], drainage: ["Mauvais"] },
    "À vérifier sur le terrain": { qualite: ["Valeur(s) manquante(s)", "Aucun relevé"] }
  },

  styleCouches: {
    senegal: { color: "#64748B", weight: 1, fill: false },
    thies: { color: "#102B46", weight: 2.2, fill: false },
    limites: { color: "#334155", weight: 2, fill: false },
    routes: { color: "#8a6d3b", weight: 1 },
    hydro: { color: "#2171B5", weight: 2 },
    batiments: { color: "#94A3B8", weight: 0.5 },
    equipements: { color: "#3B2E8F" }
  }
};
