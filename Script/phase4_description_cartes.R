# PHASE 4 : description, visualisation, cartographie (questions 17 à 23)
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "tidyr", "ggplot2", "sf"))

executer(4, {
base <- reprendre(3, "base_propre"); pluie <- reprendre(3, "pluie_traitee")
theme_set(theme_minimal(base_size = 11))
vars <- c("surface_ha", "altitude_m", "pente_pct", "distance_route_km", "nb_routes", "ndvi",
          "impermeabilisation_pct", "pluie_mm", "hauteur_eau_cm", "nb_inondations")

titre("Q17 Statistiques descriptives")
decrire <- function(x) { x <- x[!is.na(x)]; q <- unname(quantile(x, c(.25, .5, .75)))
  data.frame(n = length(x), moyenne = mean(x), mediane = q[2], variance = var(x), ecart_type = sd(x),
             Q1 = q[1], Q3 = q[3], min = min(x), max = max(x), etendue = diff(range(x))) }
long <- base %>% select(commune, all_of(vars)) %>% pivot_longer(-commune, names_to = "variable", values_to = "valeur")
globales <- long %>% group_by(variable) %>% reframe(decrire(valeur))
communes <- long %>% group_by(commune, variable) %>% reframe(decrire(valeur))
print(as.data.frame(globales)); exporter(globales, 4, "stats_globales.csv"); exporter(communes, 4, "stats_par_commune.csv")
frequences <- bind_rows(lapply(c("commune", "occupation", "sol", "drainage", "perception"), function(v)
  bind_rows(
    base %>% count(modalite = as.character(.data[[v]])) %>% mutate(commune = "Ensemble"),
    if (v != "commune") base %>% count(commune = as.character(commune), modalite = as.character(.data[[v]]))
  ) %>% group_by(commune) %>% mutate(variable = v, pct = round(100 * n / sum(n), 2)) %>% ungroup()))
frequences$modalite[is.na(frequences$modalite)] <- "Sans relevé"
exporter(frequences, 4, "frequences.csv")

titre("Q18 Graphiques")
mes <- filter(base, !is.na(hauteur_eau_cm)); cat("Zones avec hauteur :", nrow(mes), "\n")
graphique(ggplot(mes, aes(hauteur_eau_cm)) + geom_histogram(binwidth = 4, boundary = 0, fill = "#2b7bba", colour = "white") +
  labs(title = "Distribution de la hauteur d'eau", x = "Hauteur d'eau (cm)", y = "Nombre de zones"), 4, "01_histogramme_hauteur.png")
graphique(ggplot(filter(base, releve), aes(occupation)) + geom_bar(fill = "#4c956c") +
  labs(title = "Occupation du sol", x = "Occupation", y = "Nombre de zones"), 4, "02_barres_occupation.png")
graphique(ggplot(mes, aes(drainage, hauteur_eau_cm, fill = drainage)) + geom_boxplot() +
  labs(title = "Hauteur d'eau selon le drainage", x = "Drainage", y = "Hauteur (cm)", fill = "Drainage"), 4, "03_boxplot_drainage.png")
graphique(ggplot(mes, aes(altitude_m, hauteur_eau_cm, colour = occupation)) + geom_point() +
  labs(title = "Altitude et hauteur d'eau", x = "Altitude (m)", y = "Hauteur (cm)", colour = "Occupation"), 4, "04_nuage_altitude_hauteur.png")
mediane_drainage <- mes %>% group_by(drainage) %>% summarise(n = n(), mediane_cm = median(hauteur_eau_cm), moyenne_cm = mean(hauteur_eau_cm))
mediane_occ <- mes %>% group_by(occupation) %>% summarise(n = n(), mediane_cm = median(hauteur_eau_cm), moyenne_cm = mean(hauteur_eau_cm))
print(mediane_drainage); print(mediane_occ)
exporter(mediane_drainage, 4, "hauteur_par_drainage.csv"); exporter(mediane_occ, 4, "hauteur_par_occupation.csv")

titre("Q19 Coordonnées")
bilan <- data.frame(controle = c("Latitude/longitude manquantes", "Latitude hors [-90;90]", "Longitude hors [-180;180]", "Positions dupliquées"),
  nombre = c(sum(is.na(base$latitude) | is.na(base$longitude)), sum(abs(base$latitude) > 90, na.rm = TRUE),
             sum(abs(base$longitude) > 180, na.rm = TRUE), sum(duplicated(base[, c("latitude", "longitude")]))))
print(bilan); exporter(bilan, 4, "controle_coordonnees.csv")
emprises <- base %>% group_by(commune) %>% summarise(n = n(), lat_min = min(latitude), lat_max = max(latitude),
  lon_min = min(longitude), lon_max = max(longitude), .groups = "drop")
print(as.data.frame(emprises)); exporter(emprises, 4, "emprises_communes.csv")
controle(sum(bilan$nombre[1:3]) == 0, "coordonnées présentes et dans les plages")

titre("Q20 Carte statique")
pts <- st_as_sf(base, coords = c("longitude", "latitude"), crs = 4326, remove = FALSE)
sans <- filter(pts, is.na(hauteur_eau_cm))
carte <- ggplot(pts) + geom_sf(data = filter(pts, !is.na(hauteur_eau_cm)), aes(colour = hauteur_eau_cm, size = surface_ha), alpha = .85) +
  geom_sf(data = sans, aes(shape = "Sans mesure"), colour = "red", size = 3.5, stroke = 1.2) +
  scale_colour_viridis_c(direction = -1) + scale_size_continuous(range = c(.8, 4)) +
  scale_shape_manual(values = c("Sans mesure" = 4)) + coord_sf(crs = st_crs(4326), datum = st_crs(4326)) +
  labs(title = "Hauteur d'eau par zone (WGS 84)", x = "Longitude (degrés)", y = "Latitude (degrés)",
       colour = "Hauteur (cm)", size = "Surface (ha)", shape = NULL)
graphique(carte, 4, "05_carte_statique.png", 8, 9)

titre("Q20 bis Contrôle des Shapefiles Sénégal / Thiès (dossier Data)")
fonds <- fonds_shp()
cat("Fichiers .shp trouvés dans Data :", length(fonds$tous), "\n")
if (!length(fonds$senegal)) warning("Shapefile du Sénégal introuvable dans Data/ (nom attendu : contient 'senegal')", call. = FALSE, immediate. = TRUE)
if (!length(fonds$thies)) warning("Shapefile de Thiès introuvable dans Data/ (nom attendu : contient 'thies')", call. = FALSE, immediate. = TRUE)
decrire_fond <- function(role, f) {
  x <- st_read(f, quiet = TRUE, options = "ENCODING=UTF-8"); crs0 <- st_crs(x); bb <- st_bbox(lire_fond(f, 4326))
  data.frame(role = role, fichier = basename(f), crs_source = if (is.na(crs0)) "ABSENT (.prj manquant)" else crs0$input,
    entites = nrow(x), geometrie = paste(unique(as.character(st_geometry_type(x))), collapse = "/"),
    geometries_invalides = sum(!st_is_valid(x), na.rm = TRUE),
    champs = paste(setdiff(names(x), attr(x, "sf_column")), collapse = ", "),
    lon_min = bb[["xmin"]], lon_max = bb[["xmax"]], lat_min = bb[["ymin"]], lat_max = bb[["ymax"]])
}
ctrl_fonds <- bind_rows(c(lapply(fonds$senegal, function(f) decrire_fond("Sénégal", f)),
                          lapply(fonds$thies, function(f) decrire_fond("Thiès", f))))
if (nrow(ctrl_fonds)) { print(ctrl_fonds); exporter(ctrl_fonds, 4, "controle_fonds_shp.csv") }
if (length(fonds$thies)) {
  emprise_thies <- st_union(lire_categorie(fonds$thies, 4326))
  pts$dans_thies <- lengths(st_intersects(pts, emprise_thies)) > 0
  dans <- as.data.frame(table(commune = pts$commune, dans_emprise_thies = pts$dans_thies))
  cat("Zones situées dans l'emprise du Shapefile de Thiès :\n"); print(dans); exporter(dans, 4, "zones_dans_emprise_thies.csv")
  cat("Le niveau administratif du Shapefile de Thiès n'est pas supposé : voir les champs ci-dessus.\n")
}

titre("Q21 Carte interactive")
if (requireNamespace("leaflet", quietly = TRUE) && requireNamespace("htmlwidgets", quietly = TRUE)) {
  `%>%` <- dplyr::`%>%`
  pal <- leaflet::colorNumeric("Blues", base$hauteur_eau_cm, na.color = "#e31a1c")
  info <- paste0("<b>", base$zone, "</b><br>Commune : ", base$commune, "<br>Hauteur d'eau : ",
    ifelse(is.na(base$hauteur_eau_cm), "non mesurée", paste(base$hauteur_eau_cm, "cm")), "<br>Inondations : ",
    ifelse(is.na(base$nb_inondations), "non renseigné", base$nb_inondations))
  m <- leaflet::leaflet(base) %>% leaflet::addTiles() %>%
    leaflet::addCircleMarkers(lng = ~longitude, lat = ~latitude, radius = 6, weight = 1, color = "#333333",
      fillColor = pal(base$hauteur_eau_cm), fillOpacity = .85, popup = info) %>%
    leaflet::addLegend("bottomright", pal = pal, values = base$hauteur_eau_cm, title = "Hauteur (cm)", na.label = "Non mesurée")
  htmlwidgets::saveWidget(m, file.path(normalizePath(dossier(4)), "06_carte_interactive.html"), selfcontained = FALSE)
  cat("Carte interactive enregistrée.\n")
} else warning("Package leaflet ou htmlwidgets absent : carte interactive NON produite.", call. = FALSE, immediate. = TRUE)

titre("Q22 Répartition spatiale hauteur / drainage")
g <- ggplot(mes, aes(longitude, latitude, colour = hauteur_eau_cm, shape = factor(drainage, ordered = FALSE))) + geom_point(size = 1.8) +
  facet_wrap(~commune, scales = "free") + scale_colour_viridis_c(direction = -1) +
  labs(title = "Hauteur d'eau et drainage par commune", x = "Longitude (degrés)", y = "Latitude (degrés)",
       colour = "Hauteur (cm)", shape = "Drainage")
graphique(g, 4, "07_carte_drainage_communes.png", 10, 8)
croise <- mes %>% group_by(commune, drainage) %>% summarise(n = n(), mediane_cm = median(hauteur_eau_cm),
  nb_sup_25cm = sum(hauteur_eau_cm > 25), .groups = "drop")
print(as.data.frame(croise)); exporter(croise, 4, "drainage_par_commune.csv")

titre("Q23 Séries de pluie")
manquants_pluie <- filter(pluie, manquant)
legende_manquants <- if (nrow(manquants_pluie))
  paste0("Mois sans relevé (ligne interrompue, aucune estimation) : ",
         paste(manquants_pluie$commune, "mois", manquants_pluie$mois, collapse = " ; ")) else NULL
graphique(ggplot(pluie, aes(mois, pluie_mensuelle_mm, colour = commune)) + geom_line() + geom_point() +
  scale_x_continuous(breaks = 1:12) +
  labs(title = paste("Pluie mensuelle", unique(pluie$annee)), caption = legende_manquants,
       x = "Mois", y = "Pluie (mm)", colour = "Commune"), 4, "08_series_pluie.png")
garder(pts, 4, "points_sf")
})
