"""Teste de tela de "Minha busca" com botões e chaves: retorno em cada toque, erro com volta, texto antigo preservado.
API simulada e dados fictícios. Uso: python talent/testes/regras-tela.py [pasta-das-capturas] [cenario ...]"""
import functools, http.server, importlib.util, json, pathlib, re, sys, threading, traceback
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('base', AQUI / 'onboarding-tela.py'); base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
CAPS, SO = base.CAPS, base.SO
if CAPS: CAPS.mkdir(parents=True, exist_ok=True)
EM_BREVE = ['Portal Exemplo %d' % i for i in range(1, 9)]
base.CATALOGO[:] = [dict(codigo=c, nome=n, ativo=True, busca=b, inscricao=i) for c, n, b, i in [('greenhouse', 'Greenhouse', True, False), ('gupy', 'Gupy', True, True), ('lever', 'Lever', True, False)]] + \
    [dict(codigo='ex%d' % i, nome=n, ativo=True, busca=False, inscricao=False) for i, n in enumerate(EM_BREVE)]
FIXAS = 'Não duplicar candidaturas, não enviar com requisitos obrigatórios não confirmados, não realizar testes seletivos ou entrevistas.'
ANTIGA = dict(base.REVISAO, escopo='rj_metropolitano', localidades='Rio de Janeiro e região metropolitana; remoto elegível ao Brasil', regimes=['CLT', 'PJ'],
    jornada='Verificar carga, escala, deslocamento e disponibilidade específica; não presumir aceitação.',
    prioridades='Priorizar infraestrutura, cloud Azure/AWS, redes, coordenação e supervisão. Suporte inclusive júnior quando for perto de casa.', exclusoes=FIXAS)


class Banco(base.Banco):
    cai = None; demora = 0
    def tratar(s, route):
        if s.cai and route.request.method == 'POST' and route.request.url.split('?')[0].endswith('/talent_perfil_revisoes'):
            s.chamadas.append(('POST', 'caiu', None))
            return route.abort() if s.cai == 'rede' else s.j(route, dict(message='x'), s.cai)
        return super().tratar(route)


def tela(nav, porta, w=390, h=844, nome='busca', rev=ANTIGA, mov='reduce'):
    b = Banco(nome='Ciclana', revisao=dict(rev)); b.linha = dict(b.vazia(), **base.PERFIL, onboarding_concluido_em='2026-12-01T10:00:00Z')
    t = base.Tela(nav, porta, b, w, h, nome, mov); t.abrir(); t.p.wait_for_timeout(400); entrar(t); return b, t, t.p

def entrar(t):
    t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.vt'); t.p.wait_for_timeout(200); t.p.locator('#tp-aba-ajustes').click()

def pagina(t, nome):
    if t.p.locator('.tp-back').is_visible(): t.p.locator('.tp-back').click()
    if not t.p.locator('.tp-row:visible', has_text=nome).count(): t.p.locator('.tp-gaveta', has_text='Minha busca').click()
    t.p.locator('.tp-row:visible', has_text=nome).first.click(); t.p.wait_for_timeout(150)

def chave(p, nome): return p.get_by_role('switch', name=re.compile('^' + re.escape(nome)))
def lig(e): return e.get_attribute('aria-checked') == 'true'
def chip(p, grupo, nome): return p.get_by_role('group', name=grupo, exact=True).get_by_role('button', name=nome, exact=True)
def marc(e): return e.get_attribute('aria-pressed') == 'true'
def aviso(p, texto): p.wait_for_function("x => { const e=document.querySelector('.rg-aviso'); return e && !e.hidden && e.textContent.includes(x) }", arg=texto, timeout=6000)
def salvo(p): aviso(p, 'Salvo')

