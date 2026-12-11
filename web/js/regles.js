// Calcul du risque, de la priorité et de la qualité (mêmes règles que la phase 7).
// Aucune valeur n'est estimée : une donnée absente reste « non renseignée ».
const absent = v => v === null || v === undefined || v === "";
function evaluer(z, r) {
  const h = z.hauteur_eau_cm, n = z.nb_inondations;
  const risque = absent(h) ? "Non renseigné" : h > r.seuilFort ? "Fort" : h > r.seuilModere ? "Modéré" : "Faible";
  const frequent = !absent(n) && n >= r.seuilInondations;
  let priorite, motif;
  if (absent(h)) { priorite = "À documenter"; motif = "Aucune hauteur d'eau mesurée."; }
  else if (risque === "Fort" || (risque === "Modéré" && frequent)) {
    priorite = "P1"; motif = risque === "Fort" ? "Risque fort." : "Risque modéré et inondations répétées."; }
  else if (risque === "Modéré" || frequent) {
    priorite = "P2"; motif = frequent ? "Inondations répétées malgré une hauteur faible." : "Risque modéré."; }
  else { priorite = "P3"; motif = "Risque faible et peu d'événements."; }
  const releve = z.releve === true || z.releve === "TRUE";
  const qualite = !releve ? "Aucun relevé" : z.nb_manquants > 0 ? "Valeur(s) manquante(s)" : "Complet";
  return { ...z, risque, priorite, motif, qualite };
}
// Actions suggérées, déduites des caractéristiques : pistes à valider, pas des prescriptions.
function actions(z) {
  const a = [];
  if (z.priorite === "À documenter") a.push("Mesurer la hauteur d'eau sur le terrain.");
  if (z.priorite === "P1") a.push("Programmer une visite de terrain.");
  if (z.drainage === "Mauvais") a.push("Inspecter les ouvrages de drainage.");
  if (z.occupation === "Habitat" && z.priorite !== "P3") a.push("Recenser les logements exposés.");
  if (z.qualite === "Valeur(s) manquante(s)") a.push("Compléter les valeurs manquantes lors d'une prochaine campagne.");
  return a.length ? a : ["Suivi de routine."];
}
