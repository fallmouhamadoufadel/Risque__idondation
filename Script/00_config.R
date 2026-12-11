# ==============================================================================
# 00_config.R : configuration commune à toutes les phases
# ------------------------------------------------------------------------------
# Arborescence attendue (la racine est détectée automatiquement, aucun chemin en dur) :
#   <RACINE>/Script/   scripts R
#   <RACINE>/Data/     zones.csv, environnement.xlsx (ou .csv), pluie_mensuelle.txt, Data/shp/ (facultatif)
#   <RACINE>/Resultat/ produit par les scripts
#   <RACINE>/web/      interface web alimentée par la phase 9
#
# Détection de la racine : variable d'environnement PROJET_RACINE si elle existe,
# sinon dossier de travail (ou son parent si l'on se trouve dans Script/).
#
# Principe : AUCUNE valeur n'est simulée ni imputée. Une valeur manquante ou
# invalide reste vide (NA) ; les analyses utilisent les seules valeurs observées.
# ==============================================================================

# ---- Racine du projet -------------------------------------------------------
.racine_candidate <- function() {
  env <- Sys.getenv("PROJET_RACINE", unset = "")
  if (nzchar(env)) return(normalizePath(env, winslash = "/", mustWork = FALSE))
  wd <- normalizePath(getwd(), winslash = "/")
  if (basename(wd) == "Script") dirname(wd) else wd
}
RACINE <- .racine_candidate()
if (!file.exists(file.path(RACINE, "Script", "00_config.R")))
  stop("Racine du projet introuvable : ", RACINE, "\n",
       "Ouvrir le dossier du projet (celui qui contient Script/ et Data/) comme dossier de travail,\n",
       "ou définir la variable d'environnement PROJET_RACINE.", call. = FALSE)

# ---- Paramètres d'analyse (modifiables ici uniquement) ----------------------
ALPHA             <- 0.05   # seuil de signification des tests
GRAINE            <- 2025   # graine : rend reproductibles les tests par permutation / Monte-Carlo
SEUIL_MODERE_CM   <- 12     # hauteur d'eau (cm) au-delà de laquelle le risque est « Modéré » (seuil du sujet)
SEUIL_FORT_CM     <- 25     # hauteur d'eau (cm) au-delà de laquelle le risque est « Fort » (seuil du sujet)
SEUIL_INONDATIONS <- 2      # nombre d'inondations à partir duquel elles sont « répétées » (règle proposée)
CRS_GEO           <- 4326   # WGS 84
CRS_PROJETE       <- 32628  # WGS 84 / UTM 28N : coordonnées métriques (échelles graphiques exactes)

# ---- Aides générales --------------------------------------------------------
charger <- function(pkgs) {
  absents <- pkgs[!vapply(pkgs, requireNamespace, logical(1), quietly = TRUE)]
  if (length(absents)) stop("Packages manquants. Installer d'abord : install.packages(c(",
                            paste0('"', absents, '"', collapse = ", "), "))", call. = FALSE)
  invisible(lapply(pkgs, library, character.only = TRUE))
}

dossier <- function(phase) {
  d <- file.path(RACINE, "Resultat", sprintf("Phase%d", phase))
  dir.create(d, recursive = TRUE, showWarnings = FALSE)
  d
}

# Cherche un fichier d'entrée dans Data/ puis à la racine
entree <- function(fichier, obligatoire = TRUE) {
  p <- file.path(c(file.path(RACINE, "Data"), RACINE), fichier)
  p <- p[file.exists(p)]
  if (length(p)) return(p[1])
  if (obligatoire) stop("Fichier introuvable : ", fichier, " (à placer dans Data/)", call. = FALSE)
  NA_character_
}

# Objet produit par une phase précédente
reprendre <- function(phase, nom) {
  p <- file.path(RACINE, "Resultat", sprintf("Phase%d", phase), paste0(nom, ".rds"))
  if (!file.exists(p)) stop("Exécuter d'abord la phase ", phase, " (manque ", nom, ".rds)", call. = FALSE)
  readRDS(p)
}

garder   <- function(x, phase, nom) saveRDS(x, file.path(dossier(phase), paste0(nom, ".rds")))
exporter <- function(x, phase, nom)
  utils::write.csv(x, file.path(dossier(phase), nom), row.names = FALSE, fileEncoding = "UTF-8", na = "")
graphique <- function(g, phase, nom, l = 8, h = 5)
  ggplot2::ggsave(file.path(dossier(phase), nom), g, width = l, height = h, dpi = 200, bg = "white")
