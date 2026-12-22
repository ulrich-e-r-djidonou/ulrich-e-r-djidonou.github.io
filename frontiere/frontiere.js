// Page de La Frontiere : signal de la semaine, flux filtrable, archives.
// La carte vit dans carte.js, les outils de lecture dans outils.js.
import {
  BASE_DONNEES, LANG, auteursLisibles, bouton, chargerJSON, debutDeSemaine, el,
  formaterDate, lienExterne, lienSur, nombre, nomMois, nomSource, normaliser,
  titreLisible,
} from "./commun.js";
import { lireTextes, monterCarte, signalerCarteIndisponible } from "./carte.js";
import {
  calculerVoisins, ecrireListe, lireListe, telecharger, versBibtex,
} from "./outils.js";

const NOMS_THEMES = {
  fr: {
    "inference-causale": "Inférence causale",
    "llm": "LLM",
    "prevision": "Prévision",
    "travail-emploi": "Travail et emploi",
    "politique-publique": "Politique publique",
    "outils-recherche": "Outils de recherche",
    "donnees": "Données",
    "macro-finance": "Macro et finance",
  },
  en: {
    "inference-causale": "Causal inference",
    "llm": "LLM",
    "prevision": "Forecasting",
    "travail-emploi": "Labor and employment",
    "politique-publique": "Public policy",
    "outils-recherche": "Research tools",
    "donnees": "Data",
    "macro-finance": "Macro and finance",
  },
}[LANG];

// « Papier » et « Article » ne se distinguaient pas a la lecture. La
// distinction reelle est le statut de publication, elle est maintenant dans
// le libelle et definie dans le bloc methode de la page.
//
// Les cles restent inchangees : elles vivent dans flux.json et dans toutes
// les archives mensuelles, les renommer casserait l'affichage des archives
// et les filtres par type.
const NOMS_TYPES = {
  fr: {
    "papier": "Papier de recherche",
    "outil": "Outil",
    "article": "Article publié",
    "dataset": "Dataset",
    "annonce": "Annonce",
    "cours": "Cours",
  },
  en: {
    "papier": "Research paper",
    "outil": "Tool",
    "article": "Published article",
    "dataset": "Dataset",
    "annonce": "Announcement",
    "cours": "Course",
  },
}[LANG];

