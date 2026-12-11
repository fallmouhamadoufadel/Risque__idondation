# ==============================================================================
# outils_cartes.R : fonctions de cartographie partagées par les phases 8 et 9.
# Une « planche » = carte thématique (titre, légende, échelle graphique, flèche du nord,
# grille UTM, mentions) + graphique de répartition des classes.
# Dépend de : dplyr, ggplot2, sf, patchwork (chargés par la phase appelante) et de 00_config.R.
# ==============================================================================

NOMS_FICHIERS_COMMUNES <- c(Ensemble = "ensemble", Khombole = "khombole", Mbour = "mbour",
                            "Thiès" = "thies", Tivaouane = "tivaouane")

# Fonds de carte disponibles (Shapefiles de Data/shp et Shapefile de Thiès), en UTM 28N
charger_fonds <- function() {
  couches <- list()
  for (n in c("limites", "hydro", "routes", "batiments", "equipements")) {
    f <- file.path(RACINE, "Data", "shp", paste0(n, ".shp"))
    if (file.exists(f)) couches[[n]] <- sf::st_transform(sf::st_zm(sf::st_make_valid(sf::st_read(f, quiet = TRUE))), CRS_PROJETE)
  }
  fth <- fonds_shp()$thies   # limites de Thiès en fond ; le Sénégal entier est hors cadre
  if (length(fth)) couches[["thies"]] <- lire_categorie(fth, CRS_PROJETE)
  couches
}

# Thème catégoriel : la variable existe déjà dans la table
theme_cat <- function(var, titre, couleurs, legende) list(var = var, titre = titre, couleurs = couleurs, legende = legende)

# Thème numérique : renvoie le thème ET la variable découpée en classes (aucun effet de bord)
classes_num <- function(x, bornes, etiquettes = paste(head(bornes, -1), "à", tail(bornes, -1))) {
  cut(x, bornes, etiquettes, include.lowest = TRUE)
}
theme_num <- function(var, titre, etiquettes, legende, palette = "YlOrRd")
  list(var = paste0("cl_", var), titre = titre, legende = legende,
       couleurs = setNames(hcl.colors(length(etiquettes), palette, rev = TRUE), etiquettes))
quintiles <- function(x) {
  b <- unique(round(quantile(x, seq(0, 1, .2), na.rm = TRUE), 2))
  b[1] <- floor(min(x, na.rm = TRUE) * 100) / 100
  b[length(b)] <- ceiling(max(x, na.rm = TRUE) * 100) / 100
  b
}
# Longueur « ronde » de l'échelle graphique (m) : au plus le quart de la largeur de la carte
longueur_echelle <- function(largeur) { p <- c(100, 200, 500, 1000, 2000, 5000, 10000, 20000); max(p[p <= largeur / 4]) }

# Graphique d'accompagnement : effectif et part des zones par classe (mêmes couleurs que la carte)
graphique_repartition <- function(d, couleurs, th) {
  eff <- table(d$v)
  t <- data.frame(classe = factor(names(eff), levels = rev(names(couleurs))), n = as.integer(eff))
  t$etiquette <- sprintf("%d (%.0f %%)", t$n, 100 * t$n / sum(t$n))
  ggplot2::ggplot(t, ggplot2::aes(classe, n, fill = classe)) +
    ggplot2::geom_col(colour = "grey15", linewidth = .3, width = .7) +
    ggplot2::geom_text(ggplot2::aes(label = etiquette), hjust = -.12, size = 3.8) +
    ggplot2::scale_fill_manual(values = couleurs, guide = "none") +
    ggplot2::scale_x_discrete(labels = function(x) vapply(x, function(s) paste(strwrap(s, 22), collapse = "\n"), character(1))) +
    ggplot2::scale_y_continuous(expand = ggplot2::expansion(mult = c(0, .4))) +
    ggplot2::coord_flip() +
    ggplot2::labs(title = "Répartition des zones",
                  subtitle = paste0(th$legende, " — effectif et part (n = ", sum(t$n), ")"),
                  x = NULL, y = "Nombre de zones") +
    ggplot2::theme_bw(base_size = 12) +
    ggplot2::theme(plot.title = ggplot2::element_text(face = "bold", size = 13),
                   plot.subtitle = ggplot2::element_text(size = 9.5, colour = "grey30"),
                   panel.grid.major.y = ggplot2::element_blank(), panel.grid.minor = ggplot2::element_blank(),
                   axis.text.y = ggplot2::element_text(size = 10.5))
}

