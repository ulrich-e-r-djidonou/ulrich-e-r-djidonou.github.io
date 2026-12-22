// La carte de La Frontiere : chaque texte repere par la collecte, place selon
// les deux comptes dont le produit fait son score (pipeline/curate.py). La
// courbe n'illustre pas la regle de selection, elle la trace.
import {
  LANG, bouton, el, formaterDate, lienExterne, lienSur, nombre, nomMois,
  nomSource, part, titreLisible,
} from "./commun.js";

const SVG = "http://www.w3.org/2000/svg";

// Au-dela, les textes sont si rares qu'une colonne de plus ne montrerait que
// du vide : ils rejoignent la derniere, dont la graduation prend un « + ».
const ECO_MAX = 8;
const IA_MAX = 6;
const PLAFOND_SCORE = 10; // min(nb_eco * nb_ia, 10), voir score_heuristique
const LOT_PANNEAU = 5;
const ANGLE_OR = Math.PI * (3 - Math.sqrt(5));

const TEXTES = {
  fr: {
    axeEco: "Mots-clés d'économie",
    axeIa: "Mots-clés d'IA",
    regle: (seuil) => `Score de ${seuil}`,
    signal: "Signal de la semaine",
    valeurSeuil: (seuil) => `score de ${seuil}`,
    bilan: (n, total) =>
      `${nombre(n)} ${n > 1 ? "textes" : "texte"} sur ${nombre(total)} au-delà de la ligne, soit ${part(n, total)}.`,
    bilanMois: (mois, n, total) =>
      `En ${mois} : ${nombre(n)} ${n > 1 ? "textes" : "texte"} sur ${nombre(total)} au-delà de la ligne, soit ${part(n, total)}.`,
    entrent: (seuil) => `Ce qui entrerait avec un score de ${seuil}`,
    sortent: (seuil) => `Ce qui sortirait avec un score de ${seuil}`,
    ecartPlus: (n, seuil) =>
      `${nombre(n)} ${n > 1 ? "textes" : "texte"} de plus qu'avec la règle en vigueur (${seuil}), les plus récents d'abord.`,
    ecartMoins: (n, seuil) =>
      `${nombre(n)} ${n > 1 ? "textes" : "texte"} de moins qu'avec la règle en vigueur (${seuil}), les plus récents d'abord.`,
    retour: (seuil) => `Revenir à la règle en vigueur (${seuil})`,
    cellule: (eco, ia) => `${eco} en économie × ${ia} en IA`,
    detailCellule: (n, score, passe) =>
      `${nombre(n)} ${n > 1 ? "textes" : "texte"}, score de ${score} : ${passe ? "au-delà" : "en deçà"} de la ligne.`,
    celluleVide: "Aucun texte de ce mois à cet endroit de la carte.",
    etiquetteCellule: (eco, ia, n, score) =>
      `${eco} mots-clés d'économie, ${ia} mots-clés d'IA, score de ${score}, ${nombre(n)} ${n > 1 ? "textes" : "texte"}`,
    voirPlus: (n) => `Afficher la suite (${nombre(n)})`,
    fiche: "Lire la fiche",
    tousLesMois: "Tous",
    sansDecompte: (n) =>
      `${nombre(n)} textes repérés avant la mi-août 2026, dont le décompte n'a pas été conservé, n'y figurent pas.`,
    tableau: "Nombre de textes selon le nombre de mots-clés d'économie (colonnes) et d'IA (lignes)",
    indisponible: "La carte n'a pas pu être chargée. Le flux reste complet plus bas.",
  },
  en: {
    axeEco: "Economics keywords",
    axeIa: "AI keywords",
    regle: (seuil) => `Score of ${seuil}`,
    signal: "Signal of the week",
    valeurSeuil: (seuil) => `score of ${seuil}`,
    bilan: (n, total) =>
      `${nombre(n)} of ${nombre(total)} texts beyond the line, or ${part(n, total)}.`,
    bilanMois: (mois, n, total) =>
      `In ${mois}: ${nombre(n)} of ${nombre(total)} texts beyond the line, or ${part(n, total)}.`,
    entrent: (seuil) => `What a score of ${seuil} would let in`,
    sortent: (seuil) => `What a score of ${seuil} would leave out`,
    ecartPlus: (n, seuil) =>
      `${nombre(n)} more ${n > 1 ? "texts" : "text"} than under the current rule (${seuil}), most recent first.`,
    ecartMoins: (n, seuil) =>
      `${nombre(n)} fewer ${n > 1 ? "texts" : "text"} than under the current rule (${seuil}), most recent first.`,
    retour: (seuil) => `Return to the current rule (${seuil})`,
    cellule: (eco, ia) => `${eco} in economics × ${ia} in AI`,
    detailCellule: (n, score, passe) =>
      `${nombre(n)} ${n > 1 ? "texts" : "text"}, score of ${score}: ${passe ? "beyond" : "short of"} the line.`,
    celluleVide: "No text from this month at this point on the map.",
    etiquetteCellule: (eco, ia, n, score) =>
      `${eco} economics keywords, ${ia} AI keywords, score of ${score}, ${nombre(n)} ${n > 1 ? "texts" : "text"}`,
    voirPlus: (n) => `Show more (${nombre(n)})`,
    fiche: "Read the entry",
    tousLesMois: "All",
    sansDecompte: (n) =>
      `${nombre(n)} texts collected before mid-August 2026, whose keyword counts were not kept, are not shown.`,
    tableau: "Number of texts by number of economics keywords (columns) and AI keywords (rows)",
    indisponible: "The map could not be loaded. The full feed is still available below.",
  },
};
const T = TEXTES[LANG];

