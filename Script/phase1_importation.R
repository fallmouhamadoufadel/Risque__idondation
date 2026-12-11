# PHASE 1 : importation et manipulation des données (questions 1 à 6)
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger("dplyr")

executer(1, {
titre("Q1 Importation")
lire <- function(f) read.csv(entree(f), fileEncoding = "UTF-8-BOM", strip.white = TRUE, na.strings = c("", "NA"))
zones <- lire("zones.csv")
pluie <- read.delim(entree("pluie_mensuelle.txt"), fileEncoding = "UTF-8-BOM",
                    strip.white = TRUE, na.strings = c("", "NA"))

# Source environnementale : environnement.xlsx (fichier du sujet) ; environnement.csv facultatif (contrôle d'équivalence)
xlsx <- entree("environnement.xlsx", obligatoire = FALSE)
csv  <- entree("environnement.csv",  obligatoire = FALSE)
if (is.na(xlsx) && is.na(csv)) stop("Ni environnement.xlsx ni environnement.csv dans Data/", call. = FALSE)
if (!is.na(xlsx)) charger("readxl")
lire_xlsx <- function() as.data.frame(readxl::read_excel(xlsx, sheet = 1, na = c("", "NA"), trim_ws = TRUE))
env_csv <- if (!is.na(csv)) lire("environnement.csv") else NULL
env <- if (!is.na(xlsx)) lire_xlsx() else env_csv
exiger_colonnes(zones, c("zone", "commune", "latitude", "longitude", "surface_ha", "altitude_m", "pente_pct",
                         "distance_route_km", "nb_routes"), "zones")
exiger_colonnes(env, c("ref_zone", "occupation", "sol", "drainage", "perception", "ndvi", "impermeabilisation_pct",
                       "pluie_mm", "hauteur_eau_cm", "nb_inondations"), "environnement")
exiger_colonnes(pluie, c("commune", "annee", "mois", "pluie_mensuelle_mm"), "pluie")
controle(TRUE, "colonnes obligatoires présentes dans les trois tables")
if (!is.na(xlsx) && !is.null(env_csv)) {
  ecarts <- all.equal(env_csv, env, check.attributes = FALSE, tolerance = 1e-8)
  equivalence <- if (isTRUE(ecarts)) "Versions équivalentes" else paste("Différences :", paste(ecarts, collapse = " ; "))
  controle(identical(names(env_csv), names(env)), "mêmes variables CSV / Excel")
} else equivalence <- paste("Équivalence CSV / Excel non vérifiable : source unique utilisée (",
                            if (!is.na(xlsx)) "environnement.xlsx" else "environnement.csv", ")")
cat(equivalence, sep = "\n")
writeLines(equivalence, file.path(dossier(1), "equivalence_excel_csv.txt"))

titre("Q2 Structure")
tables <- list(zones = zones, env = env, pluie = pluie)
for (n in names(tables)) {
  d <- tables[[n]]; cat("\n---", n, "---\nDimensions :", dim(d), "\n"); print(names(d))
  print(head(d)); print(tail(d)); str(d); print(summary(d))
}
types <- bind_rows(lapply(names(tables), function(n) data.frame(table = n, variable = names(tables[[n]]),
           type_import = vapply(tables[[n]], function(x) class(x)[1], character(1)))))
exporter(types, 1, "types_variables.csv")

titre("Facteurs et ordres")
na_drainage_avant <- sum(is.na(env$drainage))
propre <- function(x) trimws(gsub("\\s+", " ", x))
zones$commune <- factor(propre(zones$commune))
env$occupation <- factor(propre(env$occupation))
env$sol <- factor(propre(env$sol))
env$drainage <- factor(propre(env$drainage), levels = c("Bon", "Moyen", "Mauvais"), ordered = TRUE)
env$perception <- factor(propre(env$perception), levels = c("Faible", "Moyen", "Fort"), ordered = TRUE)
for (v in c("occupation", "sol", "drainage", "perception")) { cat(v, ": "); print(levels(env[[v]])) }
controle(sum(is.na(env$drainage)) == na_drainage_avant, "aucune modalité de drainage perdue")

titre("Q3 Vecteur, matrice, liste")
vecteur_surfaces <- zones$surface_ha
matrice_coords <- as.matrix(zones[, c("latitude", "longitude")]); rownames(matrice_coords) <- zones$zone
liste_tables <- list(zones = zones, environnement = env, pluie = pluie)
str(vecteur_surfaces); print(head(matrice_coords)); print(names(liste_tables))
total <- sum(vecteur_surfaces, na.rm = TRUE)
cat("Superficie totale disponible (brute, valeurs non contrôlées) :", total, "ha\n")
cat("Superficie totale des seules valeurs positives :", sum(vecteur_surfaces[vecteur_surfaces > 0], na.rm = TRUE), "ha\n")
effectifs <- as.data.frame(table(commune = zones$commune), responseName = "nb_zones")
print(effectifs); exporter(effectifs, 1, "zones_par_commune.csv")

titre("Q4 Fonction et condition")
ha_vers_m2 <- function(ha) { stopifnot(is.numeric(ha)); ha * 10000 }
zones$surface_m2 <- ha_vers_m2(zones$surface_ha)
for (i in seq_len(nrow(zones))) {
  p <- zones$pente_pct[i]
  if (is.na(p)) {
    cat("Pente inconnue :", zones$zone[i], "\n")
  } else if (p > 8) {
    cat("ALERTE pente > 8 % :", zones$zone[i], "=", p, "%\n")
  } else {
    next   # pas d'alerte
  }
}

titre("Q5 Classes de pente")
classe_for <- rep(NA_character_, nrow(zones))
for (i in seq_len(nrow(zones))) {
  p <- zones$pente_pct[i]
  if (!is.na(p)) classe_for[i] <- if (p < 3) "Faible" else if (p <= 8) "Modérée" else "Forte"
}
classe_vect <- case_when(is.na(zones$pente_pct) ~ NA_character_, zones$pente_pct < 3 ~ "Faible",
                         zones$pente_pct <= 8 ~ "Modérée", TRUE ~ "Forte")
controle(identical(classe_for, classe_vect), "boucle for et case_when identiques")
zones$classe_pente <- factor(classe_vect, levels = c("Faible", "Modérée", "Forte"))
print(table(zones$classe_pente, useNA = "ifany"))

titre("Q6 Pipelines")
synthese <- zones %>%
  select(zone, commune, surface_ha, altitude_m) %>%
  mutate(surface_km2 = surface_ha / 100) %>%
  group_by(commune) %>%
  summarise(n = n(), surface_totale_ha = sum(surface_ha, na.rm = TRUE),
            surface_moyenne_ha = mean(surface_ha, na.rm = TRUE),
            altitude_moyenne_m = mean(altitude_m, na.rm = TRUE),
            altitude_mediane_m = median(altitude_m, na.rm = TRUE), .groups = "drop") %>%
  arrange(desc(surface_totale_ha))
filtre <- zones %>% filter(surface_ha > 20, pente_pct > 8) %>%
  select(zone, commune, surface_ha, pente_pct, altitude_m) %>% arrange(desc(pente_pct))
print(as.data.frame(synthese)); print(filtre)
exporter(synthese, 1, "synthese_communes_brute.csv"); exporter(filtre, 1, "zones_20ha_pente8.csv")

garder(zones, 1, "zones"); garder(env, 1, "env"); garder(pluie, 1, "pluie")
garder(list(vecteur = vecteur_surfaces, matrice = matrice_coords, liste = liste_tables), 1, "objets")
})

