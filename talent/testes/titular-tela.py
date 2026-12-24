"""Teste das telas do titular (conta com robô) no celular, com API simulada (dados fictícios, nada sai da máquina).
Uso: python talent/testes/titular-tela.py [pasta-das-capturas] [cenario ...]   (precisa de playwright + chromium)"""
import functools, http.server, pathlib, re, shutil, sys, tempfile, threading, traceback
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from titular_dados import Banco, EMP, CARGO, cartoes
http.server.ThreadingHTTPServer.request_queue_size = 128

RAIZ = pathlib.Path(__file__).resolve().parents[2]
CAPS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
SO = sys.argv[2:]
PROMESSA = r'(rob[ôo] (vai se inscrever|se inscreve|envia)|foi para a fila|inscri[çc][ãa]o autom[áa]tica ligada)'


class Tela:
    def __init__(s, nav, porta, banco, w=390, h=844, nome='t', sw='block', movimento='reduce'):
        s.b, s.w, s.h, s.nome, s.i, s.porta, s.erros = banco, w, h, nome, 0, porta, []
        s.cx = nav.new_context(viewport=dict(width=w, height=h), service_workers=sw, reduced_motion=movimento, has_touch=w < 700, locale='pt-BR')
        s.cx.route(lambda u: not u.startswith('http://127.0.0.1:'), banco.tratar)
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
    assert not re.search('radar', t.texto(), re.I) and not p.locator('#app-cands .tt-seg').count(), 'o Radar trabalha por trás, sem tela'
    p.evaluate("location.hash='#operacao'"); p.wait_for_timeout(300); assert p.locator('#app-cands').is_visible() and p.locator('.abas [data-s=cands]').get_attribute('aria-current') == 'page', 'link antigo cai em Minhas vagas'
    assert not [c for c in b.chamadas if 'talent_radar_por_perfil' in str(c) or 'talent_cloud_radar?select=source_key,portal,empresa,id_vaga' in str(c)], 'baixou o radar inteiro'
    t.ir('perfil'); p.wait_for_timeout(500); t.cap('perfil', 2.4)
    t.ir('inicio'); p.locator('#inicio .kpi').nth(1).click(); p.wait_for_selector('.pv-carta'); assert p.locator('.pv-carta').count() == 3, 'enviadas hoje abre o recorte de hoje'
    t.ir('inicio'); p.locator('#inicio .pv-inicio .btn.grande').click(); p.wait_for_timeout(300); assert p.evaluate("location.hash") == '#fazer'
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
    t.ir('cands'); p.locator('.pv-etapa', has_text='Na fila').click(); p.wait_for_timeout(250); assert t.casa('Na fila') == '14'
    b.recusar = True; p.get_by_role('button', name='Tirar da fila').first.click(); p.wait_for_timeout(300); assert 'Não deu' in msg() and t.casa('Na fila') == '14', msg(); t.cap('recusa', 4.2); b.recusar = False
    p.get_by_role('button', name='Tirar da fila').first.click(); p.wait_for_timeout(250); assert t.casa('Na fila') == '13' and 'saiu da fila' in msg(); t.cap('tirou', 4.2)
    p.locator('.pv-msg:visible .te-link').click(); p.wait_for_timeout(300); assert t.casa('Na fila') == '14'
    p.click('#sair'); p.wait_for_selector('dialog[open]'); t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'acoes-{t.i:02d}-sair.png')); p.locator('dialog[open] [data-n]').click(); assert p.locator('.abas').is_visible()
    t.fim()


def sem_rede(T):
    b = Banco(); t = T(b, nome='semrede'); t.abrir(); p = t.p; b.fora = True
    b.fora = True; t.ir('inicio'); p.click('#atualizar-vivo'); p.wait_for_timeout(700); assert 'Falha ao atualizar' in p.locator('.tt-pe').inner_text() and t.num()[0] == '24'; t.cap('inicio-falha')
    assert not p.locator('.abrir-bo').count() and not p.locator('#view-toggle').is_visible()
    b.fora = False; p.click('#atualizar-vivo'); p.wait_for_timeout(700); assert 'Atualizado às' in p.locator('.tt-pe').inner_text(); t.fim()


def esqueleto(T):
    b = Banco(); b.lento = True; t = T(b, nome='esqueleto', movimento='no-preference'); t.abrir(); p = t.p
    t.ir('cands'); p.locator('.pv-etapa', has_text='Na fila').click(); p.wait_for_timeout(300); t.cap('fila')
    an = p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest('#app-cands')&&a.effect.target.offsetParent).map(a=>[a.effect.getTiming().duration,a.startTime])"); assert an and all(d % 1600 == 0 for d, _ in an) and len({s for _, s in an}) == 1, an
    for f in b.presas: f()
    p.wait_for_selector('.pv-carta'); t.fim()


