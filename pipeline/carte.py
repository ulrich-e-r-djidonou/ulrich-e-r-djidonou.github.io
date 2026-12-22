"""Donnees de la carte de La Frontiere.

La page trace chaque texte repere par la collecte selon les deux comptes qui
font son score (pipeline/curate.py, compter_mots_cles) : mots-cles d'economie
en abscisse, mots-cles d'intelligence artificielle en ordonnee. La courbe
« economie x IA = seuil » y est la regle de selection elle-meme.

Ce fichier existe pour que la page n'ait pas a telecharger toutes les archives
mensuelles (plus d'un megaoctet au 21 dec. 2026) pour placer des points : une
ligne par texte, sans resume, les libelles de source ranges a part.

Lance seul, il regenere frontiere/data/carte.json depuis les donnees deja
publiees, sans rien toucher d'autre :

    python -m pipeline.carte
"""

import json
import sys
from datetime import date, timedelta
from pathlib import Path

# Meme double import que publish.py, et pour la meme raison : le workflow
# lance les scripts depuis pipeline/, les tests depuis la racine.
try:
    from pipeline import curate
except ImportError:  # pragma: no cover - depend du mode de lancement
    import curate

DONNEES = Path(__file__).parent.parent / "frontiere" / "data"

# Un an de collecte : assez pour voir la veille se construire, assez peu pour
# que le fichier cesse de grossir une fois la premiere annee passee.
FENETRE_CARTE_JOURS = 365

ETAT_ARCHIVE = 0
ETAT_SELECTION = 1
ETAT_SIGNAL = 2


def construire_carte(selection, archives, aujourd_hui):
    """Une ligne par texte dont les deux comptes sont connus.

    Les textes collectes avant le 17 aout 2026 ne portent ni nb_eco ni nb_ia,
    et l'abstract sur lequel ils se calculent n'est pas conserve : impossible
    de les placer. Ils sont comptes dans `sans_decompte` pour que la page le
    dise, plutot que ranges d'office a l'origine, ou ils passeraient pour des
    textes sans aucun mot-cle.
    """
    limite = (aujourd_hui - timedelta(days=FENETRE_CARTE_JOURS)).isoformat()
    sources = []
    textes = []
    vus = set()
    sans_decompte = 0

    for entree, publiee in (
        [(e, True) for e in selection] + [(e, False) for e in archives]
    ):
        jour = entree.get("date_publication") or ""
        if entree["id"] in vus or jour < limite:
            continue
        vus.add(entree["id"])

        if entree.get("nb_eco") is None or entree.get("nb_ia") is None:
            sans_decompte += 1
            continue

        if entree["source"] not in sources:
            sources.append(entree["source"])
        etat = ETAT_ARCHIVE
        if publiee:
            etat = ETAT_SIGNAL if entree.get("signal") else ETAT_SELECTION
        ligne = [
            entree["titre"],
            entree["url"],
            jour,
            entree["nb_eco"],
            entree["nb_ia"],
            sources.index(entree["source"]),
            etat,
        ]
        # L'identifiant ne sert qu'a renvoyer vers la fiche du texte plus bas
        # dans la page : seuls ceux de la selection en ont une.
        if publiee:
            ligne.append(entree["id"])
        textes.append(ligne)

    # Du plus ancien au plus recent : la page dispose les points d'un disque
    # du centre vers le bord dans cet ordre, le bord est donc le plus recent.
    textes.sort(key=lambda ligne: (ligne[2], ligne[1]))
    return {
        "seuil": curate.SEUIL_PUBLICATION,
        "sans_decompte": sans_decompte,
        "sources": sources,
        "textes": textes,
    }


def ecrire_carte(selection, donnees=None, aujourd_hui=None):
    """Ecrit carte.json a partir de la selection et des archives sur disque."""
    donnees = donnees or DONNEES
    archives = []
    for chemin in sorted((donnees / "archives").glob("*.json")):
        archives.extend(json.loads(chemin.read_text(encoding="utf-8")))
    carte = construire_carte(selection, archives, aujourd_hui or date.today())

    # Une ligne de fichier par texte : le diff des mises a jour automatiques
    # reste lisible, et git ne restocke pas une ligne unique de 400 Ko.
    lignes = ",\n".join(
        json.dumps(ligne, ensure_ascii=False, separators=(",", ":"))
        for ligne in carte.pop("textes")
    )
    entete = json.dumps(carte, ensure_ascii=False, separators=(",", ":"))
    contenu = f'{entete[:-1]},"textes":[\n{lignes}\n]}}\n'
    json.loads(contenu)  # validation avant ecriture
    (donnees / "carte.json").write_text(contenu, encoding="utf-8", newline="\n")
    return contenu


def main():
    selection = json.loads((DONNEES / "flux.json").read_text(encoding="utf-8"))
    carte = json.loads(ecrire_carte(selection))
    print(
        f"Carte : {len(carte['textes'])} textes places, "
        f"{carte['sans_decompte']} sans decompte."
    )


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
