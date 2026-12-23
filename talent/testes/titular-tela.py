"""Teste das telas do titular (conta com robô) no celular, com API simulada (dados fictícios, nada sai da máquina).
Uso: python talent/testes/titular-tela.py [pasta-das-capturas] [cenario ...]   (precisa de playwright + chromium)"""
import functools, http.server, pathlib, re, shutil, sys, tempfile, threading, traceback
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from titular_dados import Banco
http.server.ThreadingHTTPServer.request_queue_size = 128

RAIZ = pathlib.Path(__file__).resolve().parents[2]
CAPS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
SO = sys.argv[2:]
PROMESSA = r'(rob[ôo] (vai se inscrever|se inscreve|envia)|foi para a fila|inscri[çc][ãa]o autom[áa]tica ligada)'


class Tela:
    def __init__(s, nav, porta, banco, w=390, h=844, nome='t', sw='block', movimento='reduce'):
        s.b, s.w, s.h, s.nome, s.i, s.porta, s.erros = banco, w, h, nome, 0, porta, []
        s.cx = nav.new_context(viewport=dict(width=w, height=h), service_workers=sw, reduced_motion=movimento, has_touch=w < 700, locale='pt-BR')
        s.cx.route(lambda u: '127.0.0.1' not in u, banco.tratar)
        s.p = s.cx.new_page(); s.p.set_default_timeout(8000); s.p.on('pageerror', lambda e: s.erros.append(str(e)))
        s.p.add_init_script("if(!sessionStorage.getItem('teste-entrou')){sessionStorage.setItem('teste-entrou','1');sessionStorage.setItem('dassh-talent:pkce', JSON.stringify({v:'v',prov:'google',manter:false}))}")

    def abrir(s, modo='app', espera='.abas'):
        s.p.goto(f'http://127.0.0.1:{s.porta}/talent/app/?view={modo}&code=x'); s.p.wait_for_selector(espera); s.p.wait_for_timeout(600)

    def ir(s, aba): s.p.click(f'.abas [data-s={aba}]'); s.p.wait_for_timeout(500)
    def texto(s): return s.p.evaluate("[...document.querySelectorAll('main')].filter(e=>e.offsetParent).map(e=>e.innerText).join('\\n')")
    def casa(s, t): return s.p.locator('.pv-etapa', has_text=t).locator('b').inner_text()
    def num(s): return [x.inner_text() for x in s.p.locator('#inicio .pv-num').all()]

    def cap(s, nome, telas=3.4):
        s.i += 1; s.p.wait_for_timeout(150)
        if CAPS: s.p.screenshot(path=str(CAPS / f'{s.nome}-{s.i:02d}-{nome}.png'))
        larg, alt = s.p.evaluate("(()=>{const c=[...document.querySelectorAll('#conteudo,#perfil-view,#match-view')].filter(e=>e.offsetParent).pop();return [Math.max(document.documentElement.scrollWidth,c.scrollWidth-c.clientWidth+innerWidth),c.scrollHeight]})()")
        assert larg <= s.w, f'{nome}: vazou na largura ({larg} > {s.w})'
        assert alt <= s.h * telas, f'{nome}: rolagem longa demais ({alt}px)'
        if s.b.pausado or not s.b.config: ruim = re.findall('[^.\n]*' + PROMESSA + '[^.\n]*', s.texto(), re.I); assert not ruim, (nome, 'promete envio', ruim)
        assert not re.search('você (já )?se inscreveu|já me inscrevi|quero me inscrever', s.texto(), re.I), (nome, 'diz que a pessoa se inscreve')
        curtos = s.p.evaluate("[...document.querySelectorAll('.tt-abas span,.pv-acoes .btn,.pv-etapa span,.tt-seg span,.chip span,.kpi span,.btn')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent)"); assert not curtos, (nome, 'texto cortado', curtos)

    def fim(s): assert not s.erros, s.erros; s.cx.close()