def banco_atual(T):
    """Produção hoje: sem a coluna vagas_esperando e sem talent_vaga_desistir. Nada pode dar erro nem mostrar botão que não funciona."""
    for novo in (False, True):
        b = Banco(pausado=True, novo=novo, candidatura=True); t = T(b, nome='banco-' + ('novo' if novo else 'atual')); t.abrir(); p = t.p
        assert t.num() == ['24', '3', '12', '5'], t.num(); assert p.locator('.tq-badge').inner_text() == '5' and p.locator('#inicio .pv-inicio .btn.grande').inner_text() == 'Responder 5 vagas'; t.cap('inicio')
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
        if convidado: p.evaluate("(()=>{const i=document.createElement('input');i.type='search';i.className='pv-busca';i.style.cssText='width:200px;height:40px';(document.querySelector('main')||document.body).prepend(i)})()")  # o convidado não tem busca própria fora do Perfil
        else: p.evaluate("location.hash='#cands'")
        p.wait_for_selector('.pv-busca:visible'); campo = p.locator('.pv-busca:visible'); campo.fill('nuvem')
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
        if not convidado: assert p.evaluate('location.hash') == '#cands' and p.locator('.pv-carta').count(), 'volta para a mesma tela'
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


def telinha(T):
    """Robô ao vivo: cabe inteira do celular pequeno ao computador, com nome comprido, várias vagas ao mesmo tempo e sem rede; tudo na mesma batida. A janela flutuante e a imagem são provadas em aovivo-tela.py; o robô de verdade, em robo/tests/test_ao_vivo.py, no repositório do Talent."""
    LONGO = dict(empresa='Companhia Brasileira de Serviços Compartilhados e Tecnologia do Grupo Mirante', vaga='Especialista em Infraestrutura, Redes, Nuvem e Segurança da Informação Sênior')
    sessao = lambda i, **k: dict(dict(id=f'00000000-0000-4000-8000-00000000000{i}', empresa=EMP[i], vaga=CARGO[i % 5], portal='gupy', ensaio=False, etapa='perguntas', coberta=False, etapa_ha=3, comecou_ha=30, sinal_ha=1), **k)
    base = dict(robo=True, pausado=False, proxima='2099-01-01T12:25:00Z', cheio=False, sessoes=[], ultima=dict(id='00000000-0000-4000-8000-0000000000ff', em='2026-12-22T21:40:00Z', etapa=None, resultado='enviada', ensaio=False, portal='gupy', **LONGO), imagem=None)
    casos = [('parado', base), ('pausado', dict(base, pausado=True, proxima=None, ultima=None)), ('esperando-imagem', dict(base, sessoes=[sessao(1, ensaio=True, **LONGO)])), ('coberta', dict(base, sessoes=[sessao(1, etapa='login')])),
             ('tres', dict(base, sessoes=[sessao(1), sessao(2, etapa='confirmacao'), sessao(3, **LONGO)])), ('cheio', dict(base, cheio=True, sessoes=[sessao(4)])),
             ('quatro', dict(base, sessoes=[sessao(1), sessao(2, etapa='confirmacao'), sessao(3, **LONGO), sessao(4)])), ('cinco', dict(base, sessoes=[sessao(i) for i in range(1, 6)]))]
    for w, h, nome in [(320, 568, 'av320'), (390, 844, 'av390'), (844, 390, 'avdeitado'), (768, 1024, 'avtablet'), (1366, 768, 'avpc')]:
        b = Banco(pausado=True); b.vivo = casos[0][1]; t = T(b, w, h, nome, movimento='no-preference'); t.abrir('app' if w < 1300 else 'portal', '.abas' if w < 1300 else '.mesa-topo'); p = t.p
        if w < 1300: p.wait_for_selector('.av-robo .btn:visible'); assert p.locator('.av-robo .btn').bounding_box()['height'] >= 44; p.locator('.av-robo .btn').click()
        else: p.locator('[data-ao-vivo]').click()
        p.locator('.fl-win [data-a=expandir]').click(); p.wait_for_selector('dialog.av[open]')
        for caso, r in casos:
            b.vivo = r; p.wait_for_timeout(3300 if caso != 'parado' else 900); t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'{nome}-{t.i:02d}-{caso}.png'))
            m = p.evaluate("""(()=>{const d=document.querySelector('dialog.av'),r=d.getBoundingClientRect(),W=document.documentElement.clientWidth,c=d.querySelector('.av-corpo');
              return {fora:r.top<0||r.left<0||r.bottom>innerHeight+1||r.right>W+1,vaza:c.scrollWidth>c.clientWidth+1||d.scrollWidth>d.clientWidth+1,fecha:d.querySelector('.ficha-fechar').getBoundingClientRect().top>=0,
              sobrepostos:[...c.querySelectorAll('.av-destaque>*,.av-outros')].filter(e=>e.offsetParent).map(e=>[e.className,e.getBoundingClientRect()]).flatMap(([a,x],i,l)=>l.slice(i+1).filter(([,y])=>x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1).map(([b])=>a+' x '+b)),
              cortados:[...d.querySelectorAll('.av-fases li,.btn,.av-aviso b,.av-aviso span,.av-vaga b,.av-parado dd,.av-topo p')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),estado:d.dataset.estado,texto:d.innerText}})()""")
            assert not m['fora'] and not m['vaza'] and m['fecha'] and not m['cortados'] and not m['sobrepostos'], (nome, caso, m)
            assert {'parado': '18h40', 'pausado': 'Nada é enviado durante a pausa', 'esperando-imagem': 'nada é enviado', 'coberta': 'Tela coberta', 'tres': 'Respondendo às perguntas', 'cheio': '4 aparelhos', 'quatro': 'Respondendo às perguntas', 'cinco': 'Respondendo às perguntas'}[caso] in m['texto'], (nome, caso, m['texto'])
            if caso in ('tres', 'quatro', 'cinco'):  # robôs em paralelo: os cartões alinham nas duas bordas e têm área de toque
                cx = p.evaluate("(()=>{const o=document.querySelector('.av-outros'),r=o.getBoundingClientRect();return {l:Math.round(r.left),d:Math.round(r.right),c:[...o.children].map(b=>{const x=b.getBoundingClientRect();return [Math.round(x.left),Math.round(x.right),Math.round(x.top),x.width,x.height]})}})()")
                for topo in {c[2] for c in cx['c']}: linha = [c for c in cx['c'] if c[2] == topo]; assert abs(min(c[0] for c in linha) - cx['l']) <= 1 and abs(max(c[1] for c in linha) - cx['d']) <= 1 and max(c[3] for c in linha) - min(c[3] for c in linha) <= 1, (nome, caso, cx)
                assert all(c[4] >= 44 and c[3] >= 80 for c in cx['c']), (nome, caso, cx)
            an = p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest('dialog.av')&&a.effect.target.checkVisibility()).map(a=>[a.effect.getTiming().duration,a.startTime])"); assert an and all(d % 1600 == 0 for d, _ in an) and len({s for _, s in an}) == 1, (nome, caso, an)
        if caso and w == 390:
            b.vivo = casos[4][1]; p.wait_for_timeout(1200); assert p.locator('.av-robozinho').count() == 2; p.locator('.av-robozinho', has_text='Enviando').click(); p.wait_for_timeout(1300); assert 'Enviando e esperando' in p.locator('dialog.av .av-vaga').inner_text()
            b.fora = True; p.wait_for_timeout(5200); t.i += 1; CAPS and p.screenshot(path=str(CAPS / f'{nome}-{t.i:02d}-semrede.png')); assert 'segue trabalhando' in p.locator('dialog.av').inner_text()
            b.fora = False; p.locator('dialog.av').get_by_role('button', name='Tentar de novo').click(); p.wait_for_timeout(900); assert p.locator('dialog.av .av-erro').is_hidden()
        antes = len(b.chamadas); p.keyboard.press('Escape'); p.wait_for_timeout(600); assert p.locator('dialog.av').count() == 0 and p.locator('.fl-win').is_visible(); p.keyboard.press('Escape'); p.wait_for_timeout(600); assert p.locator('.fl-aba').is_visible() and not p.locator('.fl-win').is_visible(); assert any(c[0] == 'talent_ao_vivo' and c[1] and c[1].get('p_chave') == '' for c in b.chamadas[antes:]), 'avisa que fechou'
        olha = lambda: len([c for c in b.chamadas if c[0] == 'talent_ao_vivo' and c[1].get('p_olho')]); depois = olha(); p.wait_for_timeout(2500); assert olha() == depois, 'recolhida, não pede mais imagem'
        t.fim()
    b = Banco(pausado=True); t = T(b, nome='avsem'); t.abrir(); assert t.p.locator('.av-robo').inner_text().startswith('Pausado') and t.p.locator('.av-robo .btn').is_hidden(); n = len([c for c in b.chamadas if c[0] == 'talent_ao_vivo']); t.ir('match'); t.ir('inicio'); assert len([c for c in b.chamadas if c[0] == 'talent_ao_vivo']) == n == 1, 'servidor sem a telinha: pergunta uma vez só'; t.fim()


