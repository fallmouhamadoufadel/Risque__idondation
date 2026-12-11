# PHASE 9 : autocorrélation spatiale (Moran global et local), cartes LISA, export vers l'interface web.
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "ggplot2", "sf", "jsonlite", "patchwork"))
source(file.path(RACINE, "Script", "outils_cartes.R"), encoding = "UTF-8")
K <- 6        # nombre de plus proches voisins
NPERM <- 999  # permutations (test d'inférence : les observations ne sont pas modifiées)

executer(9, {
set.seed(GRAINE)
base <- reprendre(5, "base_enrichie"); obs <- reprendre(3, "base_propre")   # valeurs observées uniquement
prio <- lire_csv_phase(7, "zones_priorisees.csv")
base$priorite <- prio$priorite[match(base$zone, prio$zone)]; base$qualite <- prio$qualite[match(base$zone, prio$zone)]
atelier <- reprendre(8, "atelier"); xy <- st_coordinates(atelier$pts)   # atelier : points UTM et fonds (données seules)
voisins <- function(coords, k) {            # matrice W des k plus proches voisins, standardisée en ligne
  D <- as.matrix(dist(coords)); diag(D) <- Inf; W <- matrix(0, nrow(D), nrow(D))
  for (i in seq_len(nrow(D))) W[i, order(D[i, ])[1:k]] <- 1 / k
  W
}
titre("Moran global par commune (valeurs observées)")
variables <- c(hauteur_eau_cm = "Hauteur d'eau", nb_inondations = "Inondations", impermeabilisation_pct = "Imperméabilisation", altitude_m = "Altitude")
global <- list(); local <- list()
for (com in sort(unique(as.character(base$commune)))) for (v in names(variables)) {
  i <- which(obs$commune == com & !is.na(obs[[v]])); x <- obs[[v]][i]; z <- x - mean(x); n <- length(x)
  W <- voisins(xy[match(obs$zone[i], base$zone), ], K)
  I <- function(u) n / sum(W) * sum(W * outer(u, u)) / sum(u^2)
  Io <- I(z); Ip <- replicate(NPERM, I(sample(z)))
  global[[length(global) + 1]] <- data.frame(commune = com, variable = variables[[v]], n = n, I = Io, attendu = -1 / (n - 1),
                                              p = (sum(Ip >= Io) + 1) / (NPERM + 1))
  if (v == "hauteur_eau_cm") {              # Moran local, permutations conditionnelles
    m2 <- sum(z^2) / n; lag <- as.vector(W %*% z); Ii <- z * lag / m2
    p <- vapply(seq_len(n), function(j) {
      sim <- replicate(NPERM, z[j] * mean(sample(z[-j], K)) / m2)
      min(1, 2 * (min(sum(sim >= Ii[j]), sum(sim <= Ii[j])) + 1) / (NPERM + 1)) }, numeric(1))
    classe <- ifelse(p >= .05, "Non significatif", paste0(ifelse(z > 0, "Haut", "Bas"), "-", ifelse(lag > 0, "Haut", "Bas")))
    local[[com]] <- data.frame(zone = obs$zone[i], commune = com, Ii = Ii, p = p, p_corrigee = p.adjust(p, "BH"), lisa = classe)
  }
}
global <- bind_rows(global); local <- bind_rows(local)
global$p_corrigee <- p.adjust(global$p, "BH")
print(global, row.names = FALSE); print(table(local$commune, local$lisa))
cat("Zones locales significatives après correction BH :", sum(local$p_corrigee < .05), "\n")
exporter(global, 9, "moran_global.csv"); exporter(local, 9, "moran_local.csv")
controle(all(global$p > 0 & global$p <= 1), "pseudo p-valeurs valides")

titre("Cartes LISA")
base$lisa <- local$lisa[match(base$zone, local$zone)]; atelier$pts$lisa <- base$lisa
th <- list(var = "lisa", titre = "Moran local de la hauteur d'eau (exploratoire, p < 0,05 non corrigée)", legende = "Association",
           couleurs = c("Haut-Haut" = "#d7191c", "Bas-Bas" = "#2c7bb6", "Haut-Bas" = "#fdae61", "Bas-Haut" = "#abd9e9", "Non significatif" = "#d9d9d9"))
index <- lire_csv_phase(8, "index_cartes.csv")
index <- index[!grepl("18_lisa", index$fichier), ]
dir.create(file.path(dossier(8), "18_lisa"), showWarnings = FALSE)
for (z in names(NOMS_FICHIERS_COMMUNES)) {
  f <- paste0("Resultat/Phase8/18_lisa/18_lisa_", NOMS_FICHIERS_COMMUNES[[z]], ".png")
  dessiner_planche(th, if (z == "Ensemble") atelier$pts else atelier$pts[atelier$pts$commune == z, ], z,
                   file.path(RACINE, f), atelier$couches)
  index <- rbind(index, data.frame(theme = "Moran local de la hauteur d'eau", emprise = z, fichier = f))
}
exporter(index, 8, "index_cartes.csv")

titre("Export vers l'interface web")
dest <- file.path(RACINE, "web", "data"); dir.create(dest, recursive = TRUE, showWarnings = FALSE)
js <- function(nom, objet, fichier) writeLines(enc2utf8(paste0("window.", nom, " = ",
  toJSON(objet, dataframe = "rows", na = "null", digits = 8, auto_unbox = TRUE), ";")), file.path(dest, fichier), useBytes = TRUE)
acpi <- lire_csv_phase(6, "individus_coordonnees.csv")
base$PC1 <- acpi$PC1[match(base$zone, acpi$zone)]; base$PC2 <- acpi$PC2[match(base$zone, acpi$zone)]
# valeurs OBSERVÉES uniquement (les valeurs manquantes ou invalides restent vides : null côté web)
champs <- c("zone", "commune", "latitude", "longitude", "surface_ha", "altitude_m", "pente_pct", "distance_route_km",
  "nb_routes", "occupation", "sol", "drainage", "perception", "ndvi", "impermeabilisation_pct", "pluie_mm",
  "hauteur_eau_cm", "nb_inondations", "releve", "nb_manquants", "lisa", "PC1", "PC2")
sortie <- base[, champs]; for (v in names(sortie)) if (is.factor(sortie[[v]])) sortie[[v]] <- as.character(sortie[[v]])
js("ZONES", sortie, "zones.js")
pluie_web <- reprendre(3, "pluie_traitee")[, c("commune", "annee", "mois", "pluie_mensuelle_mm")]
js("DIAG", list(tests = lire_csv_phase(5, "bilan_tests.csv"), moran = global, inertie = lire_csv_phase(6, "inertie.csv"),
                correlation = lire_csv_phase(6, "matrice_correlation.csv"), pluie = pluie_web,
                journal = reprendre(3, "journal"), date = format(Sys.time(), "%d/%m/%Y %H:%M"),
                revision = format(Sys.Date(), "%d/%m/%Y")), "diagnostic.js")
js("ATLAS", index, "atlas.js")
attendues <- c(limites = "Limites", routes = "Routes", hydro = "Hydrographie", batiments = "Bâtiments", equipements = "Équipements")
couches <- list()
# GeoJSON allégé : simplification en mètres (UTM 28N), 5 décimales
vers_geojson <- function(x, tol = 0) {
  if (tol > 0) x <- st_simplify(st_transform(x, 32628), preserveTopology = TRUE, dTolerance = tol)
  x <- st_transform(x, 4326); tmp <- tempfile(fileext = ".geojson")
  st_write(x, tmp, quiet = TRUE, layer_options = "COORDINATE_PRECISION=5")
  fromJSON(tmp, simplifyVector = FALSE)
}
fonds <- fonds_shp()
if (length(fonds$senegal)) couches$senegal <- list(titre = "Limites du Sénégal",
  geojson = vers_geojson(lire_categorie(fonds$senegal, 4326), 500))
if (length(fonds$thies)) couches$thies <- list(titre = "Limites de Thiès",
  geojson = vers_geojson(lire_categorie(fonds$thies, 4326), 30))
for (n in names(attendues)) {
  f <- file.path(RACINE, "Data", "shp", paste0(n, ".shp")); if (!file.exists(f)) next
  x <- lire_fond(f, 4326)
  col <- intersect(c("name", "nom", "NAME", "NOM", "fclass", "amenity"), names(x))
  x <- st_sf(nom = if (length(col)) as.character(x[[col[1]]]) else rep(NA_character_, nrow(x)), geometry = st_geometry(x))
  couches[[n]] <- list(titre = attendues[[n]], geojson = vers_geojson(x))
}
cat("Couches exportées vers le web :", if (length(couches)) paste(names(couches), collapse = ", ") else "aucune", "\n")
writeLines(enc2utf8(paste0("window.COUCHES = ", if (length(couches)) toJSON(couches, auto_unbox = TRUE, digits = 8, null = "null") else "{}", ";")),
           file.path(dest, "couches.js"), useBytes = TRUE)
controle(all(file.exists(file.path(dest, c("zones.js", "diagnostic.js", "atlas.js", "couches.js")))), "interface web alimentée")
cat("Ouvrir :", file.path(RACINE, "web", "index.html"), "\n")
})