def inteira(t, nome):
    """Folha da página toda, com a tela esticada, para conferir nada cortado."""
    p = t.p; cortados = p.evaluate("""[...document.querySelectorAll('.tp-editor *')].filter(e=>e.offsetParent&&!['INPUT','I'].includes(e.tagName)&&e.children.length<9&&(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline'||e.tagName==='TEXTAREA'&&e.scrollHeight>e.clientHeight+3)).map(e=>e.className+'|'+e.textContent.slice(0,40))""")
    assert not cortados, (nome, cortados)
    baixos = p.evaluate("[...document.querySelectorAll('.tp-form button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43).map(e=>e.textContent)"); assert not baixos, baixos
    larg = p.evaluate("document.documentElement.scrollWidth"); assert larg <= t.w + 1, larg
    if not CAPS: return
    alt = p.evaluate("Math.ceil(Math.max(document.querySelector('.tp-shell').getBoundingClientRect().height+320, 700))"); vp = p.viewport_size
    p.set_viewport_size(dict(width=t.w, height=min(alt, 3600))); p.wait_for_timeout(200); t.i += 1; p.screenshot(path=str(CAPS / f'{t.nome}-{t.i:02d}-{nome}.png')); p.set_viewport_size(vp); p.wait_for_timeout(120)


def antigo_preservado(T):
    """Abrir e sair não grava. Um toque muda só o que foi tocado."""
    for w, h, nome in ((390, 844, 'antigo390'), (360, 740, 'antigo360')):
        b, t, p = T(w=w, h=h, nome=nome)
        pagina(t, 'Localização'); inteira(t, 'local'); assert p.locator('.tp-editor textarea:visible, .tp-editor select:visible').count() == 0
        assert p.get_by_role('radio', name=re.compile('^Rio e região')).get_attribute('aria-checked') == 'true' and lig(chave(p, 'Aceito remoto')) and lig(chave(p, 'Confirmar o que a vaga'))
        assert not lig(chave(p, 'Limitar por')) and p.locator('.rg-raio').is_hidden()
        pagina(t, 'Regras de'); inteira(t, 'regras')
        for x in ('Infraestrutura', 'Cloud', 'Azure', 'AWS', 'Redes'): assert marc(chip(p, 'Áreas que sobem na lista', x)), x
        for x in ('Coordenação', 'Supervisão'): assert marc(chip(p, 'Níveis que sobem na lista', x)), x
        assert p.locator('textarea:visible').input_value() == 'Suporte inclusive júnior quando for perto de casa.' and p.locator('.rg-sempre li').count() == 3 and p.locator('.rg-sempre button').count() == 0
        pagina(t, 'Busca e inscrição'); inteira(t, 'portais'); assert len(b.revs) == 1, 'só olhar não grava'
        pagina(t, 'Regras de'); chave(p, 'Pular vagas de estágio').click(); salvo(p); r = b.revs[-1]
        assert r['exclusoes'] == 'estágio, estagiário, estagiária\n' + FIXAS and all(r[k] == ANTIGA[k] for k in ('prioridades', 'jornada', 'localidades', 'escopo', 'modalidades', 'niveis', 'areas', 'regimes', 'portais', 'salario_modo')), r
        chip(p, 'Áreas que sobem na lista', 'Azure').click(); salvo(p); p.wait_for_timeout(100); assert b.revs[-1]['prioridades'] == 'Priorizar Infraestrutura, Cloud, AWS, Redes, Coordenação, Supervisão.\nSuporte inclusive júnior quando for perto de casa.', b.revs[-1]['prioridades']
        t.fim()

