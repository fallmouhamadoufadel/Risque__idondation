# PHASE 8 : atlas cartographique. Une carte par thème, pour l'ensemble et pour chaque commune,
# avec titre, légende, échelle graphique, flèche du nord, grille, mentions et graphique de répartition.
# Les planches sont enregistrées en PNG 300 dpi dans Resultat/Images/<thème>/ (copie dans Resultat/Phase8 pour l'interface web).
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "ggplot2", "sf", "patchwork"))
source(file.path(RACINE, "Script", "outils_cartes.R"), encoding = "UTF-8")

executer(8, {
base <- reprendre(5, "base_enrichie")
prio <- lire_csv_phase(7, "zones_priorisees.csv")
base$priorite <- prio$priorite[match(base$zone, prio$zone)]
base$qualite  <- prio$qualite[match(base$zone, prio$zone)]

# Coordonnées métriques (UTM 28N), indispensables pour une échelle graphique exacte
pts <- st_transform(st_as_sf(base, coords = c("longitude", "latitude"), crs = CRS_GEO, remove = FALSE), CRS_PROJETE)
xy <- st_coordinates(pts); pts$X <- xy[, 1]; pts$Y <- xy[, 2]
couches <- charger_fonds()

# Classes numériques communes à toutes les emprises (cartes comparables entre elles)
decoupages <- list(
  hauteur_eau_cm         = list(bornes = c(0, 5, 12, 18, 25, 35, 50)),
  nb_inondations         = list(bornes = c(0, 0.5, 2, 4, 6, 100), etiquettes = c("0", "1 à 2", "3 à 4", "5 à 6", "7 et plus")),
  altitude_m             = list(bornes = quintiles(pts$altitude_m)),
  pente_pct              = list(bornes = c(0, 3, 8, 30)),
  impermeabilisation_pct = list(bornes = c(0, 10, 25, 50, 75, 100)),
  ndvi                   = list(bornes = c(0, .2, .4, .6, .8, 1)),
  pluie_mm               = list(bornes = quintiles(pts$pluie_mm)),
  distance_route_km      = list(bornes = quintiles(pts$distance_route_km)),
  surface_ha             = list(bornes = quintiles(pts$surface_ha)))
etiquettes <- list()
for (v in names(decoupages)) {
  b <- decoupages[[v]]$bornes
  e <- decoupages[[v]]$etiquettes
  if (is.null(e)) e <- paste(head(b, -1), "à", tail(b, -1))
  etiquettes[[v]] <- e
  pts[[paste0("cl_", v)]] <- classes_num(pts[[v]], b, e)
}
num <- function(v, titre, legende, palette = "YlOrRd") theme_num(v, titre, etiquettes[[v]], legende, palette)

themes <- list(
  "01_localisation"       = theme_cat("commune", "Localisation des zones par commune", c(Khombole = "#1b9e77", Mbour = "#d95f02", "Thiès" = "#7570b3", Tivaouane = "#e7298a"), "Commune"),
  "02_hauteur_eau"        = num("hauteur_eau_cm", "Hauteur d'eau maximale observée", "Hauteur (cm)", "Blues"),
  "03_inondations"        = num("nb_inondations", "Nombre d'inondations en 2025", "Événements", "Purples"),
  "04_risque"             = theme_cat("risque_observe", "Classes de risque observé", c(Faible = "#4daf4a", "Modéré" = "#ff7f00", Fort = "#d7191c"), "Risque"),
  "05_priorite"           = theme_cat("priorite", "Priorité d'intervention (règle proposée)", c(P1 = "#d7191c", P2 = "#ff7f00", P3 = "#4daf4a", "À documenter" = "#555555"), "Priorité"),
  "06_drainage"           = theme_cat("drainage", "Qualité du drainage", c(Bon = "#2c7bb6", Moyen = "#fdae61", Mauvais = "#d7191c"), "Drainage"),
  "07_occupation"         = theme_cat("occupation", "Occupation du sol", c(Agricole = "#e6ab02", "Forêt" = "#1b7837", Habitat = "#c51b7d", "Sol nu" = "#a6761d"), "Occupation"),
  "08_sol"                = theme_cat("sol", "Type de sol", c(Argileux = "#8c510a", "Latéritique" = "#d6604d", Sableux = "#f1c453"), "Sol"),
  "09_altitude"           = num("altitude_m", "Altitude", "Altitude (m)", "Terrain 2"),
  "10_pente"              = num("pente_pct", "Pente", "Pente (%)"),
  "11_impermeabilisation" = num("impermeabilisation_pct", "Imperméabilisation", "Part (%)", "Reds"),
  "12_ndvi"               = num("ndvi", "Indice de végétation (NDVI)", "NDVI", "Greens"),
  "13_pluie_annuelle"     = num("pluie_mm", "Pluie annuelle locale", "Pluie (mm)", "Blues"),
  "14_distance_route"     = num("distance_route_km", "Distance à la route", "Distance (km)"),
  "15_perception"         = theme_cat("perception", "Perception du risque", c(Faible = "#4daf4a", Moyen = "#ff7f00", Fort = "#d7191c"), "Perception"),
  "16_surface"            = num("surface_ha", "Superficie des zones", "Surface (ha)"),
  "17_qualite_donnees"    = theme_cat("qualite", "Qualité des données", c(Complet = "#2c7bb6", "Valeur(s) manquante(s)" = "#fdae61", "Aucun relevé" = "#d7191c"), "Données"))

emprises <- c("Ensemble", sort(unique(as.character(base$commune))))
index <- list()
for (id in names(themes)) {
  for (z in emprises) {
    nom <- paste0(id, "_", NOMS_FICHIERS_COMMUNES[[z]], ".png")
    dir.create(file.path(dossier(8), id), showWarnings = FALSE)
    d <- if (z == "Ensemble") pts else pts[pts$commune == z, ]
    dessiner_planche(themes[[id]], d, z, file.path(dossier(8), id, nom), couches)
    index[[length(index) + 1]] <- data.frame(theme = themes[[id]]$titre, emprise = z,
                                             fichier = paste("Resultat/Phase8", id, nom, sep = "/"))
  }
  cat("Cartes :", themes[[id]]$titre, "\n")
}
index <- bind_rows(index)
# Données seules (aucune fonction) transmises à la phase 9 pour les cartes LISA
garder(list(pts = pts, couches = couches), 8, "atelier")
controle(all(file.exists(file.path(RACINE, index$fichier))), paste(nrow(index), "cartes produites"))
exporter(index, 8, "index_cartes.csv")
})