// Libelles d'interface. Les fonctions prennent leurs arguments plutot que
// d'assembler des morceaux de phrase cote appelant : l'ordre des mots
// differe d'une langue a l'autre.
const T = {
  fr: {
    dateInconnue: "date inconnue",
    par: (auteurs) => `Par ${auteurs}`,
    pourEconomiste: "Pour l'économiste : ",
    aucuneEntree: "Aucune entrée ne correspond à ces filtres.",
    effacerFiltres: "Effacer les filtres",
    semaineDu: (semaine) => `Semaine du ${semaine}`,
    entrees: (n) => `${nombre(n)} ${n > 1 ? "entrées" : "entrée"}`,
    tout: "Tout",
    selectionPrincipale: "Sélection principale",
    archive: (mois) => `Archive de ${mois}`,
    maListe: "Ma liste de lecture",
    aucuneArchive: "Aucune archive pour l'instant.",
    archiveIndisponible: "Cette archive n'a pas pu être chargée. Réessayez dans un instant.",
    derniereMaj: (date) => `Dernière mise à jour : ${date}`,
    majIndisponible: "Mise à jour indisponible pour le moment.",
    fluxIndisponible: "Le flux n'a pas pu être chargé. Rechargez la page, ou passez par le flux RSS.",
    aucunSignal: "Aucun article ne ressort du lot cette semaine.",
    legendeAucunSignal:
      "Les articles collectés depuis la dernière mise à jour touchent aux "
      + "deux thèmes de la veille, économie et intelligence artificielle, "
      + "trop faiblement pour qu'un seul soit mis en avant. La sélection "
      + "complète reste ci-dessous.",
    score: (e) => (e.nb_eco === undefined
      ? `Score de ${e.score}`
      : `Score de ${e.score} : ${e.nb_eco} en économie × ${e.nb_ia} en IA`),
    citer: "Copier la référence BibTeX",
    citerCourt: "Citer",
    copie: "Référence copiée",
    copieImpossible: "Copie refusée par le navigateur",
    garder: "Garder",
    lireFiche: "Lire le résumé",
    garde: "Dans ma liste",
    garderLong: (titre) => `Garder dans ma liste de lecture : ${titre}`,
    stockageRefuse: "Le navigateur refuse d'enregistrer la liste.",
    voisins: "À lire avec",
    lienPermanent: "Lien direct vers cette fiche",
    listeVide: "Le bouton « Garder » d'une fiche l'ajoute ici.",
    listeCompte: (n) => `${nombre(n)} ${n > 1 ? "textes gardés" : "texte gardé"} dans ce navigateur.`,
    voirListe: "Voir la liste",
    exporter: "Exporter en BibTeX",
    dansArchive: "Aussi dans l'archive",
    dansArchiveDetail: (n, montres) => (n > montres
      ? `${nombre(n)} titres correspondent, voici les ${montres} plus récents.`
      : `${nombre(n)} ${n > 1 ? "titres correspondent" : "titre correspond"}.`),
  },
  en: {
    dateInconnue: "unknown date",
    par: (auteurs) => `By ${auteurs}`,
    pourEconomiste: "For the economist: ",
    aucuneEntree: "No entry matches these filters.",
    effacerFiltres: "Clear filters",
    semaineDu: (semaine) => `Week of ${semaine}`,
    entrees: (n) => `${nombre(n)} ${n > 1 ? "entries" : "entry"}`,
    tout: "All",
    selectionPrincipale: "Main selection",
    archive: (mois) => `Archive, ${mois}`,
    maListe: "My reading list",
    aucuneArchive: "No archive yet.",
    archiveIndisponible: "This archive could not be loaded. Try again in a moment.",
    derniereMaj: (date) => `Last updated: ${date}`,
    majIndisponible: "Update unavailable at the moment.",
    fluxIndisponible: "The feed could not be loaded. Reload the page, or use the RSS feed.",
    aucunSignal: "No article stands out this week.",
    legendeAucunSignal:
      "The articles collected since the last update touch the two themes of "
      + "this monitoring service, economics and artificial intelligence, too "
      + "weakly for a single one to be highlighted. The full selection "
      + "remains below.",
    score: (e) => (e.nb_eco === undefined
      ? `Score of ${e.score}`
      : `Score of ${e.score}: ${e.nb_eco} in economics × ${e.nb_ia} in AI`),
    citer: "Copy the BibTeX reference",
    citerCourt: "Cite",
    copie: "Reference copied",
    copieImpossible: "The browser refused to copy",
    garder: "Save",
    lireFiche: "Read the summary",
    garde: "In my list",
    garderLong: (titre) => `Save to my reading list: ${titre}`,
    stockageRefuse: "The browser refuses to store the list.",
    voisins: "Read alongside",
    lienPermanent: "Direct link to this entry",
    listeVide: "The “Save” button on an entry adds it here.",
    listeCompte: (n) => `${nombre(n)} ${n > 1 ? "texts" : "text"} saved in this browser.`,
    voirListe: "View the list",
    exporter: "Export as BibTeX",
    dansArchive: "Also in the archive",
    dansArchiveDetail: (n, montres) => (n > montres
      ? `${nombre(n)} titles match, here are the ${montres} most recent.`
      : `${nombre(n)} ${n > 1 ? "titles match" : "title matches"}.`),
  },
}[LANG];

const RECHERCHE_ARCHIVE_MIN = 3;
const RECHERCHE_ARCHIVE_MAX = 12;

const etat = {
  // Quel jeu d'entrees est affiche : la selection, une archive, ou la liste.
  vue: "selection",
  flux: [],
  selection: [],
  themeActif: null,
  typeActif: null,
  recherche: "",
  titresSeuls: false,
  voisins: new Map(),
  corpus: [],
  liste: lireListe(),
};

const id = (nom) => document.getElementById(nom);

