"""Capturas do protótipo a 390 px. Uso: python capturas.py PASTA (precisa de playwright e do Chromium em DASSH_ROBO_CHROMIUM ou o padrão)."""
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).resolve().parents[3]; SAIDA = pathlib.Path(sys.argv[1]); SAIDA.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(RAIZ))); threading.Thread(target=srv.serve_forever, daemon=True).start()
TELAS = ['papel', 'convite', 'outro', 'aceite', 'cuidam', 'convidar', 'link', 'pessoa', 'perfis', 'dentro', 'troca']
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('DASSH_ROBO_CHROMIUM') or None); erros = []
    for larg in (390, 360):
        p = nav.new_context(viewport=dict(width=larg, height=844), device_scale_factor=2 if larg == 390 else 1, reduced_motion='reduce', locale='pt-BR').new_page(); p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(f'http://127.0.0.1:{srv.server_port}/talent/testes/prototipo-convites/')
        for n, t in enumerate(TELAS, 1):
            p.evaluate("t=>{location.hash=t}", t); p.wait_for_timeout(250); p.evaluate('document.fonts.ready')
            for ck in p.locator('.cg-ck input').all(): assert p.locator('.cg .btn.grande').is_disabled(); ck.check()
            sobra, alto = p.evaluate('[document.documentElement.scrollWidth-innerWidth, document.documentElement.scrollHeight]')
            assert sobra <= 0, f'{t} vazou {sobra}px em {larg}'
            assert 'R$' not in p.inner_text('body'), t
            if larg == 390:
                if alto > 844: p.set_viewport_size(dict(width=390, height=alto)); p.wait_for_timeout(100)
                p.screenshot(path=str(SAIDA / f'{n:02d}-{t}.png')); p.set_viewport_size(dict(width=390, height=844))
            print(larg, t, alto)
    assert not erros, erros; nav.close()
