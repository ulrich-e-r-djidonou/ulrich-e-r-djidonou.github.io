import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from pipeline import carte, curate

JOUR = date(2026, 12, 21)


def entree(identifiant, nb_eco=1, nb_ia=1, jour="2026-12-01", **extra):
    base = {
        "id": identifiant,
        "titre": f"Titre {identifiant}",
        "url": f"https://exemple.test/{identifiant}",
        "source": "arXiv",
        "date_publication": jour,
        "nb_eco": nb_eco,
        "nb_ia": nb_ia,
        "score": min((nb_eco or 0) * (nb_ia or 0), 10),
    }
    base.update(extra)
    return base


class ConstruireCarteTests(unittest.TestCase):
    def test_une_ligne_par_texte_avec_ses_deux_comptes(self):
        resultat = carte.construire_carte([], [entree("a", 2, 0)], JOUR)
        self.assertEqual(
            resultat["textes"],
            [["Titre a", "https://exemple.test/a", "2026-12-01", 2, 0, 0, 0]],
        )
        self.assertEqual(resultat["sources"], ["arXiv"])

    def test_le_seuil_vient_de_la_curation(self):
        # Une copie du seuil dans la page deriverait en silence le jour ou
        # curate.py change le sien, et la courbe mentirait sur la regle.
        resultat = carte.construire_carte([], [], JOUR)
        self.assertEqual(resultat["seuil"], curate.SEUIL_PUBLICATION)

    def test_un_texte_sans_decompte_est_compte_mais_pas_place(self):
        ancien = entree("ancien")
        del ancien["nb_eco"], ancien["nb_ia"]
        resultat = carte.construire_carte([], [ancien, entree("a", 0, 0)], JOUR)
        self.assertEqual(resultat["sans_decompte"], 1)
        # Zero est un decompte : le texte est place a l'origine.
        self.assertEqual([ligne[0] for ligne in resultat["textes"]], ["Titre a"])

    def test_etats_et_identifiant_reserve_a_la_selection(self):
        resultat = carte.construire_carte(
            [entree("choisi", 3, 1), entree("signal", 3, 2, signal=True)],
            [entree("archive", 3, 1, signal=True)],
            JOUR,
        )
        par_titre = {ligne[0]: ligne for ligne in resultat["textes"]}
        self.assertEqual(par_titre["Titre choisi"][6:], [carte.ETAT_SELECTION, "choisi"])
        self.assertEqual(par_titre["Titre signal"][6:], [carte.ETAT_SIGNAL, "signal"])
        # Un signal passe a l'archive n'est plus celui de la semaine.
        self.assertEqual(par_titre["Titre archive"][6:], [carte.ETAT_ARCHIVE])

    def test_un_texte_present_des_deux_cotes_ne_compte_qu_une_fois(self):
        resultat = carte.construire_carte([entree("a")], [entree("a")], JOUR)
        self.assertEqual(len(resultat["textes"]), 1)
        self.assertEqual(resultat["textes"][0][6], carte.ETAT_SELECTION)

    def test_ordre_chronologique_et_fenetre_d_un_an(self):
        resultat = carte.construire_carte(
            [entree("recent", jour="2026-12-20")],
            [entree("vieux", jour="2025-12-01"), entree("moyen", jour="2026-03-01")],
            JOUR,
        )
        self.assertEqual(
            [ligne[0] for ligne in resultat["textes"]],
            ["Titre moyen", "Titre recent"],
        )


class EcrireCarteTests(unittest.TestCase):
    def test_reunit_la_selection_et_les_archives_du_dossier(self):
        with tempfile.TemporaryDirectory() as dossier:
            donnees = Path(dossier)
            (donnees / "archives").mkdir()
            (donnees / "archives" / "2026-11.json").write_text(
                json.dumps([entree("archive", 1, 0, "2026-11-02")]), encoding="utf-8",
            )
            carte.ecrire_carte([entree("choisi", 3, 1)], donnees, JOUR)
            lu = json.loads((donnees / "carte.json").read_text(encoding="utf-8"))
        self.assertEqual([l[0] for l in lu["textes"]], ["Titre archive", "Titre choisi"])

    def test_sans_aucun_texte_le_fichier_reste_un_json_valide(self):
        with tempfile.TemporaryDirectory() as dossier:
            carte.ecrire_carte([], Path(dossier), JOUR)
            lu = json.loads((Path(dossier) / "carte.json").read_text(encoding="utf-8"))
        self.assertEqual(lu["textes"], [])


if __name__ == "__main__":
    unittest.main()