def pendencias(T):
    """O que travou o robô aparece no Início, na telinha parada e em Fazer, com o mesmo número."""
    vivo = dict(robo=True, pausado=False, proxima='2099-01-01T12:25:00Z', cheio=False, sessoes=[], ultima=dict(id=None, em='2026-12-22T21:40:00Z', etapa=None, resultado='cancelada', ensaio=False, portal='gupy', empresa=EMP[1], vaga=CARGO[0]), imagem=None)
    for w, h, modo in [(320, 568, 'app'), (390, 844, 'app'), (844, 390, 'app'), (1366, 768, 'portal')]:
        b = Banco(pausado=True, cartoes=cartoes()); b.vivo = vivo; t = T(b, w, h, f'pend{w}'); t.abrir(modo, '.abas' if modo == 'app' else '.mesa-topo'); p = t.p
        assert p.locator('[data-s=fazer] .tq-badge').inner_text() == '8'
        if modo == 'app':
            assert t.num()[3] == '8'; assert p.locator('#inicio .pv-inicio .btn.grande').inner_text() == 'Resolver 8 pendências'
            if h > 500: t.cap('inicio')
            p.locator('.av-robo .btn').click()
        else: p.locator('[data-ao-vivo]').click()
        p.locator('.fl-win [data-a=expandir]').click(); p.wait_for_selector('dialog.av .av-espera:visible'); assert '8 pendências esperando você' in p.locator('dialog.av .av-espera').inner_text() and 'Última atividade' not in p.locator('dialog.av').inner_text(), 'inscrição de outro caminho não é atividade do robô'; t.i += 1; p.wait_for_timeout(300); CAPS and p.screenshot(path=str(CAPS / f'pend{w}-{t.i:02d}-telinha.png'))
        m = p.evaluate("(()=>{const d=document.querySelector('dialog.av'),r=d.getBoundingClientRect(),c=d.querySelector('.av-corpo');return [r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,c.scrollWidth<=c.clientWidth+1]})()"); assert all(m), (w, m)
        p.locator('dialog.av .av-espera .btn').click(); p.wait_for_selector('dialog.av', state='detached'); p.wait_for_selector('.dc-cartao:visible'); assert p.evaluate('location.hash') == '#fazer'
        if modo == 'app' and h > 500: t.cap('fazer', 6)
        t.fim()