def local(T):
    b, t, p = T(nome='local'); pagina(t, 'Localização')
    p.get_by_role('radio', name=re.compile('^Cidades que eu')).click(); aviso(p, 'Adicione pelo menos uma cidade'); t.cap('falta-cidade'); p.wait_for_timeout(800); assert len(b.revs) == 1
    p.locator('.tp-back').click(); pagina(t, 'Localização'); assert p.get_by_role('radio', name=re.compile('^Rio e')).get_attribute('aria-checked') == 'true', 'incompleto volta ao sair'
    p.get_by_role('radio', name=re.compile('^Cidades que eu')).click(); i = p.get_by_label('Buscar cidade'); i.fill('Reci'); p.wait_for_selector('.rg-sug'); t.cap('busca-cidade'); p.locator('.rg-sug').first.click(); salvo(p)
    assert (b.revs[-1]['escopo'], b.revs[-1]['localidades']) == ('personalizado', 'Recife'), b.revs[-1]
    i.fill('Olinda'); p.locator('.rg-sug', has_text='como escrevi').click(); p.wait_for_timeout(900); assert b.revs[-1]['localidades'] == 'Recife; Olinda'; t.cap('cidades')
    p.get_by_label('Remover Recife').click(); p.wait_for_timeout(900); assert b.revs[-1]['localidades'] == 'Olinda'; p.get_by_label('Remover Olinda').click(); aviso(p, 'Deixe pelo menos uma cidade'); n = len(b.revs)
    chave(p, 'Limitar por').click(); aviso(p, 'de onde você sai'); assert p.locator('.rg-raio').is_visible(); p.locator('.rg-raio input[type=text]').fill('Recife'); p.wait_for_selector('.tg-option', timeout=6000); p.locator('.tg-option').first.click(); salvo(p)
    assert len(b.revs) == n + 1 and b.revs[-1]['raio_km'] == 50 and b.revs[-1]['origem_lat'] == -8.05, b.revs[-1]
    p.locator('.rg-raio input[type=range]').fill('30'); p.wait_for_timeout(900); assert b.revs[-1]['raio_km'] == 30; p.locator('.rg-raio').scroll_into_view_if_needed(); t.cap('raio')
    chave(p, 'Limitar por').click(); salvo(p); p.wait_for_timeout(900); assert b.revs[-1]['raio_km'] is None and p.locator('.rg-raio').is_hidden()
    chip(p, 'Turno', 'Comercial').click(); chip(p, 'Turno', 'Noite').click(); chip(p, 'Viagem', 'Não viajo').click(); chip(p, 'Viagem', 'Às vezes').click(); n = len(b.revs); p.wait_for_timeout(1000)
    assert len(b.revs) == n + 1, 'toques seguidos viram uma gravação'; assert b.revs[-1]['jornada'] == 'Turno: Comercial, Noite.\nViagem: Às vezes.\n' + ANTIGA['jornada'], b.revs[-1]['jornada']; assert not marc(chip(p, 'Viagem', 'Não viajo'))
    chave(p, 'Aceito remoto').click(); p.wait_for_timeout(900); assert b.revs[-1]['modalidades'] == ['Híbrido']; pagina(t, 'Vagas de interesse'); assert p.locator('[data-grupo=modalidades] .chip', has_text='Remoto').get_attribute('aria-pressed') == 'false'
    p.locator('[data-grupo=modalidades] .chip', has_text='Híbrido').click(); aviso(p, 'Deixe pelo menos uma'); assert marc(p.locator('[data-grupo=modalidades] .chip', has_text='Híbrido'))
    p.locator('[data-grupo=modalidades] .chip', has_text='Remoto').click(); p.locator('[data-grupo=modalidades] .chip', has_text='Híbrido').click(); p.wait_for_timeout(900); pagina(t, 'Localização'); chave(p, 'Aceito remoto').click(); aviso(p, 'única modalidade'); assert lig(chave(p, 'Aceito remoto'))
    entrar_de_novo(t); pagina(t, 'Localização'); assert marc(chip(p, 'Turno', 'Noite')) and marc(chip(p, 'Viagem', 'Às vezes')); t.fim()

def entrar_de_novo(t): t.p.evaluate("location.hash='#inicio'"); t.p.wait_for_timeout(300); entrar(t)