// Resume et angle economique : la version anglaise est servie quand le
// pipeline l'a produite, sinon la version francaise prend le relais. Une
// carte sans texte serait pire qu'une carte dans l'autre langue.
function texteBilingue(entree, champFr, champEn) {
  if (LANG === "fr") return { texte: entree[champFr], repli: false };
  // Repli marque lang="fr" par l'appelant : sans cela, un lecteur d'ecran
  // prononce du francais avec une voix anglaise, et un moteur l'indexe comme
  // de l'anglais.
  return entree[champEn]
    ? { texte: entree[champEn], repli: false }
    : { texte: entree[champFr], repli: true };
}

function paragrapheResume(entree) {
  const { texte, repli } = texteBilingue(entree, "resume_fr", "resume_en");
  if (!texte) return null;
  const p = el("p", "entree-resume", texte);
  if (repli) p.lang = "fr";
  return p;
}

function paragrapheAngle(entree) {
  const { texte, repli } = texteBilingue(entree, "angle_eco", "angle_eco_en");
  if (!texte) return null;
  // Le prefixe reste dans la langue de la page : seul le texte repris du
  // francais porte lang="fr".
  const p = el("p", "angle-eco");
  p.append(el("strong", null, T.pourEconomiste));
  const corps = el("span", null, texte);
  if (repli) corps.lang = "fr";
  p.append(corps);
  return p;
}

function titreLie(entree) {
  const url = lienSur(entree.url);
  const titre = titreLisible(entree.titre);
  return url ? lienExterne(url, titre) : document.createTextNode(titre);
}

function lienFiche(entree, texte) {
  const lien = el("a", null, texte);
  lien.href = `#${encodeURIComponent(entree.id)}`;
  return lien;
}

// --- Fiches ----------------------------------------------------------------

function boutonCiter(entree) {
  const element = bouton(T.citerCourt, "lien-bouton", async () => {
    let retour = T.copie;
    try {
      await navigator.clipboard.writeText(versBibtex(entree));
    } catch (erreur) {
      retour = T.copieImpossible;
    }
    element.textContent = retour;
    window.setTimeout(() => { element.textContent = T.citerCourt; }, 2500);
  });
  element.title = T.citer;
  return element;
}

function estGardee(entree) {
  return etat.liste.some((e) => e.id === entree.id);
}

function boutonGarder(entree) {
  const element = bouton("", "lien-bouton", () => {
    const liste = estGardee(entree)
      ? etat.liste.filter((e) => e.id !== entree.id)
      : [...etat.liste, entree];
    if (!ecrireListe(liste)) {
      element.textContent = T.stockageRefuse;
      return;
    }
    etat.liste = liste;
    marquer();
    rendreListe();
    if (etat.vue === "liste") {
      etat.flux = trierParDate(liste);
      rendreFiltres();
      rendreFlux();
    }
  });
  function marquer() {
    const gardee = estGardee(entree);
    element.textContent = gardee ? T.garde : T.garder;
    element.setAttribute("aria-pressed", String(gardee));
    element.setAttribute("aria-label", T.garderLong(titreLisible(entree.titre)));
  }
  marquer();
  return element;
}

