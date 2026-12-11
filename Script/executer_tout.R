# ==============================================================================
# executer_tout.R : lance les phases 1 à 9 dans l'ordre.
# Utilisation : ouvrir le dossier du projet (celui qui contient Script/ et Data/)
# comme dossier de travail, puis  source("Script/executer_tout.R")
# (ou définir la variable d'environnement PROJET_RACINE).
# ==============================================================================
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")

# Vérifie les dépendances (arrêt avec la commande d'installation si l'une manque)
charger(c("dplyr", "tidyr", "ggplot2", "sf", "jsonlite", "readxl", "patchwork"))

PHASES <- c("phase1_importation", "phase2_jointures", "phase3_nettoyage", "phase4_description_cartes",
            "phase5_tests", "phase6_acp", "phase7_synthese", "phase8_cartes", "phase9_analyse_spatiale_web")

for (f in PHASES) {
  cat("\n########", f, "########\n")
  debut <- Sys.time()
  source(file.path(RACINE, "Script", paste0(f, ".R")), local = new.env(), encoding = "UTF-8")
  cat("Durée :", round(as.numeric(difftime(Sys.time(), debut, units = "secs"))), "s\n")
}

if (interactive()) utils::browseURL(normalizePath(file.path(RACINE, "web", "index.html")))