def regras(T):
    b, t, p = T(nome='regras', rev=dict(ANTIGA, prioridades='', exclusoes='', jornada='')); pagina(t, 'Regras de'); assert p.locator('textarea:visible').count() == 0
    p.get_by_role('button', name='Ver todas as áreas').click(); chip(p, 'Áreas que sobem na lista', 'Recursos Humanos').click(); p.get_by_role('button', name='Ver menos áreas').click(); assert marc(chip(p, 'Áreas que sobem na lista', 'Recursos Humanos'))
    p.get_by_label('Outra palavra do cargo').fill('Kubernetes'); p.keyboard.press('Enter'); chip(p, 'Níveis que sobem na lista', 'Sênior').click(); salvo(p); p.wait_for_timeout(100); assert b.revs[-1]['prioridades'] == 'Priorizar Recursos Humanos, Kubernetes, Sênior.', b.revs[-1]['prioridades']
    q = p.get_by_label('Outra palavra para pular'); q.fill('uma frase bem comprida'); p.keyboard.press('Enter'); assert 'até 3 palavras' in p.locator('.rg-inclui .erro:visible').inner_text(); q.fill('Telemarketing'); p.keyboard.press('Enter'); chave(p, 'Pular banco').click(); p.wait_for_timeout(900)
    assert b.revs[-1]['exclusoes'] == 'banco de talentos, banco de talento, Telemarketing', b.revs[-1]['exclusoes']; p.wait_for_timeout(100); q.scroll_into_view_if_needed(); t.cap('restricoes')
    p.get_by_role('button', name='Escrever outra regra de restrição').click(); p.locator('textarea:visible').fill('Não aceito vaga sem salário informado no anúncio.\nNão quero trabalhar em outro estado nem país.\nNão aceito viagem longa toda semana.\nPorteiro'); p.locator('textarea:visible').blur(); salvo(p); assert b.revs[-1]['exclusoes'].endswith('\nPorteiro') and p.get_by_label('Remover Porteiro').is_visible() and 'Porteiro' not in p.locator('textarea:visible').input_value()
    p.locator('.tp-back').click(); assert '3 prioridades' in p.locator('.tp-row', has_text='Regras de').inner_text(); entrar_de_novo(t); pagina(t, 'Regras de'); assert lig(chave(p, 'Pular banco')) and p.locator('textarea:visible').input_value().count('\n') == 2 and p.get_by_label('Remover Porteiro').is_visible(); inteira(t, 'preenchida'); t.fim()

def portais(T):
    b, t, p = T(nome='portais'); pagina(t, 'Busca e inscrição'); assert p.locator('.rg-breve li').count() == 8 and p.locator('.rg-breve button, .rg-breve [aria-checked], .rg-breve [aria-pressed]').count() == 0 and p.locator('.tp-portais [role=switch]').count() == 3
    chave(p, 'Lever').click(); salvo(p); assert b.revs[-1]['portais'] == ['greenhouse', 'gupy'] + ['ex%d' % i for i in range(8)], b.revs[-1]['portais']
    chave(p, 'Lever').click(); p.wait_for_timeout(900); assert b.revs[-1]['portais'] is None, 'tudo ligado continua valendo para portal novo'
    chave(p, 'Lever').click(); chave(p, 'Greenhouse').click(); chave(p, 'Gupy').click(); aviso(p, 'pelo menos um portal'); assert lig(chave(p, 'Gupy')); t.cap('recusa'); p.wait_for_timeout(900)
    p.get_by_role('radio', name=re.compile('^Eu escolho')).click(); p.wait_for_timeout(900); assert b.revs[-1]['candidaturas_automaticas'] is False
    p.get_by_label('Adicionar cargo').fill('Analista fictício'); p.keyboard.press('Enter'); p.wait_for_timeout(900); assert b.revs[-1]['termos_personalizados'] == ['Analista fictício']; assert p.locator('.tp-footer').is_hidden(); t.fim()