def assinatura(T):
    for plano, w, h, tem in (('ilimitado', 390, 844, 'Até 4 robôs ao mesmo tempo'), ('plus', 360, 640, '3 de 15 inscrições'), (None, 1366, 768, 'Sem assinatura ativa')):
        b = Banco(); b.plano = plano; t = T(b, w, h, 'plano-' + str(plano)); t.abrir(); p = t.p
        def abrir():
            if w < 1100: t.ir('perfil')
            else: p.locator('.abas [data-s=perfil]').click()
            p.locator('#tp-aba-ajustes').click(); linha = p.get_by_text('Minha assinatura').first
            if not linha.is_visible(): p.locator('.tp-grupo', has_text='Minha assinatura').locator('.tp-gaveta').click()
            linha.click()
        b.recusar = True; abrir(); p.wait_for_selector('.tb-plano [role=alert]'); assert not p.locator('.tb-niveis').count()
        b.recusar = False; p.locator('.tb-plano button').click(); p.wait_for_selector('.tb-nivel'); assert tem in p.locator('.tb-plano').inner_text(), p.locator('.tb-plano').inner_text()
        assert p.locator('.tb-nivel').count() == 4 and p.locator('.tb-nivel[data-atual]').count() == (1 if plano else 0) and 'R$' not in p.locator('#perfil-view').inner_text()
        if w < 1100: t.cap('assinatura', 1.6)
        elif CAPS: p.screenshot(path=str(CAPS / 'plano-pc.png'))
        t.erros[:] = [e for e in t.erros if '500' not in str(e)]; t.fim()


CENARIOS = [assinatura, telinha, pendencias, evidencia, banco_atual, onboarding, pausado, ligado, sem_config, vazio, acoes, sem_rede, esqueleto, computador, troca, troca_convidado]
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