function creerFiche(entree) {
  const fiche = el("article", "entree");
  fiche.id = entree.id;

  const marge = el("div", "entree-marge");
  const date = lienFiche(entree, formaterDate(entree.date_publication));
  date.className = "entree-date";
  date.title = T.lienPermanent;
  marge.append(
    date,
    el("span", null, NOMS_TYPES[entree.type] || entree.type),
    el("span", null, nomSource(entree.source)),
  );
  fiche.append(marge);

  const corps = el("div", "entree-corps");
  const titre = el("h4");
  titre.append(titreLie(entree));
  corps.append(titre);

  // Nom des auteurs affiche des que le champ est fourni (chaine, ex.
  // "Prenom Nom, Prenom Nom") : evite qu'on croie Ulrich Djidonou auteur
  // de l'article relaye.
  const auteurs = auteursLisibles(entree.auteurs);
  if (auteurs) corps.append(el("p", "entree-auteurs", T.par(auteurs)));

  if (!etat.titresSeuls) {
    [paragrapheResume(entree), paragrapheAngle(entree)]
      .filter(Boolean).forEach((p) => corps.append(p));

    const voisins = etat.vue === "selection" ? etat.voisins.get(entree.id) || [] : [];
    if (voisins.length) {
      const bloc = el("div", "entree-voisins");
      bloc.append(el("strong", null, T.voisins));
      const liste = el("ul");
      voisins.forEach((voisin) => {
        const item = el("li");
        item.append(lienFiche(voisin, titreLisible(voisin.titre)));
        liste.append(item);
      });
      bloc.append(liste);
      corps.append(bloc);
    }

    const pied = el("div", "entree-pied");
    pied.append(el(
      "span", null,
      [(entree.themes || []).map((t) => NOMS_THEMES[t] || t).join(", "), T.score(entree)]
        .filter(Boolean).join(". "),
    ));
    const actions = el("span", "entree-actions");
    actions.append(boutonGarder(entree), boutonCiter(entree));
    pied.append(actions);
    corps.append(pied);
  }

  fiche.append(corps);
  return fiche;
}

// --- Filtres ---------------------------------------------------------------

function correspond(entree, { sansTheme, sansType } = {}) {
  if (!sansTheme && etat.themeActif && !(entree.themes || []).includes(etat.themeActif)) return false;
  if (!sansType && etat.typeActif && entree.type !== etat.typeActif) return false;
  const q = normaliser(etat.recherche.trim());
  if (!q) return true;
  return normaliser([
    entree.titre, entree.auteurs, entree.resume_fr, entree.resume_en,
    entree.angle_eco, entree.angle_eco_en,
  ].join(" ")).includes(q);
}

function filtreActif() {
  return Boolean(etat.themeActif || etat.typeActif || etat.recherche.trim());
}

function effacerFiltres() {
  etat.themeActif = null;
  etat.typeActif = null;
  etat.recherche = "";
  id("recherche").value = "";
}

function apresFiltre() {
  rendreFiltres();
  rendreFlux();
  ecrireAdresse();
}

// Les barres sont a la fois la repartition thematique et le filtre : elles
// remplacent un graphique et une rangee de puces qui portaient les memes huit
// noms. Chaque compte tient compte des autres filtres, il annonce donc
// exactement ce que le clic affichera.
function rendreFiltres() {
  const themes = Object.keys(NOMS_THEMES)
    .map((theme) => [theme, etat.flux.filter((e) => (e.themes || []).includes(theme)).length])
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1]);
  const vivier = etat.flux.filter((e) => correspond(e, { sansTheme: true }));
  const max = Math.max(1, ...themes.map(([, total]) => total));

  const lignes = [[null, vivier.length], ...themes.map(([theme]) => [
    theme, vivier.filter((e) => (e.themes || []).includes(theme)).length,
  ])].map(([theme, n]) => {
    const element = bouton("", "filtre-theme", () => {
      etat.themeActif = theme;
      apresFiltre();
      const actif = id("filtre-themes").querySelector('[aria-pressed="true"]');
      if (actif) actif.focus({ preventScroll: true });
    });
    element.setAttribute("aria-pressed", String(etat.themeActif === theme));
    element.append(
      el("span", "filtre-theme-nom", theme ? NOMS_THEMES[theme] : T.tout),
      el("span", "filtre-theme-compte", nombre(n)),
    );
    if (theme) {
      const piste = el("span", "filtre-theme-piste");
      const barre = el("span", "filtre-theme-barre");
      barre.style.width = `${(n / max) * 100}%`;
      piste.append(barre);
      element.append(piste);
    }
    return element;
  });
  id("filtre-themes").replaceChildren(...lignes);

  const types = [...new Set(etat.flux.map((e) => e.type))].sort();
  id("filtre-types").replaceChildren(...[null, ...types].map((type) => {
    const puce = bouton(type ? NOMS_TYPES[type] || type : T.tout, "chip", () => {
      etat.typeActif = type;
      apresFiltre();
      id("filtre-types").querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    puce.setAttribute("aria-pressed", String(etat.typeActif === type));
    return puce;
  }));
}

function rendreListe() {
  const n = etat.liste.length;
  id("liste-compte").textContent = n ? T.listeCompte(n) : T.listeVide;
  const actions = id("liste-actions");
  actions.replaceChildren();
  if (!n) return;
  actions.append(
    bouton(T.voirListe, "lien-bouton", () => {
      afficherJeu("liste", trierParDate(etat.liste), T.maListe);
      id("flux-titre").scrollIntoView();
    }),
    bouton(T.exporter, "lien-bouton", () => {
      telecharger("la-frontiere.bib", `${etat.liste.map(versBibtex).join("\n\n")}\n`);
    }),
  );
}

// --- Flux ------------------------------------------------------------------

function trierParDate(entrees) {
  return [...entrees].sort(
    (a, b) => (b.date_publication || "").localeCompare(a.date_publication || ""),
  );
}

function grouperParSemaine(entrees) {
  // Conserve l'ordre d'arrivee des entrees, deja triees par le pipeline :
  // le premier groupe produit est donc bien le plus recent.
  const groupes = [];
  entrees.forEach((entree) => {
    const semaine = debutDeSemaine(entree.date_publication) || T.dateInconnue;
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.semaine === semaine) dernier.entrees.push(entree);
    else groupes.push({ semaine, entrees: [entree] });
  });
  return groupes;
}