lire_csv_phase <- function(phase, nom)
  utils::read.csv(file.path(dossier(phase), nom), fileEncoding = "UTF-8")

controle <- function(condition, message) {
  if (!isTRUE(condition)) stop("ÉCHEC du contrôle : ", message, call. = FALSE)
  cat("[OK]", message, "\n")
}
exiger_colonnes <- function(x, colonnes, nom) {
  manque <- setdiff(colonnes, names(x))
  if (length(manque)) stop("Table « ", nom, " » : colonne(s) absente(s) : ", paste(manque, collapse = ", "), call. = FALSE)
  invisible(TRUE)
}
titre <- function(x) cat("\n", x, "\n")

# Classes de risque selon les seuils du sujet (valeur manquante -> NA, jamais « Faible »)
classer_risque <- function(h)
  cut(h, c(-Inf, SEUIL_MODERE_CM, SEUIL_FORT_CM, Inf), c("Faible", "Modéré", "Fort"))
classer_accessibilite <- function(d)
  factor(ifelse(d < 2, "Proche", "Éloigné"), levels = c("Proche", "Éloigné"))

# ---- Exécution d'une phase avec journal de console --------------------------
# on.exit n'existant pas au niveau d'un script, chaque phase est encadrée par executer(),
# qui ferme le journal même en cas d'erreur.
executer <- function(phase, code) {
  con <- file(file.path(dossier(phase), "console.txt"), open = "wt", encoding = "UTF-8")
  sink(con, split = TRUE)
  on.exit({ sink(); close(con) })
  force(code)
  cat("\nPhase", phase, "terminée.\n")
}

# ---- Fonds géographiques (Shapefiles du Sénégal et de Thiès dans Data/) -----
# Reconnaissance par le nom de fichier : « senegal » / « sen… » et « thies ».
fonds_shp <- function() {
  f <- list.files(file.path(RACINE, "Data"), pattern = "\\.shp$", recursive = TRUE,
                  full.names = TRUE, ignore.case = TRUE)
  n <- tolower(basename(f))
  esn <- grepl("s.n.gal|^sen", n); eth <- grepl("thi.s", n)
  list(thies = f[eth], senegal = f[esn & !eth], tous = f)
}

# Colonne de nom d'entité la plus précise disponible (GADM, ANSD, OSM…)
nom_entite <- function(x) {
  pref <- c("NAME_3", "NAME_2", "NAME_1", "NAME_0", "ADM3_FR", "ADM2_FR", "ADM1_FR", "ADM0_FR",
            "NOM", "NAME", "COMMUNE", "DEPARTEMEN", "DEPARTMENT", "REGION", "ADM1_EN", "ADM0_EN")
  col <- names(x)[match(pref, toupper(names(x)))]
  col <- col[!is.na(col)]
  if (length(col)) as.character(x[[col[1]]]) else rep(NA_character_, nrow(x))
}

# Lecture sécurisée d'un Shapefile : .prj contrôlé, dimension Z retirée, géométrie réparée, reprojection
lire_fond <- function(chemin, crs = CRS_GEO) {
  x <- sf::st_read(chemin, quiet = TRUE, options = "ENCODING=UTF-8")
  if (is.na(sf::st_crs(x))) {
    bb <- sf::st_bbox(x)
    if (bb[["xmin"]] >= -20 && bb[["xmax"]] <= -10 && bb[["ymin"]] >= 10 && bb[["ymax"]] <= 20) {
      warning(basename(chemin), " : .prj absent, coordonnées en degrés détectées, WGS 84 supposé.", call. = FALSE)
      sf::st_crs(x) <- CRS_GEO
    } else stop(basename(chemin), " : système de coordonnées inconnu (.prj manquant).", call. = FALSE)
  }
  x <- sf::st_make_valid(sf::st_zm(x))
  sf::st_transform(x, crs)
}

# Une catégorie (un ou plusieurs fichiers) -> une seule table : nom, source, géométrie
lire_categorie <- function(chemins, crs = CRS_GEO) {
  parties <- lapply(chemins, function(f) {
    x <- lire_fond(f, crs)
    sf::st_sf(nom = nom_entite(x), source = basename(f), geometry = sf::st_geometry(x))
  })
  do.call(rbind, parties)
}

# Ligne de journal de nettoyage (data.frame vide si aucune clé : rbind sans effet)
ligne_journal <- function(table, cle, variable, avant, apres, motif) {
  if (!length(cle)) return(NULL)
  data.frame(table = table, cle = as.character(cle), variable = variable,
             avant = as.character(avant), apres = as.character(apres), motif = motif)
}