function svg(balise, attributs, texte) {
  const element = document.createElementNS(SVG, balise);
  Object.entries(attributs || {}).forEach(([nom, valeur]) => element.setAttribute(nom, valeur));
  if (texte !== undefined) element.textContent = texte;
  return element;
}

function borner(valeur, bas, haut) {
  return Math.min(haut, Math.max(bas, valeur));
}

// Ligne de carte.json : titre, url, date, nb_eco, nb_ia, source, etat, id.
// Voir pipeline/carte.py.
export function lireTextes(donnees) {
  return donnees.textes.map(([titre, url, date, eco, ia, source, etat, id]) => ({
    titre: titreLisible(titre),
    url,
    date,
    eco,
    ia,
    score: Math.min(eco * ia, PLAFOND_SCORE),
    source: nomSource(donnees.sources[source]),
    signal: etat === 2,
    id: id || null,
  }));
}

// Trace de la frontiere, en pixels. Le score etant un produit d'entiers, toute
// courbe passant entre les produits refuses et les produits acceptes dit
// exactement la meme regle. Celle-ci part de l'hyperbole eco x IA = seuil - 0,5
// puis s'ecarte des disques qu'elle traverserait : a chaque passe, elle se
// lisse, puis tout point entre dans un disque en est repousse vers l'exterieur.
const PAS_COURBE = 120;
const PASSES_COURBE = 60;
const DEGAGEMENT = 8;