def percurso(T, b, w, h, nome):
    t = T(b, w, h, nome); t.abrir(); p = t.p
    assert [a.inner_text().split('\n')[0] for a in p.locator('.abas a').all()] == ['Início', 'Match', 'Fazer', 'Minhas vagas', 'Perfil'] or p.locator('.abas a').count() == 5
    assert p.locator('.abas [data-s=fazer] .tq-badge').inner_text() == '4'
    assert t.num() == ['24', '3', '12', '4'], t.num(); t.cap('inicio')
    larg = p.evaluate("[...document.querySelectorAll('.abas a')].map(a=>Math.round(a.getBoundingClientRect().width))"); assert max(larg) - min(larg) <= 1, larg
    t.ir('match'); p.wait_for_selector('.te-card:not(.tm-next) .te-score'); p.wait_for_timeout(250); t.cap('match', 1.02)
    p.locator('.tm-action', has_text=re.compile(r'(?<!Não )Quero')).first.click(); p.wait_for_timeout(500)
    aviso = p.locator('.tm-message').inner_text(); assert ('pausado' in aviso) == bool(b.pausado and b.config), aviso; t.cap('match-quero', 1.02)
    t.ir('fazer'); p.wait_for_selector('.fz-lista, #fazer .tq-card, #fazer article'); t.cap('fazer', 4.5)
    t.ir('cands'); p.wait_for_selector('.pv-carta'); assert p.locator('.pv-carta').count() == 8
    assert [t.casa(x) for x in ('Inscrições enviadas', 'Na fila do robô', 'Em aberto', 'Descartadas')] == ['24', '15', '11', '9']; t.cap('minhas', 4.2)
    p.locator('.tt-cortes .chip', has_text='Hoje').click(); p.wait_for_timeout(150); assert p.locator('.pv-carta').count() == 3, p.locator('.pv-carta').all_inner_texts()
    p.locator('.pv-etapa', has_text='Na fila').click(); p.wait_for_timeout(200); assert p.locator('.pv-carta .te-score').count() >= 7; t.cap('fila', 4.2)
    p.locator('.pv-etapa', has_text='Em aberto').click(); p.wait_for_timeout(200); assert p.locator('.tt-cortes .chip').count() == 5; t.cap('em-aberto', 4.6)
    p.locator('.pv-etapa', has_text='Descartadas').click(); p.wait_for_timeout(200); p.get_by_role('button', name='Próxima').click(); p.wait_for_timeout(200); assert p.locator('.pv-carta').count() == 1
    p.locator('#app-cands .pv-busca').first.fill('hospital'); p.wait_for_timeout(400); assert all('Hospital' in x for x in p.locator('.pv-carta').all_inner_texts()); t.cap('busca', 4.2)
    p.locator('.pv-carta [data-ficha]').first.click(); p.wait_for_selector('dialog.ficha[open]'); p.wait_for_timeout(300); t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'{nome}-{t.i:02d}-ficha.png')); p.locator('.ficha-fechar').click(); p.wait_for_timeout(500)
    p.locator('.tt-seg button', has_text='Radar').click(); p.wait_for_selector('.pv-radar'); assert p.locator('.pv-radar').count() == 12 and p.locator('.abas [data-s=cands]').get_attribute('aria-current') == 'page'; t.cap('radar', 3.6)
    assert p.locator('.pv-radar', has_text='Só busca').get_by_role('button', name='Quero').count() == 0
    t.ir('perfil'); p.wait_for_timeout(500); t.cap('perfil', 2.4)
    t.ir('inicio'); p.locator('#inicio .kpi').nth(1).click(); p.wait_for_selector('.pv-carta'); assert p.locator('.pv-carta').count() == 3, 'enviadas hoje abre o recorte de hoje'
    t.ir('inicio'); p.locator('#inicio .pv-inicio .btn').click(); p.wait_for_timeout(300); assert p.evaluate("location.hash") == '#fazer'
    t.fim()


def pausado(T): percurso(T, Banco(pausado=True), 390, 844, 'pausado')
def ligado(T): percurso(T, Banco(pausado=False), 360, 740, 'ligado')
def sem_config(T): percurso(T, Banco(config=False), 390, 844, 'semconfig')