function rendreFlux() {
  const conteneur = id("liste-flux");
  const entrees = etat.flux.filter((e) => correspond(e));
  conteneur.classList.toggle("titres-seuls", etat.titresSeuls);
  conteneur.replaceChildren();
  id("flux-compte").textContent = T.entrees(entrees.length);

  if (!entrees.length) {
    const vide = el("p", "frontiere-vide", etat.vue === "liste" && !etat.liste.length
      ? T.listeVide : T.aucuneEntree);
    if (filtreActif()) {
      vide.append(" ", bouton(T.effacerFiltres, "lien-bouton", () => {
        effacerFiltres();
        apresFiltre();
        id("recherche").focus();
      }));
    }
    conteneur.append(vide);
  }

  // La semaine la plus recente reste deroulee ; les precedentes sont
  // repliees, sans quoi la selection du jour se noie dans un mur de fiches.
  //
  // « La plus recente » se lit comme le premier groupe rencontre, jamais
  // comme une date en dur : le flux est regenere trois fois par semaine, une
  // date figee serait fausse des la mise a jour suivante. Un filtre ou la vue
  // en titres deroulent tout : une recherche ne doit pas renvoyer des blocs
  // fermes, et la vue en titres n'a d'interet que d'un seul tenant.
  const toutOuvrir = filtreActif() || etat.titresSeuls || etat.vue === "liste";
  grouperParSemaine(entrees).forEach((groupe, rang) => {
    const bloc = el("details", "semaine");
    bloc.open = rang === 0 || toutOuvrir;
    const resume = el("summary");
    resume.append(
      el("h3", "semaine-titre", T.semaineDu(groupe.semaine)),
      el("span", "semaine-compte", T.entrees(groupe.entrees.length)),
    );
    bloc.append(resume, ...groupe.entrees.map(creerFiche));
    conteneur.append(bloc);
  });

  rendreRechercheArchive();
}

// La recherche porte aussi sur les titres des textes restes sous le seuil :
// carte.json les contient deja tous, autant qu'ils se retrouvent.
function rendreRechercheArchive() {
  const zone = id("recherche-archive");
  zone.replaceChildren();
  const q = normaliser(etat.recherche.trim());
  if (etat.vue !== "selection" || q.length < RECHERCHE_ARCHIVE_MIN) return;
  const trouves = etat.corpus.filter((t) => !t.id && normaliser(t.titre).includes(q)).reverse();
  if (!trouves.length) return;
  const montres = trouves.slice(0, RECHERCHE_ARCHIVE_MAX);
  const liste = el("ul", "archive-trouvailles");
  montres.forEach((texte) => {
    const item = el("li");
    const url = lienSur(texte.url);
    item.append(
      url ? lienExterne(url, texte.titre) : texte.titre,
      el("span", null, `${texte.source}, ${formaterDate(texte.date)}`),
    );
    liste.append(item);
  });
  zone.append(
    el("h3", "semaine-titre", T.dansArchive),
    el("p", null, T.dansArchiveDetail(trouves.length, montres.length)),
    liste,
  );
}