function tracerCourbe(seuil, cellules, { px, py, ecoMax, iaMax }) {
  const cible = seuil - 0.5;
  const debut = cible / (iaMax + 0.5);
  const fin = ecoMax + 0.4;
  let points = [];
  for (let k = 0; k <= PAS_COURBE; k += 1) {
    const eco = debut * (fin / debut) ** (k / PAS_COURBE);
    points.push([px(eco), py(cible / eco)]);
  }
  const repousser = ([x, y]) => {
    let [nx, ny] = [x, y];
    cellules.forEach((c) => {
      const distance = Math.hypot(nx - c.px, ny - c.py);
      const minimum = c.rayon + DEGAGEMENT;
      if (distance >= minimum) return;
      // Un disque refuse reste en bas a gauche de la courbe, un disque accepte
      // en haut a droite : le sens vient de la regle, jamais du hasard de la
      // position du point.
      const sens = c.x * c.y >= seuil ? -1 : 1;
      let [dx, dy] = [nx - c.px, ny - c.py];
      if (dx * sens - dy * sens <= 0) [dx, dy] = [sens, -sens];
      const norme = Math.hypot(dx, dy) || 1;
      nx = c.px + (dx / norme) * minimum;
      ny = c.py + (dy / norme) * minimum;
    });
    return [nx, ny];
  };
  const lisser = (suite) => (p, i) => {
    if (i === 0 || i === points.length - 1) return p;
    const [a, b] = [points[i - 1], points[i + 1]];
    return suite([(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]);
  };
  for (let passe = 0; passe < PASSES_COURBE; passe += 1) points = points.map(lisser(repousser));
  // Dernieres passes sans repoussoir : elles arrondissent les angles laisses au
  // contact des disques, dans la marge du degagement.
  for (let passe = 0; passe < 8; passe += 1) points = points.map(lisser((p) => p));
  return points;
}

// Repartit les colonnes (ou les rangees) d'une dimension. `besoins` est la
// somme des rayons des disques voisins, en ecarts entre points ; chaque pas
// recoit ce qu'il lui faut, jamais moins que `minimum`. Des pas egaux
// donneraient la meme place aux disques de 600 textes et aux colonnes vides,
// et reduiraient chaque point a une poussiere sur un telephone.
function longueur(besoins, ecart, minimum) {
  return besoins.map((b) => Math.max(minimum, b * ecart + 2 * DEGAGEMENT + 2));
}

export function signalerCarteIndisponible() {
  const corps = document.getElementById("carte-corps");
  corps.removeAttribute("aria-busy");
  corps.querySelector(".carte-lecture").remove();
  document.getElementById("carte-figure").replaceChildren(
    el("p", "frontiere-vide", T.indisponible),
  );
}

export function monterCarte(donnees) {
  const figure = document.getElementById("carte-figure");
  const infobulle = document.getElementById("carte-infobulle");
  const curseur = document.getElementById("carte-seuil");
  const regle = donnees.seuil;
  const textes = lireTextes(donnees);
  const ecoMax = borner(Math.max(...textes.map((t) => t.eco)), 5, ECO_MAX);
  const iaMax = borner(Math.max(...textes.map((t) => t.ia)), 4, IA_MAX);
  const debordeEco = textes.some((t) => t.eco > ecoMax);
  const debordeIa = textes.some((t) => t.ia > iaMax);

  // Les textes arrivent du plus ancien au plus recent : le rang dans la
  // cellule donne donc l'age, et le bord du disque est la derniere recolte.
  const cellules = new Map();
  textes.forEach((texte) => {
    const x = Math.min(texte.eco, ecoMax);
    const y = Math.min(texte.ia, iaMax);
    const cle = `${x}-${y}`;
    if (!cellules.has(cle)) cellules.set(cle, { cle, x, y, textes: [] });
    cellules.get(cle).textes.push(texte);
  });
  // Ordre de lecture au clavier : ligne par ligne, du haut vers le bas.
  const ordre = [...cellules.values()].sort((a, b) => b.y - a.y || a.x - b.x);

  const signal = textes.find((t) => t.signal);
  // Au depart, le panneau ouvre le disque le plus fourni au-dela de la ligne :
  // il montre d'emblee ce que rapporte un clic. Le signal a sa propre section.
  const depart = ordre.filter((c) => c.x * c.y >= regle)
    .sort((a, b) => b.textes.length - a.textes.length)[0] || ordre[0];
  const etat = {
    seuil: regle, mois: null, cellule: depart, enTete: null, ecart: false, montres: LOT_PANNEAU,
  };
  let geometrie = null;

  const passe = (texte) => texte.score >= etat.seuil;
  const duMois = (texte) => !etat.mois || texte.date.startsWith(etat.mois);

  // Un point par texte, tous de la meme taille : la surface d'un disque est
  // donc proportionnelle a son nombre de textes.
  const rayonEn = (x, y) => {
    const c = cellules.get(`${x}-${y}`);
    return c ? Math.sqrt(c.textes.length) : 0;
  };
  const colonnes = [...Array(ecoMax + 1).keys()];
  const rangees = [...Array(iaMax + 1).keys()];
  const besoinsEco = colonnes.slice(1).map(
    (x) => Math.max(...rangees.map((y) => rayonEn(x - 1, y) + rayonEn(x, y))),
  );
  const besoinsIa = rangees.slice(1).map(
    (y) => Math.max(...colonnes.map((x) => rayonEn(x, y - 1) + rayonEn(x, y))),
  );
  const bordGauche = Math.max(...rangees.map((y) => rayonEn(0, y)));
  const bordBas = Math.max(...colonnes.map((x) => rayonEn(x, 0)));

  function mesurer() {
    const largeur = figure.clientWidth;
    const compact = largeur < 560;
    const gauche = compact ? 16 : 26;
    const droite = compact ? 14 : 34;
    const margeHaut = 26;
    const bandeauBas = 42;
    const pasMin = compact ? 24 : 62;
    const rangMin = compact ? 34 : 54;
    const hauteurMax = compact ? 430 : 590;
    const somme = (pas) => pas.reduce((a, b) => a + b, 0);

    // Le plus grand ecart entre points qui tienne dans la largeur offerte et
    // sous la hauteur maximale.
    let [bas, haut] = [0.3, compact ? 2.4 : 3.3];
    const tient = (ecart) => (
      gauche + bordGauche * ecart + somme(longueur(besoinsEco, ecart, pasMin)) + droite <= largeur
      && margeHaut + rangMin / 2 + somme(longueur(besoinsIa, ecart, rangMin))
        + bordBas * ecart + bandeauBas <= hauteurMax
    );
    if (tient(haut)) bas = haut;
    for (let i = 0; i < 20 && bas !== haut; i += 1) {
      const milieu = (bas + haut) / 2;
      if (tient(milieu)) bas = milieu;
      else haut = milieu;
    }
    const ecart = bas;

    const pasEco = longueur(besoinsEco, ecart, pasMin);
    const reste = Math.max(
      0, largeur - gauche - droite - bordGauche * ecart - somme(pasEco),
    ) / pasEco.length;
    const centresEco = [gauche + bordGauche * ecart];
    pasEco.forEach((pas) => centresEco.push(centresEco[centresEco.length - 1] + pas + reste));
    const pasIa = longueur(besoinsIa, ecart, rangMin);
    const sommet = margeHaut + rangMin / 2;
    const centresIa = [sommet + somme(pasIa)];
    pasIa.forEach((pas) => centresIa.push(centresIa[centresIa.length - 1] - pas));

    // Lineaire entre deux graduations, prolonge du dernier pas au-dela.
    const echelle = (centres) => (valeur) => {
      const i = borner(Math.floor(valeur), 0, centres.length - 2);
      return centres[i] + (valeur - i) * (centres[i + 1] - centres[i]);
    };
    const px = echelle(centresEco);
    const py = echelle(centresIa);
    const base = bordBas * ecart;
    const hauteur = centresIa[0] + base + bandeauBas;

    cellules.forEach((c) => {
      c.px = px(c.x);
      c.py = py(c.y);
      c.rayon = Math.max(Math.sqrt(c.textes.length) * ecart, 3);
      c.textes.forEach((texte, i) => {
        const r = c.textes.length === 1 ? 0 : ecart * Math.sqrt(i + 0.5);
        texte.point = [c.px + r * Math.cos(i * ANGLE_OR), c.py + r * Math.sin(i * ANGLE_OR)];
      });
    });
    geometrie = {
      largeur, hauteur, compact, gauche, margeHaut, px, py, ecart, base, ecoMax, iaMax,
    };
  }

  function tracerFond(racine) {
    const { largeur, hauteur, gauche, margeHaut, px, py, base } = geometrie;
    const bas = py(0) + base + 6;
    for (let eco = 0; eco <= ecoMax; eco += 1) {
      racine.append(
        svg("line", { class: "carte-quadrillage", x1: px(eco), x2: px(eco), y1: margeHaut, y2: bas }),
        svg("text", { class: "carte-graduation", x: px(eco), y: bas + 15, "text-anchor": "middle" },
          `${eco}${eco === ecoMax && debordeEco ? "+" : ""}`),
      );
    }
    for (let ia = 0; ia <= iaMax; ia += 1) {
      racine.append(
        svg("line", { class: "carte-quadrillage", x1: gauche, x2: largeur, y1: py(ia), y2: py(ia) }),
        svg("text", { class: "carte-graduation", x: gauche - 8, y: py(ia) + 4, "text-anchor": "end" },
          `${ia}${ia === iaMax && debordeIa ? "+" : ""}`),
      );
    }
    racine.append(
      svg("text", { class: "carte-axe", x: 0, y: 13 }, T.axeIa),
      svg("text", { class: "carte-axe", x: largeur, y: hauteur - 5, "text-anchor": "end" }, T.axeEco),
    );
  }

  function tracerPoints(racine) {
    // Un seul trace par etat plutot qu'un cercle par texte : quatre noeuds au
    // lieu de deux mille, un segment nul a bout rond dessinant un point.
    const chemins = { "sous": "", "sur": "", "sous efface": "", "sur efface": "" };
    textes.forEach((texte) => {
      if (texte === signal) return;
      const cle = `${passe(texte) ? "sur" : "sous"}${duMois(texte) ? "" : " efface"}`;
      chemins[cle] += `M${texte.point[0].toFixed(1)} ${texte.point[1].toFixed(1)}h0`;
    });
    ["sous efface", "sur efface", "sous", "sur"].forEach((cle) => {
      if (!chemins[cle]) return;
      racine.append(svg("path", {
        class: `carte-points ${cle}`,
        d: chemins[cle],
        // Sur un telephone les points se touchent presque : plus serres, ceux
        // qui sont seuls dans leur case deviendraient invisibles.
        "stroke-width": (geometrie.ecart * (geometrie.compact ? 1.75 : 1.5)).toFixed(2),
      }));
    });
  }

  function tracerFrontiere(racine) {
    const { largeur, compact } = geometrie;
    const points = tracerCourbe(etat.seuil, cellules, geometrie);
    const degrade = svg("linearGradient", {
      id: "carte-degrade", gradientUnits: "userSpaceOnUse",
      x1: points[0][0], x2: largeur, y1: 0, y2: 0,
    });
    degrade.append(
      svg("stop", { class: "carte-arret-1", offset: "0" }),
      svg("stop", { class: "carte-arret-2", offset: "0.55" }),
      svg("stop", { class: "carte-arret-3", offset: "1" }),
    );
    // La courbe descend encore vers la droite : l'etiquette se cale sur sa
    // hauteur au debut du texte, sinon elle la recouvrirait.
    const [, yEtiquette] = points.find(([x]) => x >= largeur - 72) || points[points.length - 1];
    racine.append(
      degrade,
      svg("path", {
        class: "carte-frontiere",
        d: `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`,
      }),
      svg("text", {
        class: "carte-etiquette", x: largeur, y: yEtiquette - (compact ? 6 : 8), "text-anchor": "end",
      }, T.regle(etat.seuil)),
    );
  }

  // Zone sensible d'une cellule, plus large que le disque qu'elle contient.
  function rayonCible(cellule) {
    return Math.max(cellule.rayon + 4, geometrie.compact ? 12 : 16);
  }

  function tracerSignal(racine) {
    if (!signal) return;
    const [x, y] = signal.point;
    const cellule = cellules.get(
      `${Math.min(signal.eco, ecoMax)}-${Math.min(signal.ia, iaMax)}`,
    );
    racine.append(
      svg("circle", {
        class: `carte-signal${duMois(signal) ? "" : " efface"}`,
        cx: x, cy: y, r: geometrie.compact ? 4 : 5.5,
      }),
      svg("text", {
        class: "carte-etiquette",
        x: borner(cellule.px, 70, geometrie.largeur - 70),
        y: cellule.py - rayonCible(cellule) - 7,
        "text-anchor": "middle",
      }, T.signal),
    );
  }

  function tracerCellules(racine) {
    ordre.forEach((cellule) => {
      const choisie = !etat.ecart && cellule === etat.cellule;
      const groupe = svg("g", {
        class: "carte-cellule",
        role: "button",
        // Un seul arret de tabulation pour toute la carte, les fleches font
        // le reste : une trentaine d'arrets barrerait le chemin du flux.
        tabindex: cellule === etat.cellule ? "0" : "-1",
        "aria-pressed": String(choisie),
        "aria-label": T.etiquetteCellule(
          cellule.x, cellule.y, cellule.textes.length,
          Math.min(cellule.x * cellule.y, PLAFOND_SCORE),
        ),
        "data-cle": cellule.cle,
      });
      groupe.append(
        svg("circle", {
          class: "carte-cible", cx: cellule.px, cy: cellule.py,
          r: rayonCible(cellule),
        }),
      );
      racine.append(groupe);
    });
  }

  function dessiner() {
    if (!figure.clientWidth) return;
    mesurer();
    const actif = document.activeElement && document.activeElement.closest(".carte-cellule")
      ? document.activeElement.getAttribute("data-cle") : null;
    const racine = svg("svg", {
      class: "carte-svg",
      viewBox: `0 0 ${geometrie.largeur} ${Math.round(geometrie.hauteur)}`,
      width: geometrie.largeur,
      height: Math.round(geometrie.hauteur),
      role: "group",
      "aria-labelledby": "carte-titre",
    });
    tracerFond(racine);
    tracerPoints(racine);
    tracerFrontiere(racine);
    tracerSignal(racine);
    racine.append(svg("circle", { class: "carte-loupe", id: "carte-loupe", r: 5, visibility: "hidden" }));
    tracerCellules(racine);
    const ancien = figure.querySelector("svg");
    if (ancien) ancien.replaceWith(racine);
    else figure.prepend(racine);
    if (actif) {
      const cible = racine.querySelector(`[data-cle="${actif}"]`);
      if (cible) cible.focus({ preventScroll: true });
    }
  }

  // --- Panneau de lecture ------------------------------------------------

  function ligneTexte(texte) {
    const item = el("li", "carte-texte");
    const titre = el("p", "carte-texte-titre");
    const url = lienSur(texte.url);
    titre.append(url ? lienExterne(url, texte.titre) : texte.titre);
    item.append(titre);
    const meta = el("p", "carte-texte-meta", `${texte.source}, ${formaterDate(texte.date)}`);
    if (texte.id) {
      const fiche = el("a", null, T.fiche);
      fiche.href = `#${encodeURIComponent(texte.id)}`;
      fiche.setAttribute("aria-label", `${T.fiche} : ${texte.titre}`);
      meta.append(" ", fiche);
    }
    item.append(meta);
    return item;
  }

  function rendrePanneau() {
    const titre = document.getElementById("carte-panneau-titre");
    const detail = document.getElementById("carte-panneau-detail");
    const liste = document.getElementById("carte-panneau-liste");
    const suite = document.getElementById("carte-panneau-suite");
    let retenus;

    if (etat.ecart) {
      const plus = etat.seuil < regle;
      const [bas, haut] = plus ? [etat.seuil, regle] : [regle, etat.seuil];
      retenus = textes.filter((t) => duMois(t) && t.score >= bas && t.score < haut);
      titre.textContent = plus ? T.entrent(etat.seuil) : T.sortent(etat.seuil);
      detail.textContent = plus
        ? T.ecartPlus(retenus.length, regle) : T.ecartMoins(retenus.length, regle);
    } else {
      const { x, y } = etat.cellule;
      retenus = etat.cellule.textes.filter(duMois);
      const score = Math.min(x * y, PLAFOND_SCORE);
      titre.textContent = T.cellule(x, y);
      detail.textContent = retenus.length
        ? T.detailCellule(retenus.length, score, score >= etat.seuil) : T.celluleVide;
    }

    const recents = [...retenus].reverse();
    if (etat.enTete && recents.includes(etat.enTete)) {
      recents.splice(recents.indexOf(etat.enTete), 1);
      recents.unshift(etat.enTete);
    }
    liste.replaceChildren(...recents.slice(0, etat.montres).map(ligneTexte));
    suite.replaceChildren();
    const reste = recents.length - etat.montres;
    if (reste > 0) {
      suite.append(bouton(T.voirPlus(reste), "lien-bouton", () => {
        const premier = etat.montres;
        etat.montres += LOT_PANNEAU * 4;
        rendrePanneau();
        const lien = liste.children[premier] && liste.children[premier].querySelector("a");
        if (lien) lien.focus({ preventScroll: true });
      }));
    }
  }

  function rendreBilan() {
    const visibles = textes.filter(duMois);
    const n = visibles.filter(passe).length;
    document.getElementById("carte-bilan").textContent = etat.mois
      ? T.bilanMois(nomMois(etat.mois), n, visibles.length)
      : T.bilan(n, visibles.length);
    document.getElementById("carte-seuil-valeur").textContent = T.valeurSeuil(etat.seuil);
    curseur.setAttribute("aria-valuetext", T.valeurSeuil(etat.seuil));
    document.getElementById("carte-retour").hidden = etat.seuil === regle;
  }

  function rendreTableau() {
    const tableau = document.getElementById("carte-tableau");
    const tete = el("tr");
    tete.append(el("td"));
    for (let eco = 0; eco <= ecoMax; eco += 1) {
      const cellule = el("th", null, `${eco}${eco === ecoMax && debordeEco ? "+" : ""}`);
      cellule.scope = "col";
      tete.append(cellule);
    }
    const corps = [];
    for (let ia = iaMax; ia >= 0; ia -= 1) {
      const ligne = el("tr");
      const titre = el("th", null, `${ia}${ia === iaMax && debordeIa ? "+" : ""}`);
      titre.scope = "row";
      ligne.append(titre);
      for (let eco = 0; eco <= ecoMax; eco += 1) {
        const c = cellules.get(`${eco}-${ia}`);
        const n = c ? c.textes.filter(duMois).length : 0;
        ligne.append(el("td", eco * ia >= etat.seuil ? "au-dela" : null, nombre(n)));
      }
      corps.push(ligne);
    }
    tableau.replaceChildren(el("caption", null, T.tableau), tete, ...corps);
  }

  function toutRendre() {
    dessiner();
    rendreBilan();
    rendrePanneau();
    rendreTableau();
  }

  // --- Commandes -----------------------------------------------------------

  function choisir(cellule, texte) {
    etat.cellule = cellule;
    etat.enTete = texte || null;
    etat.ecart = false;
    etat.montres = LOT_PANNEAU;
    dessiner();
    rendrePanneau();
  }

  function changerSeuil(seuil) {
    etat.seuil = seuil;
    etat.ecart = seuil !== regle;
    etat.montres = LOT_PANNEAU;
    curseur.value = String(seuil);
    toutRendre();
  }

  curseur.max = String(PLAFOND_SCORE);
  curseur.value = String(regle);
  curseur.addEventListener("input", () => changerSeuil(Number(curseur.value)));
  const retour = document.getElementById("carte-retour");
  retour.textContent = T.retour(regle);
  retour.addEventListener("click", () => {
    changerSeuil(regle);
    curseur.focus();
  });

  const conteneurMois = document.getElementById("carte-mois");
  const moisPresents = [...new Set(textes.map((t) => t.date.slice(0, 7)))].sort();
  [null, ...moisPresents].forEach((mois) => {
    const puce = bouton(
      mois ? formaterDate(`${mois}-01`, { month: "long" }) : T.tousLesMois,
      "chip",
      () => {
        etat.mois = mois;
        etat.montres = LOT_PANNEAU;
        [...conteneurMois.children].forEach((c) => c.setAttribute("aria-pressed", String(c === puce)));
        toutRendre();
      },
    );
    puce.setAttribute("aria-pressed", String(mois === null));
    if (mois) puce.setAttribute("aria-label", nomMois(mois));
    conteneurMois.append(puce);
  });

  if (donnees.sans_decompte > 0) {
    document.getElementById("carte-absents").textContent = T.sansDecompte(donnees.sans_decompte);
  }

  // --- Pointeur et clavier -------------------------------------------------

  function celluleSous(evenement) {
    const groupe = evenement.target.closest && evenement.target.closest(".carte-cellule");
    return groupe ? cellules.get(groupe.getAttribute("data-cle")) : null;
  }

  // Le point le plus proche du pointeur : a trois pixels de diametre, exiger
  // de viser juste rendrait la carte muette.
  function texteSous(evenement, cellule) {
    const cadre = figure.querySelector("svg").getBoundingClientRect();
    const [x, y] = [evenement.clientX - cadre.left, evenement.clientY - cadre.top];
    let proche = null;
    let minimum = 14 * 14;
    cellule.textes.forEach((texte) => {
      if (!duMois(texte)) return;
      const d = (texte.point[0] - x) ** 2 + (texte.point[1] - y) ** 2;
      if (d < minimum) [minimum, proche] = [d, texte];
    });
    return proche;
  }

  function masquerInfobulle() {
    infobulle.hidden = true;
    const loupe = document.getElementById("carte-loupe");
    if (loupe) loupe.setAttribute("visibility", "hidden");
  }

  function montrerInfobulle(cellule, texte) {
    const score = Math.min(cellule.x * cellule.y, PLAFOND_SCORE);
    const visibles = cellule.textes.filter(duMois).length;
    infobulle.replaceChildren(
      el("strong", null, texte ? texte.titre : T.cellule(cellule.x, cellule.y)),
      el("span", null, texte
        ? `${texte.source}, ${formaterDate(texte.date)}`
        : T.detailCellule(visibles, score, score >= etat.seuil)),
    );
    infobulle.hidden = false;
    const [x, y] = texte ? texte.point : [cellule.px, cellule.py - cellule.rayon];
    const loupe = document.getElementById("carte-loupe");
    if (texte) {
      loupe.setAttribute("cx", x);
      loupe.setAttribute("cy", y);
      loupe.setAttribute("visibility", "visible");
    } else {
      loupe.setAttribute("visibility", "hidden");
    }
    const { offsetWidth: l, offsetHeight: h } = infobulle;
    infobulle.style.left = `${borner(x - l / 2, 0, geometrie.largeur - l)}px`;
    infobulle.style.top = `${y - h - 14 < 0 ? y + 16 : y - h - 14}px`;
  }

  figure.addEventListener("pointermove", (evenement) => {
    // Au doigt, le toucher ouvre le panneau : une infobulle en plus masquerait
    // la carte sous le doigt sans rien apprendre.
    if (evenement.pointerType === "touch") return;
    const cellule = celluleSous(evenement);
    if (!cellule) {
      masquerInfobulle();
      return;
    }
    montrerInfobulle(cellule, texteSous(evenement, cellule));
  });
  figure.addEventListener("pointerleave", masquerInfobulle);
  figure.addEventListener("click", (evenement) => {
    const cellule = celluleSous(evenement);
    if (cellule) choisir(cellule, texteSous(evenement, cellule));
  });
  figure.addEventListener("focusin", (evenement) => {
    const cellule = celluleSous(evenement);
    if (cellule && evenement.target.matches(":focus-visible")) montrerInfobulle(cellule, null);
  });
  figure.addEventListener("focusout", masquerInfobulle);
  figure.addEventListener("keydown", (evenement) => {
    const cellule = celluleSous(evenement);
    if (!cellule) return;
    if (evenement.key === "Enter" || evenement.key === " ") {
      evenement.preventDefault();
      choisir(cellule, null);
      return;
    }
    if (evenement.key === "Escape") {
      masquerInfobulle();
      return;
    }
    const pas = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
    }[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    const [dx, dy] = pas;
    // La cellule occupee la plus proche dans la direction demandee : la carte
    // a des trous, avancer d'une case fixe ferait buter sur le vide.
    const suivante = ordre
      .filter((c) => (dx ? (c.x - cellule.x) * dx > 0 : (c.y - cellule.y) * dy > 0))
      .sort((a, b) => {
        const cout = (c) => Math.abs(c.x - cellule.x) * (dx ? 1 : 3)
          + Math.abs(c.y - cellule.y) * (dy ? 1 : 3);
        return cout(a) - cout(b);
      })[0];
    if (!suivante) return;
    const groupes = figure.querySelectorAll(".carte-cellule");
    groupes.forEach((g) => g.setAttribute(
      "tabindex", g.getAttribute("data-cle") === suivante.cle ? "0" : "-1",
    ));
    figure.querySelector(`[data-cle="${suivante.cle}"]`).focus();
  });

  toutRendre();
  let largeurRendue = figure.clientWidth;
  new ResizeObserver(() => {
    if (figure.clientWidth === largeurRendue) return;
    largeurRendue = figure.clientWidth;
    masquerInfobulle();
    dessiner();
  }).observe(figure);

  document.getElementById("carte-corps").removeAttribute("aria-busy");
}
