"""Fotos do app de verdade, em alta, para vídeos e divulgação. Só dados fictícios. Uso: python talent/testes/midia.py pasta celular|computador"""
import importlib.util, pathlib, sys
SAIDA, MODO = pathlib.Path(sys.argv[1]), sys.argv[2]; sys.argv = ['x']
AQUI = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(AQUI))
spec = importlib.util.spec_from_file_location('av', AQUI / 'aovivo-tela.py'); av = importlib.util.module_from_spec(spec); spec.loader.exec_module(av)
from playwright.sync_api import sync_playwright
CEL = MODO == 'celular'; L, A, DPR = (390, 844, 3) if CEL else (1440, 810, 2)
srv, porta = av.base.servir(av.base.RAIZ); SAIDA.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    real = pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
    class Nav:  # mesma tela dos testes, em alta resolução
        def new_context(s, **k): return real.new_context(device_scale_factor=DPR, **k)
    ses = [av.sessao(i, etapa=e, coberta=False) for i, e in ((0, 'perguntas'), (1, 'curriculo'), (2, 'revisao'))]; site = {}
    for x in ses:
        p = real.new_page(viewport=dict(width=1366, height=900)); p.set_content(av.SITE % (x['empresa'], x['vaga'])); site[x['id']] = p.screenshot(type='jpeg', quality=90); p.close()
    b = av.BancoVivo([], site, pausado=False); t = av.base.Tela(Nav(), porta, b, L, A, 'm'); p = t.p; n = [0]
    def foto(nome): n[0] += 1; p.wait_for_timeout(700); p.screenshot(path=str(SAIDA / f'{MODO}-{n[0]:02d}-{nome}.png')); print(nome, flush=True)
    t.abrir('app' if CEL else 'portal', '.abas' if CEL else '.mesa-topo'); p.wait_for_timeout(900); foto('inicio')
    for h, nome in (('match', 'match'), ('fazer', 'perguntas'), ('cands', 'minhas-vagas'), ('perfil', 'perfil')):
        p.evaluate("h=>{location.hash=h}", '#' + h); p.wait_for_timeout(900); foto(nome)
    p.evaluate("location.hash='#inicio'"); p.wait_for_timeout(700)
    for q, nome in ((ses[:1], 'robo-ao-vivo'), (ses, 'robo-ao-vivo-tres')):
        b.sessoes[:] = q
        if q is not ses:
            p.wait_for_timeout(5500); p.locator('.av-robo .btn' if CEL else '[data-ao-vivo]').first.click(); p.wait_for_selector('.fl-win img[data-a=img]:visible', timeout=12000); foto('robo-janelinha'); p.locator('.fl-win [data-a=expandir]').click()
        else: p.wait_for_timeout(5500)
        p.wait_for_selector('dialog.av img[data-a=img]:visible', timeout=12000); foto(nome)
    t.fim(); real.close()
srv.shutdown()