def vazio(T):
    t = T(Banco(vazio=True, pausado=True), nome='vazio'); t.abrir(); p = t.p
    assert t.num() == ['0', '0', '0', '0']; t.cap('inicio'); assert p.locator('.abas .tq-badge').is_hidden()
    for a in ('match', 'fazer', 'cands'): t.ir(a); p.wait_for_timeout(300); t.cap(a)
    for x in ('Na fila', 'Em aberto', 'Descartadas'): p.locator('.pv-etapa', has_text=x).click(); p.wait_for_timeout(150); assert p.locator('.pv-lista .pv-aviso').count() == 1
    t.fim()


def acoes(T):
    b = Banco(pausado=True); t = T(b, nome='acoes'); t.abrir(); p = t.p; msg = lambda: p.locator('#app-cands .pv-msg:visible').inner_text()
    t.ir('cands'); p.locator('.tt-seg button', has_text='Radar').click(); p.wait_for_selector('.pv-radar'); um = p.locator('.pv-radar').first
    no = um.element_handle(); outro = p.locator('.pv-radar').nth(3).element_handle()
    um.get_by_role('button', name='Quero').click(); p.wait_for_timeout(250); assert 'Na fila do robô' in um.inner_text() and 'pausado' in msg(), msg(); t.cap('quero', 3.7)
    assert outro.evaluate('e=>e.isConnected'), 'só a linha mexida é redesenhada'
    p.locator('.pv-msg:visible .te-link').click(); p.wait_for_timeout(300); assert um.get_by_role('button', name='Quero').count() == 1
    b.recusar = True; um.get_by_role('button', name='Quero').click(); p.wait_for_timeout(300); assert 'Não deu' in msg() and um.get_by_role('button', name='Quero').count() == 1; t.cap('recusa', 3.7)
    b.recusar = False; p.locator('.pv-msg:visible .te-link').click(); p.wait_for_timeout(300); assert 'Na fila do robô' in um.inner_text()
    p.locator('.tt-seg button', has_text='Minhas vagas').click(); p.locator('.pv-etapa', has_text='Na fila').click(); p.wait_for_timeout(250); assert t.casa('Na fila') == '15'
    p.get_by_role('button', name='Tirar da fila').first.click(); p.wait_for_timeout(250); assert t.casa('Na fila') == '14' and 'saiu da fila' in msg(); t.cap('tirou', 4.2)
    p.locator('.pv-msg:visible .te-link').click(); p.wait_for_timeout(300); assert t.casa('Na fila') == '15'
    p.click('#sair'); p.wait_for_selector('dialog[open]'); t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'acoes-{t.i:02d}-sair.png')); p.locator('dialog[open] [data-n]').click(); assert p.locator('.abas').is_visible()
    t.fim()


def sem_rede(T):
    b = Banco(); t = T(b, nome='semrede'); t.abrir(); p = t.p; b.fora = True
    t.ir('cands'); p.locator('.tt-seg button', has_text='Radar').click(); p.wait_for_selector('.pv-aviso'); t.cap('radar-erro'); assert 'Tentar de novo' in t.texto()
    b.fora = False; p.locator('#app-cands').get_by_role('button', name='Tentar de novo').click(); p.wait_for_selector('.pv-radar')
    b.fora = True; t.ir('inicio'); p.click('#atualizar-vivo'); p.wait_for_timeout(700); assert 'Falha ao atualizar' in p.locator('.tt-pe').inner_text() and t.num()[0] == '24'; t.cap('inicio-falha')
    b.fora = False; p.click('#atualizar-vivo'); p.wait_for_timeout(700); assert 'Atualizado às' in p.locator('.tt-pe').inner_text(); t.fim()


def esqueleto(T):
    b = Banco(); b.lento = True; t = T(b, nome='esqueleto', movimento='no-preference'); t.abrir(); p = t.p
    t.ir('cands'); p.locator('.tt-seg button', has_text='Radar').click(); p.wait_for_timeout(300); t.cap('radar')
    an = p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest('#app-cands')&&a.effect.target.offsetParent).map(a=>[a.effect.getTiming().duration,a.startTime])"); assert an and all(d % 1600 == 0 for d, _ in an) and len({s for _, s in an}) == 1, an
    for f in b.presas: f()
    p.wait_for_selector('.pv-radar'); t.fim()