function afficherJeu(vue, entrees, titre) {
  etat.vue = vue;
  etat.flux = entrees;
  effacerFiltres();
  id("flux-titre").textContent = titre;
  id("flux-regle").hidden = vue !== "selection";
  id("retour-selection").hidden = vue === "selection";
  apresFiltre();
}

// --- Adresse ---------------------------------------------------------------

// Les filtres vivent dans l'adresse : une vue filtree se partage et survit a
// un rechargement. L'ancre designe une fiche.
function ecrireAdresse() {
  const parametres = new URLSearchParams();
  if (etat.vue === "selection") {
    if (etat.themeActif) parametres.set("theme", etat.themeActif);
    if (etat.typeActif) parametres.set("type", etat.typeActif);
    if (etat.recherche.trim()) parametres.set("q", etat.recherche.trim());
  }
  const requete = parametres.toString();
  window.history.replaceState(
    null, "", `${window.location.pathname}${requete ? `?${requete}` : ""}`,
  );
}

function lireAdresse() {
  const parametres = new URLSearchParams(window.location.search);
  const theme = parametres.get("theme");
  const type = parametres.get("type");
  if (theme && NOMS_THEMES[theme]) etat.themeActif = theme;
  if (type && NOMS_TYPES[type]) etat.typeActif = type;
  etat.recherche = (parametres.get("q") || "").slice(0, 200);
  id("recherche").value = etat.recherche;
}

// Une fiche visee peut etre dans une semaine repliee, masquee par un filtre,
// ou absente parce qu'une archive est affichee : la rendre visible d'abord.
function viserFiche({ arrivee = false } = {}) {
  let cible;
  try {
    cible = decodeURIComponent(window.location.hash.slice(1));
  } catch (erreur) {
    return;
  }
  if (!cible) return;
  if (!id(cible) && etat.selection.some((e) => e.id === cible)) {
    const { hash } = window.location;
    afficherJeu("selection", etat.selection, T.selectionPrincipale);
    window.history.replaceState(null, "", hash);
  }
  const fiche = id(cible);
  if (!fiche || !fiche.classList.contains("entree")) return;
  document.querySelectorAll(".entree.visee").forEach((e) => e.classList.remove("visee"));
  fiche.classList.add("visee");
  fiche.closest("details").open = true;
  // A l'arrivee par un lien direct, aller droit a la fiche : defiler toute la
  // page depuis le haut n'apprend rien au lecteur.
  fiche.scrollIntoView({ behavior: arrivee ? "instant" : "auto" });
  const lien = fiche.querySelector("h4 a");
  if (lien) lien.focus({ preventScroll: true });
}

// --- Signal ----------------------------------------------------------------

