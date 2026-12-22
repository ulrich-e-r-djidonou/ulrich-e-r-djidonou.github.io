// Outils de lecture de La Frontiere : textes voisins, citations BibTeX, liste
// de lecture. Rien ici ne touche au DOM.
import { auteursLisibles } from "./commun.js";

// --- Textes voisins ------------------------------------------------------
//
// Similarite cosinus entre vecteurs TF-IDF, calculee sur le titre et les
// textes anglais, presents sur presque toutes les entrees et plus proches du
// vocabulaire des resumes d'origine. Sous le plancher, aucun voisin n'est
// propose : sur la selection du 21 dec. 2026, les rapprochements sous 0,2
// reliaient surtout des articles qui n'ont en commun que des mots de methode.
const PLANCHER_VOISIN = 0.2;
const VOISINS_MAX = 2;

const MOTS_VIDES = new Set((
  "the and for with from that this these those are our can which using use used "
  + "based than between into through via while not more most both how when "
  + "where what has have had was were may also across under over within without "
  + "their its new study paper article authors research results show shows "
  + "propose proposes approach method methods model models data"
).split(" "));

function racine(mot) {
  const fin = ["ations", "ation", "ments", "ment", "ings", "ing", "ies", "es", "ed", "ly", "s"]
    .find((f) => mot.endsWith(f) && mot.length - f.length >= 4);
  return fin ? mot.slice(0, -fin.length) : mot;
}

function compterMots(entree) {
  const comptes = new Map();
  const ajouter = (texte, poids) => {
    ((texte || "").toLowerCase().match(/[a-z][a-z-]{2,}/g) || []).forEach((mot) => {
      if (MOTS_VIDES.has(mot)) return;
      const cle = racine(mot);
      comptes.set(cle, (comptes.get(cle) || 0) + poids);
    });
  };
  ajouter(entree.titre, 3);
  ajouter(entree.resume_en, 1);
  ajouter(entree.angle_eco_en, 1);
  return comptes;
}

export function calculerVoisins(entrees) {
  const comptes = entrees.map(compterMots);
  const frequence = new Map();
  comptes.forEach((c) => c.forEach((_, mot) => {
    frequence.set(mot, (frequence.get(mot) || 0) + 1);
  }));
  const vecteurs = comptes.map((c) => {
    const vecteur = new Map();
    let norme = 0;
    c.forEach((n, mot) => {
      const df = frequence.get(mot);
      if (df < 2) return;
      const poids = (1 + Math.log(n)) * Math.log(entrees.length / df);
      vecteur.set(mot, poids);
      norme += poids * poids;
    });
    norme = Math.sqrt(norme) || 1;
    vecteur.forEach((poids, mot) => vecteur.set(mot, poids / norme));
    return vecteur;
  });

  const voisins = new Map();
  vecteurs.forEach((a, i) => {
    const proches = [];
    vecteurs.forEach((b, j) => {
      if (i === j) return;
      let somme = 0;
      a.forEach((poids, mot) => { somme += poids * (b.get(mot) || 0); });
      if (somme >= PLANCHER_VOISIN) proches.push([somme, entrees[j]]);
    });
    proches.sort((x, y) => y[0] - x[0]);
    voisins.set(entrees[i].id, proches.slice(0, VOISINS_MAX).map(([, e]) => e));
  });
  return voisins;
}