# Dessine une planche et l'enregistre (PNG 300 dpi) dans Resultat/Images/<thème>/, avec copie dans Resultat/Phase8
# th : thème ; d : points sf (colonnes X, Y en mètres) ; zone : "Ensemble" ou nom de commune
# fichier : chemin de la copie destinée à l'interface web (sous Resultat/Phase8/)
dessiner_planche <- function(th, d, zone, fichier, couches) {
  d$v <- as.character(d[[th$var]])
  d$v[is.na(d$v)] <- "Non renseigné"
  couleurs <- if (any(is.na(d[[th$var]]))) c(th$couleurs, "Non renseigné" = "#000000") else th$couleurs
  d$v <- factor(d$v, levels = names(couleurs))
  formes <- setNames(ifelse(names(couleurs) == "Non renseigné", 4, 21), names(couleurs))
  rx <- range(d$X); ry <- range(d$Y); dx <- diff(rx); dy <- diff(ry); m <- max(dx, dy) * .06
  xlim <- c(rx[1] - m, rx[2] + m * 2.6); ylim <- c(ry[1] - m * 2.6, ry[2] + m)
  W <- diff(xlim); Ht <- diff(ylim); L <- longueur_echelle(W)
  x0 <- xlim[1] + W * .04; y0 <- ylim[1] + Ht * .035; h <- Ht * .012
  nx <- xlim[2] - W * .06; ny <- ylim[2] - Ht * .14
  couleur_fond <- c(limites = "grey30", hydro = "#1f78b4", routes = "#8c6d31", batiments = "grey60",
                    equipements = "#6a3d9a", thies = "#b2182b")
  g <- ggplot2::ggplot()
  for (n in names(couches))
    g <- g + ggplot2::geom_sf(data = couches[[n]], fill = if (n %in% c("thies", "limites")) "#f6f4ee" else NA,
                              inherit.aes = FALSE, colour = couleur_fond[[n]], linewidth = if (n == "thies") .5 else .3)
  g <- g +
    ggplot2::geom_point(data = sf::st_drop_geometry(d), ggplot2::aes(X, Y, fill = v, shape = v),
                        size = if (zone == "Ensemble") 2.6 else 4.2, colour = "grey15", stroke = .5, show.legend = TRUE) +
    ggplot2::scale_fill_manual(values = couleurs, drop = FALSE, name = th$legende) +
    ggplot2::scale_shape_manual(values = formes, drop = FALSE, name = th$legende) +
    ggplot2::guides(fill = ggplot2::guide_legend(nrow = 2, byrow = TRUE, override.aes = list(size = 4.5, shape = unname(formes))),
                    shape = ggplot2::guide_legend(nrow = 2, byrow = TRUE)) +
    # échelle graphique en deux segments
    ggplot2::annotate("rect", xmin = x0, xmax = x0 + L / 2, ymin = y0, ymax = y0 + h, fill = "black", colour = "black") +
    ggplot2::annotate("rect", xmin = x0 + L / 2, xmax = x0 + L, ymin = y0, ymax = y0 + h, fill = "white", colour = "black") +
    ggplot2::annotate("text", x = c(x0, x0 + L / 2, x0 + L), y = y0 + h * 2.4, size = 3.6,
                      label = if (L >= 1000) c("0", L / 2000, paste(L / 1000, "km")) else c("0", L / 2, paste(L, "m"))) +
    # flèche du nord (nord de la grille UTM)
    ggplot2::annotate("polygon", x = c(nx, nx - W * .018, nx), y = c(ny + Ht * .075, ny, ny + Ht * .022), fill = "black", colour = "black") +
    ggplot2::annotate("polygon", x = c(nx, nx + W * .018, nx), y = c(ny + Ht * .075, ny, ny + Ht * .022), fill = "white", colour = "black") +
    ggplot2::annotate("text", x = nx, y = ny + Ht * .105, label = "N", fontface = "bold", size = 6)
  if (zone == "Ensemble") {
    lab <- sf::st_drop_geometry(d) %>% dplyr::group_by(commune) %>%
      dplyr::summarise(X = mean(X), Y = max(Y) + Ht * .018, .groups = "drop")
    g <- g + ggplot2::geom_text(data = lab, ggplot2::aes(X, Y, label = commune), fontface = "bold", size = 4)
  }
  g <- g + ggplot2::coord_sf(crs = sf::st_crs(CRS_PROJETE), datum = sf::st_crs(CRS_PROJETE), xlim = xlim, ylim = ylim, expand = FALSE) +
    ggplot2::labs(x = "Est (m)", y = "Nord (m)") +
    ggplot2::theme_bw(base_size = 12) +
    ggplot2::theme(panel.grid = ggplot2::element_line(colour = "grey90"),
                   panel.border = ggplot2::element_rect(colour = "grey20", linewidth = .8),
                   axis.text.x = ggplot2::element_text(size = 8), axis.text.y = ggplot2::element_text(size = 8, angle = 90, hjust = .5),
                   legend.position = "bottom", legend.key = ggplot2::element_blank(),
                   legend.title = ggplot2::element_text(face = "bold", size = 11), legend.text = ggplot2::element_text(size = 10.5))
  planche <- patchwork::wrap_plots(g, graphique_repartition(d, couleurs, th), widths = c(2.2, 1)) +
    patchwork::plot_annotation(
      title = th$titre,
      subtitle = paste0(if (zone == "Ensemble") "Ensemble des quatre secteurs" else paste("Secteur de", zone), " — ", nrow(d), " zones"),
      caption = paste0("Campagne 2025 · zones figurées par des points · WGS 84 / UTM 28N (EPSG:", CRS_PROJETE, ")\n",
                       "Réalisation R/ggplot2 le ", format(Sys.Date(), "%d/%m/%Y")),
      theme = ggplot2::theme(plot.title = ggplot2::element_text(face = "bold", size = 18),
                             plot.subtitle = ggplot2::element_text(size = 12, colour = "grey25"),
                             plot.caption = ggplot2::element_text(hjust = 0, size = 9, colour = "grey30")))
  image <- sub("/Phase8/", "/Images/", fichier, fixed = TRUE)
  dir.create(dirname(image), recursive = TRUE, showWarnings = FALSE)
  ggplot2::ggsave(image, planche, width = 15, height = 9.5, dpi = 300, bg = "white")
  if (image != fichier) file.copy(image, fichier, overwrite = TRUE)
  invisible(fichier)
}