def banco_atual(T):
    """Produção hoje: sem a coluna vagas_esperando e sem talent_vaga_desistir. Nada pode dar erro nem mostrar botão que não funciona."""
    for novo in (False, True):
        b = Banco(pausado=True, novo=novo, candidatura=True); t = T(b, nome='banco-' + ('novo' if novo else 'atual')); t.abrir(); p = t.p
        assert t.num() == ['24', '3', '12', '5'], t.num(); assert p.locator('.tq-badge').inner_text() == '5' and p.locator('#inicio .pv-inicio .btn').inner_text() == 'Responder 5 vagas'; t.cap('inicio')
        t.ir('fazer'); p.locator('.fz-vaga', has_text='Indústria Candeia').locator('.fz-vaga-b').click(); p.wait_for_timeout(400)
        tem = p.get_by_role('button', name='Desistir desta vaga').count(); assert tem == int(novo), (novo, tem); t.cap('fazer-vaga')
        assert 'Indústria Candeia' in t.texto() and 'Supervisor de Redes' in t.texto()
        assert not re.search('não (existe|encontr)|erro|falh', t.texto(), re.I)
        if novo:
            p.get_by_role('button', name='Desistir desta vaga').click(); p.get_by_role('button', name='Desistir', exact=True).click(); p.wait_for_timeout(400); assert p.locator('.tq-badge').inner_text() == '4' and ('talent_vaga_desistir', dict(p_source_key='Gupy:candidatura:777')) in b.chamadas
        else: assert not any(c[0] == 'talent_vaga_desistir' and c[1] for c in b.chamadas)
        t.fim()


def onboarding(T):
    """O titular já configurado nunca é jogado no onboarding, mas pode abrir e rever pelo Perfil, com as respostas dele, e sair sem mudar nada."""
    b = Banco(pausado=True); t = T(b, nome='onboarding'); t.abrir(); p = t.p; p.wait_for_timeout(500); assert p.locator('.ob').count() == 0, 'não força quem já configurou'
    t.ir('perfil'); p.locator('#tp-aba-ajustes').click(); p.get_by_text('Minha busca').click(); p.wait_for_timeout(400); t.cap('perfil-busca', 2)
    p.get_by_text('Rever configuração inicial').first.click(); p.wait_for_selector('.ob'); p.wait_for_timeout(700)
    CAPS and p.screenshot(path=str(CAPS / 'onboarding-00-comecar.png')); p.locator('.ob').get_by_text('Só rever as respostas').click(); p.wait_for_timeout(600)
    antes = len([c for c in b.chamadas if c[1]])
    for i in range(3):
        t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'onboarding-{t.i:02d}-passo.png')); assert p.evaluate("document.querySelector('.ob').scrollWidth") <= t.w
        if i < 2: p.locator('.ob-principal').click(); p.wait_for_timeout(600)
    p.locator('.ob [aria-label="Fechar sem salvar"]').click(); p.wait_for_timeout(700); assert p.locator('.ob').count() == 0
    assert not any(c[0] == 'talent_perfil_revisoes' and c[1] for c in b.chamadas), 'rever não grava perfil novo'
    assert p.locator('.abas').is_visible(); t.ir('inicio'); assert t.num()[0] == '24'; t.fim()


def computador(T):
    t = T(Banco(), 1366, 768, 'pc'); t.abrir('portal', '#cands, .mesa-topo'); t.p.wait_for_timeout(500); t.i += 1; CAPS and t.p.screenshot(path=str(CAPS / 'pc-01-portal.png'))
    assert t.p.locator('#app-cands').count() == 0; t.fim()
    t = T(Banco(), 1366, 768, 'pc-app'); t.abrir('app'); t.cap('inicio'); t.ir('cands'); t.cap('minhas', 5); t.p.click('.abas [data-s=inicio]'); t.p.click('#view-toggle'); t.p.wait_for_timeout(600); assert t.p.locator('body.mobile-product').count() == 0; t.fim()