// --- Citations BibTeX ----------------------------------------------------
//
// Seuls les champs que le flux connait sont ecrits. L'annee est celle de la
// date de publication relevee par la collecte : pour un preprint, c'est la
// version diffusee, pas une eventuelle parution en revue.
const INSTITUTIONS = [
  [/nber\.org\/papers\/(w\d+)/, "National Bureau of Economic Research"],
  [/10\.5089\//, "International Monetary Fund"],
  [/ecb\.europa\.eu/, "European Central Bank"],
  [/federalreserve\.gov/, "Board of Governors of the Federal Reserve System"],
  [/bankofcanada\.ca/, "Bank of Canada"],
];

const SPECIAUX_LATEX = {
  "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}",
  // Une accolade isolee dans un titre desequilibrerait toute la reference.
  "{": "", "}": "",
};

// Les titres d'arXiv contiennent des formules (« Fixed-$T$ ») : elles passent
// telles quelles, tout le reste est echappe, barre oblique inverse comprise.
function echapperBibtex(texte) {
  return texte.split(/(\$[^${}]+\$)/).map((morceau, i) => (i % 2 ? morceau
    : morceau.replace(/[\\{}&%#_$~^]/g, (c) => SPECIAUX_LATEX[c] ?? `\\${c}`))).join("");
}

function cleBibtex(entree) {
  const auteurs = auteursLisibles(entree.auteurs);
  const simple = (mot) => (mot || "")
    .normalize("NFD").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
  const nom = simple(auteurs.split(", ")[0].split(" ").pop()) || "anonyme";
  const annee = (entree.date_publication || "").slice(0, 4);
  const premier = entree.titre.split(/[\s:,-]+/)
    .map(simple).find((mot) => mot.length > 3) || "texte";
  return `${nom}${annee}${premier}`;
}

export function versBibtex(entree) {
  const url = entree.url || "";
  const champs = [["title", `{${echapperBibtex(entree.titre)}}`]];
  const auteurs = auteursLisibles(entree.auteurs);
  if (auteurs) champs.push(["author", echapperBibtex(auteurs.split(", ").join(" and "))]);
  if (entree.date_publication) champs.push(["year", entree.date_publication.slice(0, 4)]);

  let genre = "misc";
  const arxiv = url.match(/arxiv\.org\/abs\/([^?#]+)/);
  const doi = url.match(/doi\.org\/(.+)$/);
  const institution = INSTITUTIONS.find(([motif]) => motif.test(url));
  if (arxiv) {
    champs.push(["eprint", arxiv[1]], ["archivePrefix", "arXiv"]);
  } else if (institution) {
    genre = "techreport";
    champs.push(["institution", institution[1]]);
    const numero = url.match(institution[0]);
    if (numero && numero[1]) champs.push(["number", numero[1]]);
  } else if (doi && /10\.1257\//.test(url)) {
    genre = "article";
    champs.push(["journal", entree.source]);
  } else if (/cepr\.org\/voxeu/.test(url)) {
    champs.push(["howpublished", "VoxEU, CEPR"]);
  }
  if (doi) champs.push(["doi", doi[1]]);
  champs.push(["url", url]);

  const corps = champs.map(([nom, valeur]) => `  ${nom} = {${valeur}}`).join(",\n");
  return `@${genre}{${cleBibtex(entree)},\n${corps}\n}`;
}

// --- Liste de lecture ----------------------------------------------------
//
// Conservee dans le navigateur du lecteur, nulle part ailleurs. L'entree est
// gardee entiere : elle doit rester lisible apres sa sortie de la fenetre de
// quatre-vingt-dix jours.
const CLE_LISTE = "frontiere-liste";

export function lireListe() {
  try {
    const liste = JSON.parse(window.localStorage.getItem(CLE_LISTE));
    return Array.isArray(liste) ? liste.filter((e) => e && e.id && e.titre) : [];
  } catch (erreur) {
    return [];
  }
}

// Renvoie faux quand le navigateur refuse l'ecriture (navigation privee,
// stockage plein) : la page doit pouvoir le dire au lieu de faire semblant.
export function ecrireListe(liste) {
  try {
    window.localStorage.setItem(CLE_LISTE, JSON.stringify(liste));
    return true;
  } catch (erreur) {
    return false;
  }
}

export function telecharger(nom, contenu) {
  const adresse = URL.createObjectURL(new Blob([contenu], { type: "text/plain;charset=utf-8" }));
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = nom;
  lien.click();
  URL.revokeObjectURL(adresse);
}

