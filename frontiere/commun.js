// Ce que la carte et le flux de La Frontiere partagent : langue, libelles de
// source, chargement, dates, petites fabriques de DOM.
//
// Ces modules servent deux pages : /frontiere/ (fr) et /en/frontier/ (en).
// La langue se lit sur <html lang>, jamais sur l'URL : une page deplacee
// continue d'afficher la bonne langue.
export const LANG = document.documentElement.lang === "en" ? "en" : "fr";
export const LOCALE = LANG === "en" ? "en-CA" : "fr-CA";

// Les donnees vivent sous /frontiere/ quelle que soit la page qui les lit :
// chemin absolu obligatoire, sinon la page anglaise irait chercher
// /en/frontier/data/flux.json, qui n'existe pas.
export const BASE_DONNEES = "/frontiere/data/";

// Le champ `source` des entrees vient de pipeline/sources.yaml, redige en
// francais sans accents. Rendu tel quel, il affichait « Banque centrale
// europeenne » sur la page francaise et du francais sur la page anglaise. Les
// cles sont les libelles exacts du pipeline ; tout libelle absent de la table
// sort inchange, ce qui couvre les noms propres (arXiv, VoxEU) et les titres
// de revue qu'une entree porte parfois a la place de sa source.
const SOURCES_PAR_LANGUE = {
  fr: {
    "arXiv cs.LG / cs.CL / stat.ML (filtre economie)":
      "arXiv cs.LG / cs.CL / stat.ML (filtre économie)",
    "Fonds monetaire international (FMI), working papers":
      "Fonds monétaire international (FMI), working papers",
    "Reserve federale americaine (Fed), working papers":
      "Réserve fédérale américaine (Fed), working papers",
    "Banque centrale europeenne (BCE), working papers":
      "Banque centrale européenne (BCE), working papers",
  },
  en: {
    "arXiv cs.LG / cs.CL / stat.ML (filtre economie)":
      "arXiv cs.LG / cs.CL / stat.ML (economics filter)",
    "NBER, nouveaux working papers": "NBER, new working papers",
    "American Economic Association, revues":
      "American Economic Association, journals",
    "Fonds monetaire international (FMI), working papers":
      "International Monetary Fund (IMF), working papers",
    "Banque du Canada, publications": "Bank of Canada, publications",
    "Banque du Canada, notes analytiques du personnel":
      "Bank of Canada, staff analytical notes",
    "Reserve federale americaine (Fed), working papers":
      "U.S. Federal Reserve (Fed), working papers",
    "Banque centrale europeenne (BCE), working papers":
      "European Central Bank (ECB), working papers",
    "Commits sur awesome-ai-for-economists":
      "Commits on awesome-ai-for-economists",
  },
};

export function nomSource(source) {
  return SOURCES_PAR_LANGUE[LANG][source] || source;
}

// Second filet, apres celui de la collecte (pipeline/collect.py,
// lien_publiable) : les items deja publies dans flux.json ont ete collectes
// avant que ce filtre existe, et les archives ne sont jamais recollectees.
// Un href `javascript:` s'execute au clic ; renvoyer null fait afficher le
// titre sans lien plutot que d'armer le clic.
export function lienSur(url) {
  if (typeof url !== "string") return null;
  try {
    const analysee = new URL(url, window.location.href);
    return analysee.protocol === "http:" || analysee.protocol === "https:"
      ? url
      : null;
  } catch (erreur) {
    return null;
  }
}

export async function chargerJSON(chemin) {
  try {
    const reponse = await fetch(chemin, { cache: "no-store" });
    if (!reponse.ok) return null;
    return await reponse.json();
  } catch (erreur) {
    return null;
  }
}

function dateLocale(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formaterDate(iso, options) {
  if (!iso) return "";
  const d = dateLocale(iso);
  if (!d) return iso;
  return d.toLocaleDateString(
    LOCALE, options || { year: "numeric", month: "long", day: "numeric" },
  );
}

// « 2026-12 » devient « décembre 2026 ».
export function nomMois(mois) {
  return formaterDate(`${mois}-01`, { year: "numeric", month: "long" });
}

export function debutDeSemaine(iso) {
  const d = iso ? dateLocale(iso) : null;
  if (!d) return null;
  const decalage = (d.getDay() + 6) % 7; // lundi = debut de semaine
  d.setDate(d.getDate() - decalage);
  return d.toLocaleDateString(
    LOCALE, { year: "numeric", month: "long", day: "numeric" },
  );
}

export function nombre(n) {
  return n.toLocaleString(LOCALE);
}

export function part(n, total) {
  return (total ? n / total : 0).toLocaleString(LOCALE, {
    style: "percent",
    maximumFractionDigits: n / total < 0.1 ? 1 : 0,
  });
}

// Recherche insensible a la casse et aux accents : « economie » doit trouver
// « économie », un clavier anglais n'a pas a etre un obstacle.
export function normaliser(texte) {
  return (texte || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// Les titres d'arXiv gardent leurs balises de mathematiques (« Fixed-$T$ »)
// et certains noms leurs accolades LaTeX (« D{í}az »).
export function titreLisible(titre) {
  return (titre || "").replace(/\$([^$]+)\$/g, "$1");
}

export function auteursLisibles(auteurs) {
  return (auteurs || "").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
}

// Toujours textContent : les titres viennent de flux externes, jamais de HTML.
export function el(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  return element;
}

export function lienExterne(url, texte, classe) {
  const lien = el("a", classe, texte);
  lien.href = url;
  lien.target = "_blank";
  lien.rel = "noopener";
  return lien;
}

export function bouton(texte, classe, action) {
  const element = el("button", classe, texte);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
}
