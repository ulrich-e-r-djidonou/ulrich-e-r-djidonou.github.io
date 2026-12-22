"""Rend l'image de partage de La Frontiere a partir de la vraie carte.

LinkedIn, Slack et les messageries affichent cette image quand quelqu'un y
colle l'adresse de la page. Elle est photographiee sur la page elle-meme, dans
sa version telephone : les libelles y sont assez gros pour rester lisibles dans
un fil, ou l'image est reduite de moitie.

Ni nombre ni signal de la semaine sur l'image : ils changent trois fois par
semaine et les reseaux gardent une image en memoire bien plus longtemps. La
relancer n'est utile que si l'allure de la carte change nettement.

A lancer a la main, jamais par le pipeline. Demande Playwright et son Chromium
(`pip install playwright`, puis `playwright install chromium`), absents de
requirements.txt parce que la collecte n'en a pas besoin.

    python -m pipeline.rendre_image_partage
"""

import functools
import http.server
import threading
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
LARGEUR, HAUTEUR = 1200, 630

PAGES = {
    "fr": {
        "chemin": "/frontiere/",
        "sortie": "assets/og-frontiere.png",
        "phrase": "Une veille sur l'économie et l'IA, et la règle qui la trie.",
        "retenu": "texte retenu",
        "ecarte": "texte écarté",
    },
    "en": {
        "chemin": "/en/frontier/",
        "sortie": "assets/og-frontier-en.png",
        "phrase": "Tracking research on economics and AI, and the rule that sorts it.",
        "retenu": "text kept",
        "ecarte": "text left out",
    },
}

STYLE = """
html, body { margin: 0; background: var(--paper); }
.partage { position: relative; width: 1200px; height: 630px; overflow: hidden; }
.partage-texte { position: absolute; left: 72px; top: 0; bottom: 14px; width: 440px;
  display: flex; flex-direction: column; justify-content: center; }
.partage h1 { margin: 0; font: 700 66px/1.05 Georgia, serif; letter-spacing: -0.01em; color: var(--ink); white-space: nowrap; }
.partage p { margin: 26px 0 0; font: 400 33px/1.35 Georgia, serif; color: var(--ink); }
.partage ul { list-style: none; margin: 34px 0 0; padding: 0; display: flex; gap: 30px;
  font: 700 24px/1 "Trebuchet MS", sans-serif; color: var(--ink); }
.partage li { display: flex; align-items: center; gap: 11px; }
.partage li::before { content: ""; width: 17px; height: 17px; border-radius: 50%; background: var(--point); }
.partage li.retenu { --point: var(--teal); }
.partage li.ecarte { --point: var(--point-sous); }
.partage .auteur { margin-top: 44px; font: 400 24px/1.3 "Trebuchet MS", sans-serif; color: var(--muted); }
.partage-carte { position: absolute; left: 556px; top: 26px; transform-origin: 0 0; }
.partage-carte svg { display: block; overflow: visible; }
.partage-lisere { position: absolute; left: 0; right: 0; bottom: 0; height: 14px; background: var(--frontier-line); }
"""

COMPOSER = """(texte) => {
  const carte = document.querySelector('.carte-svg');
  const { width, height } = carte.getBoundingClientRect();
  const copie = carte.cloneNode(true);
  copie.setAttribute('width', width);
  copie.setAttribute('height', height);
  copie.querySelectorAll('.carte-loupe, .carte-cellule, .carte-cible, .carte-etiquette').forEach((e) => e.remove());
  // Le signal redevient un texte retenu comme les autres.
  copie.querySelectorAll('.carte-signal').forEach((e) => { e.style.fill = 'var(--teal)'; e.style.stroke = 'none'; e.setAttribute('r', '1.1'); });

  const racine = document.createElement('div');
  racine.className = 'partage';
  racine.innerHTML = `<div class="partage-texte"><h1>La Frontière</h1><p></p>
    <ul><li class="retenu"></li><li class="ecarte"></li></ul>
    <div class="auteur">Ulrich Djidonou<br>djidonou.com</div></div>
    <div class="partage-carte"></div><div class="partage-lisere"></div>`;
  racine.querySelector('p').textContent = texte.phrase;
  racine.querySelector('.retenu').textContent = texte.retenu;
  racine.querySelector('.ecarte').textContent = texte.ecarte;
  const cadre = racine.querySelector('.partage-carte');
  cadre.append(copie);
  cadre.style.transform = `scale(${Math.min(592 / width, 562 / height)})`;
  document.body.replaceChildren(racine);
}"""


class _Silencieux(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def rendre(racine=RACINE):
    """Ecrit une image par langue et renvoie leurs chemins."""
    from playwright.sync_api import sync_playwright

    gestionnaire = functools.partial(_Silencieux, directory=str(racine))
    serveur = http.server.ThreadingHTTPServer(("127.0.0.1", 0), gestionnaire)
    threading.Thread(target=serveur.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{serveur.server_port}"
    sorties = []
    try:
        with sync_playwright() as p:
            navigateur = p.chromium.launch()
            for textes in PAGES.values():
                # bypass_csp : la page interdit les styles ajoutes, ce qui est
                # voulu pour les visiteurs et genant pour ce seul rendu.
                contexte = navigateur.new_context(
                    viewport={"width": 390, "height": 844}, color_scheme="light", bypass_csp=True,
                )
                page = contexte.new_page()
                # Aucune visite fictive dans la mesure d'audience.
                page.route("**/gc.zgo.at/**", lambda route: route.abort())
                page.goto(base + textes["chemin"])
                page.wait_for_selector(".carte-svg")
                page.evaluate(COMPOSER, textes)
                page.add_style_tag(content=STYLE)
                page.set_viewport_size({"width": LARGEUR, "height": HAUTEUR})
                sortie = Path(racine) / textes["sortie"]
                page.screenshot(path=str(sortie))
                sorties.append(sortie)
                contexte.close()
            navigateur.close()
    finally:
        serveur.shutdown()
    return sorties


if __name__ == "__main__":
    for chemin in rendre():
        print(f"{chemin.relative_to(RACINE).as_posix()} : {chemin.stat().st_size // 1024} Ko")