// Prend la selection principale en argument plutot que etat.flux : celui-ci
// porte le jeu affiche, archive comprise, et une archive n'a jamais de
// signal. Sans cet argument, un futur appel depuis une vue d'archive
// afficherait « aucun article ne ressort cette semaine » a tort.
function rendreSignal(fluxPrincipal) {
  const section = id("signal-semaine");
  // Flux vide : la page entiere est vide, la section n'a rien a dire.
  if (!fluxPrincipal.length) return;
  const signal = fluxPrincipal.find((e) => e.signal);
  const titre = id("signal-titre");
  const meta = id("signal-meta");
  const texte = id("signal-texte");
  if (signal) {
    titre.replaceChildren(titreLie(signal));
    const auteurs = auteursLisibles(signal.auteurs);
    meta.replaceChildren(
      ...(auteurs ? [el("span", null, T.par(auteurs))] : []),
      el("span", null, `${nomSource(signal.source)}, ${formaterDate(signal.date_publication)}`),
      el("span", null, T.score(signal)),
      lienFiche(signal, T.lireFiche),
    );
    // L'angle seul : le resume complet est dans la fiche, en tete du flux
    // juste au-dessous, le repeter ferait lire deux fois le meme texte.
    texte.replaceChildren(
      ...[paragrapheAngle(signal) || paragrapheResume(signal)].filter(Boolean),
    );
  } else {
    // Flux garni sans signal : le pipeline a juge que rien n'atteignait le
    // seuil (pipeline/publish.py, SEUIL_SIGNAL). Le dire est plus honnete que
    // de masquer la section, qui laisserait croire a une panne.
    titre.textContent = T.aucunSignal;
    meta.replaceChildren();
    texte.replaceChildren(el("p", null, T.legendeAucunSignal));
  }
  section.hidden = false;
}

// --- Archives ----------------------------------------------------------------

function rendreArchives(meta) {
  const conteneur = id("liste-archives");
  const mois = [...((meta && meta.mois_archives) || [])].sort().reverse();
  if (!mois.length) {
    conteneur.replaceChildren(el("p", "frontiere-vide", T.aucuneArchive));
    return;
  }
  const comptes = (meta && meta.compte_par_archive) || {};
  conteneur.replaceChildren(...mois.map((m) => {
    const element = bouton(nomMois(m), "archive-mois", async () => {
      const archive = await chargerJSON(`${BASE_DONNEES}archives/${m}.json`);
      const message = id("archives-message");
      message.textContent = archive ? "" : T.archiveIndisponible;
      if (!archive) return;
      afficherJeu("archive", archive, T.archive(nomMois(m)));
      id("flux-titre").scrollIntoView();
    });
    // Le compte vient de meta.json quand il y est. Les meta generees avant
    // le 2026-08-12 ne le portent pas : le bouton retombe alors sur le seul
    // mois, plutot que d'afficher un nombre invente.
    if (comptes[m]) element.append(el("span", null, T.entrees(comptes[m])));
    return element;
  }));
}

// --- Depart ------------------------------------------------------------------

async function demarrer() {
  const carteEnCours = chargerJSON(`${BASE_DONNEES}carte.json`);
  const [flux, meta] = await Promise.all([
    chargerJSON(`${BASE_DONNEES}flux.json`),
    chargerJSON(`${BASE_DONNEES}meta.json`),
  ]);

  id("derniere-maj").textContent = meta && meta.derniere_mise_a_jour
    ? T.derniereMaj(formaterDate(meta.derniere_mise_a_jour))
    : T.majIndisponible;

  etat.selection = flux || [];
  etat.flux = etat.selection;
  etat.voisins = calculerVoisins(etat.selection);
  rendreSignal(etat.selection);
  rendreArchives(meta);
  rendreListe();
  if (flux) {
    lireAdresse();
    rendreFiltres();
    rendreFlux();
  } else {
    id("liste-flux").replaceChildren(el("p", "frontiere-vide", T.fluxIndisponible));
  }

  id("recherche").addEventListener("input", (evt) => {
    etat.recherche = evt.target.value;
    apresFiltre();
  });
  id("retour-selection").addEventListener("click", () => {
    afficherJeu("selection", etat.selection, T.selectionPrincipale);
    id("flux-titre").focus();
  });
  id("affichage").addEventListener("change", (evt) => {
    etat.titresSeuls = evt.target.value === "titres";
    rendreFlux();
  });

  const carte = await carteEnCours;
  if (carte && carte.textes && carte.textes.length) {
    etat.corpus = lireTextes(carte);
    monterCarte(carte);
    rendreRechercheArchive();
  } else {
    signalerCarteIndisponible();
  }

  // Apres la carte : elle change la hauteur de la page au-dessus du flux, un
  // defilement calcule avant elle tomberait a cote.
  viserFiche({ arrivee: true });
  window.addEventListener("hashchange", () => viserFiche());
}

demarrer();