def troca(T, convidado=False):
    """App instalado aberto na versão antiga; sai uma nova. Não recarrega com texto digitado; depois passa sozinho, ainda logado."""
    pasta = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(RAIZ / 'talent', pasta / 'talent', ignore=shutil.ignore_patterns('testes', '__pycache__'))
    srv, porta = servir(pasta)
    try:
        if convidado:
            conv = {'__file__': str(pathlib.Path(__file__).with_name('convidado-tela.py'))}; exec(pathlib.Path(conv['__file__']).read_text(encoding='utf-8').split('\nclass Tela')[0], conv); b = conv['Banco']()
        else: b = Banco()
        t = T(b, nome='troca', sw='allow', porta=porta); t.abrir(espera='.pilot-nav' if convidado else '.abas'); p = t.p; p.evaluate('navigator.serviceWorker.ready'); p.wait_for_timeout(500)
        if convidado: p.locator('.pilot-tab', has_text='Radar').click()
        else: p.evaluate("location.hash='#operacao'")
        p.wait_for_selector('.pv-radar'); campo = p.locator('.pv-busca:visible'); campo.fill('nuvem')
        app = pasta / 'talent/app'
        for f in ('index.html', 'sw.js'):
            x = (app / f).read_text(encoding='utf-8'); x = re.sub(r'app\.js\?v=\d+', 'app.js?v=999', x); x = re.sub(r'talent-casco-v\d+', 'talent-casco-v999', x); (app / f).write_text(x, encoding='utf-8', newline='')
        volta = "document.dispatchEvent(new Event('visibilitychange'))"; novo = "!!document.querySelector('script[src=\"app.js?v=999\"]')"
        p.evaluate(volta); p.wait_for_timeout(6500); assert campo.input_value() == 'nuvem' and not p.evaluate(novo), 'recarregou com texto digitado'
        entradas = sum(c[0] == 'token' for c in b.chamadas)
        campo.fill(''); campo.evaluate('e=>e.blur()'); p.wait_for_timeout(400); p.evaluate(volta)
        for _ in range(40):  # a CSP do app não deixa o wait_for_function rodar
            try:
                if p.evaluate(novo): break
            except Exception: pass  # a página está trocando
            p.wait_for_timeout(300)
        assert p.evaluate(novo), 'não passou para a versão nova'; p.wait_for_selector('.pilot-nav' if convidado else '.abas', timeout=15000); p.wait_for_timeout(800)
        assert sum(c[0] == 'token' for c in b.chamadas) == entradas, 'pediu login de novo'
        if not convidado: assert p.evaluate('location.hash') == '#operacao' and p.locator('.pv-radar').count(), 'volta para a mesma tela'
        p.evaluate(volta); p.wait_for_timeout(6500); assert p.evaluate("performance.getEntriesByType('navigation').length") == 1 and p.evaluate(novo)
        if not convidado: t.cap('depois', 4)
        # sem rede o app instalado ainda abre (casco guardado)
        srv.shutdown(); srv.server_close(); p.reload(); p.wait_for_timeout(1500); assert p.evaluate(novo) and p.evaluate("document.querySelectorAll('#raiz button').length"), 'sem rede o casco não abriu'; t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'troca-{t.i:02d}-sem-rede.png')); t.erros.clear(); t.fim()
    finally: srv.shutdown(); shutil.rmtree(pasta, ignore_errors=True)


def troca_convidado(T): troca(T, True)


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass


def servir(raiz):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(raiz))); threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv, srv.server_address[1]