def erro_volta(T):
    b, t, p = T(nome='erro', mov='no-preference'); pagina(t, 'Regras de'); c = chave(p, 'Pular vagas de estágio'); b.cai = 503; c.click(); assert lig(c) and 'Salvando' in p.locator('.rg-aviso').inner_text()
    an = p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest('.tp-shell')).map(a=>a.effect.getTiming().duration)"); assert an and all(d == 1600 for d in an), an; t.cap('salvando')
    aviso(p, 'O servidor não respondeu. Não foi salvo.'); assert not lig(c) and len(b.revs) == 1; t.cap('erro-voltou'); b.cai = None; p.get_by_role('button', name='Tentar de novo').click(); assert lig(c); salvo(p); t.cap('salvo'); assert len(b.revs) == 2
    b.cai = 'rede'; t.cx.set_offline(True); chave(p, 'Pular vagas de aprendiz').click(); aviso(p, 'sem internet'); assert not lig(chave(p, 'Pular vagas de aprendiz')); t.cx.set_offline(False)
    p.locator('textarea:visible').fill('Texto que não pode sumir'); p.locator('textarea:visible').blur(); aviso(p, 'Não foi salvo'); assert p.locator('textarea:visible').input_value() == 'Texto que não pode sumir'; b.cai = None; p.get_by_role('button', name='Tentar de novo').click(); salvo(p); assert 'não pode sumir' in b.revs[-1]['prioridades']
    b.cai = 401; c.click(); aviso(p, 'sessão expirou'); assert lig(c) and p.get_by_role('button', name='Entrar', exact=True).is_visible(); b.cai = None
    c.click(); p.evaluate("location.hash='#inicio'"); p.wait_for_timeout(900); assert 'estágio' not in b.revs[-1]['exclusoes'], 'sair logo depois do toque ainda grava'; t.fim()

def salario(T):
    """Contratação com valor fixo pede o valor junto: fica com o botão Salvar, e um toque em outra coisa não leva a mudança pela metade."""
    b, t, p = T(nome='salario', rev=dict(ANTIGA, salario_modo='fixa', regimes=['CLT'], clt_min=5000)); pagina(t, 'Vagas de interesse'); p.locator('[data-grupo=regimes] .chip', has_text='PJ').click(); assert p.locator('.tp-footer').is_visible()
    p.locator('[data-grupo=areas] .chip', has_text='Redes').first.click(); salvo(p); assert b.revs[-1]['regimes'] == ['CLT'] and 'Redes' in b.revs[-1]['areas'] and b.revs[-1]['clt_min'] == 5000
    p.get_by_text('Salvar alterações').click(); p.wait_for_timeout(200); p.locator('.tp-form input[type=number]:visible').last.fill('8000'); p.get_by_text('Salvar alterações').click(); p.wait_for_timeout(600); r = b.revs[-1]; assert (r['regimes'], r['clt_min'], r['pj_min']) == (['CLT', 'PJ'], 5000, 8000), r; assert not b.cai; t.fim()

def computador(T):
    b, t, p = T(w=1366, h=768, nome='pc'); pagina(t, 'Localização'); inteira(t, 'local'); pagina(t, 'Regras de'); inteira(t, 'regras'); pagina(t, 'Busca e inscrição'); inteira(t, 'portais'); t.fim()

CENARIOS = [antigo_preservado, local, regras, portais, erro_volta, salario, computador]

if __name__ == '__main__':
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(base.RAIZ))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    import os; ruim = 0
    with sync_playwright() as pw:
        exe = os.environ.get('DASSH_ROBO_CHROMIUM'); nav = pw.chromium.launch(**(dict(executable_path=exe) if exe else {}))
        for c in CENARIOS:
            if SO and c.__name__ not in SO: continue
            try: c(functools.partial(tela, nav, srv.server_address[1])); print('ok  ', c.__name__)
            except Exception:
                ruim += 1; print('ERRO', c.__name__); traceback.print_exc(limit=3)
                for cx in nav.contexts:
                    try:
                        if CAPS: cx.pages[0].screenshot(path=str(CAPS / f'ERRO-{c.__name__}.png'))
                    except Exception: pass
                    cx.close()
        nav.close()
    print('PASSOU' if not ruim else f'{ruim} cenário(s) com erro'); sys.exit(bool(ruim))