def evidencia(T):
    """Cartão de evidência centralizado e inteiro na tela, sem rolagem, do celular pequeno ao computador; cargo e empresa padronizados."""
    for w, h, nome in [(320, 568, 'ev320'), (360, 640, 'ev360'), (390, 844, 'ev390'), (844, 390, 'evdeitado'), (768, 1024, 'evtablet')]:
        b = Banco(pausado=True); v = b.vagas[0]
        v.update(vaga='12977564 - ANALISTA DE SUPORTE TÉCNICO SR 🚀', empresa='Conecte seu talento a projetos que impulsionam a pesquisa, a educação e a inovação no Brasil e no mundo. Vem para a RNP!')
        v['ficha'].update(jornada='Segunda a sexta', salario_anunciado='Não divulgado', pretensao_enviada='R$ 12.500 CLT', recibo_url='https://exemplo.invalid/candidatura/1', funcoes='Atender chamados de infraestrutura, acompanhar servidores e redes, documentar soluções e apoiar os times de projeto na implantação de novos ambientes.')
        t = T(b, w, h, nome); t.abrir(espera='#inicio'); p = t.p
        assert 'Analista de Suporte Técnico Sênior' in p.locator('#inicio').inner_text() and 'RNP' in p.locator('#inicio').inner_text() and 'ANALISTA' not in p.locator('#inicio').inner_text(), 'cargo padronizado no Início'
        p.get_by_text('Analista de Suporte Técnico Sênior').first.click(); p.locator('dialog.ficha[open]').get_by_role('button', name='evid').first.click()
        p.wait_for_selector('#ev-zoom:visible'); p.wait_for_function("document.querySelector('#ev-previa').naturalWidth>0"); p.wait_for_timeout(250)
        CAPS and p.screenshot(path=str(CAPS / f'{nome}-evidencia.png'))
        m = p.evaluate("""(()=>{const d=document.querySelector('#dialog-evidencia'),r=d.getBoundingClientRect(),i=document.querySelector('#ev-previa').getBoundingClientRect(),q=document.querySelector('.ev-quadro').getBoundingClientRect(),W=document.documentElement.clientWidth;
          return {torto:Math.abs(r.left-(W-r.right)),alto:Math.abs(r.top-(innerHeight-r.bottom)),fora:r.top<0||r.left<0||r.bottom>innerHeight||r.right>W,rola:d.scrollHeight>d.clientHeight+1||d.scrollWidth>d.clientWidth+1,img:Math.abs((i.left+i.right)-(q.left+q.right))/2,cortada:i.bottom>q.bottom+1||i.right>q.right+1,
          botoes:[...d.querySelectorAll('button')].every(b=>{const x=b.getBoundingClientRect();return x.bottom<=innerHeight&&x.right<=W&&x.height>=40})}})()""")
        assert m['torto'] <= 1 and m['alto'] <= 1 and m['img'] <= 1 and not m['fora'] and not m['rola'] and not m['cortada'] and m['botoes'], (nome, m)
        p.locator('#ev-zoom').click(); p.wait_for_timeout(150); assert p.evaluate("(()=>{const q=document.querySelector('.ev-quadro'),d=document.querySelector('#dialog-evidencia').getBoundingClientRect();return q.scrollWidth>q.clientWidth&&d.bottom<=innerHeight})()"), 'ampliada rola só dentro do quadro'
        p.locator('#ev-zoom').click(); p.locator('#ev-fechar').click(); p.wait_for_selector('#dialog-evidencia', state='detached'); t.fim()


CENARIOS = [evidencia, banco_atual, onboarding, pausado, ligado, sem_config, vazio, acoes, sem_rede, esqueleto, computador, troca, troca_convidado]
if __name__ == '__main__':
    pontos = [c for c in SO if c not in {f.__name__ for f in CENARIOS}]; assert not pontos, pontos
    if CAPS: CAPS.mkdir(parents=True, exist_ok=True)
    srv, porta0 = servir(RAIZ); ruins = 0
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        for c in CENARIOS:
            if SO and c.__name__ not in SO: continue
            abertas = []
            def T(b, w=390, h=844, nome='t', porta=porta0, **k): x = Tela(nav, porta, b, w, h, nome, **k); abertas.append(x); return x
            try: c(T); print('ok ', c.__name__, flush=True)
            except Exception as e:
                ruins += 1; print('FALHOU', c.__name__, str(e)[:700], [x.erros for x in abertas], flush=True); print(traceback.format_exc().splitlines()[-4:], flush=True)
                if CAPS and abertas:
                    try: abertas[-1].p.screenshot(path=str(CAPS / f'FALHA-{c.__name__}.png'))
                    except Exception: pass
                for x in abertas:
                    try: x.cx.close()
                    except Exception: pass
        nav.close()
    srv.shutdown(); sys.exit(bool(ruins))
