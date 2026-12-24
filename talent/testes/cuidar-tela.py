"""Teste de tela dos convites: quem cuida da minha busca, página do convite, aceite e perfis acompanhados.
API simulada e dados fictícios. Uso: python talent/testes/cuidar-tela.py [pasta-das-capturas] [cenario ...]"""
import datetime, functools, http.server, importlib.util, json, pathlib, re, sys, threading, traceback
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('base', AQUI / 'onboarding-tela.py'); base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
CAPS, SO = base.CAPS, base.SO
if CAPS: CAPS.mkdir(parents=True, exist_ok=True)
COD = 'c0de' * 16; ANA = '00000000-0000-4000-8000-0000000000a1'; DIEGO = '00000000-0000-4000-8000-0000000000a2'
def em(**k): return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(**k)).isoformat()
CARGOS = ['Analista de Marketing', 'Coordenadora de Mídia', 'Especialista em Conteúdo e Redes Sociais', 'Analista de CRM']


class Banco(base.Banco):
    """existe=False: o banco dos convites ainda não foi aplicado (404 em tudo)."""
    def __init__(s, existe=True, limite=5, estado='ok', aceite='ok', cuido=(), **k):
        super().__init__(**k); s.existe, s.limite, s.estado, s.aceite, s.cai, s.fechado = existe, limite, estado, aceite, set(), False
        s.pessoas, s.convites, s.sugestoes, s.reg, s.sugeridas, s.trabalhando = [], [], [], [], [], True; s.cuido = [s.perfil(i, x) for i, x in enumerate(cuido)]; s.cadastro_confirma = False

    def perfil(s, i, nome, ativo=True): return dict(id='ac%d' % i, perfil=[ANA, DIEGO][i], nome=nome, nivel='acompanhar', desde=em(days=-9), ativo=ativo)
    def cheio(s):
        s.pessoas = [dict(id='p1', apelido='Bruno', nivel='acompanhar', ver_salario=False, desde=em(days=-11), ativo=True, ultimo_uso=em(hours=-2))]
        s.convites = [dict(id='v1', apelido='Carla', email='carla@exemplo.com', nivel='acompanhar', vence_em=em(days=5, hours=3), vencido=False)]
        s.sugestoes = [dict(id='s1', quem='Bruno', assunto='cnh_b', valor='Sim', quando=em(hours=-2)), dict(id='s2', quem='Bruno', assunto='ferramenta:terraform', valor='pratica', quando=em(hours=-1))]
        s.reg = [dict(id=40 - i, quem='Bruno', acao='ver_vagas', rotulo=['Viu as suas vagas', 'Viu a situação do robô', 'Sugeriu uma informação sobre você'][i % 3], alvo=None, quando=em(hours=-2 * i - 2)) for i in range(14)]
        return s

    def tratar(s, route):
        u = route.request.url.split('?')[0]; f = u.split('/')[-1]; m = route.request.method
        if m != 'POST' or not (f.startswith(('talent_gestao', 'talent_convite', 'talent_papel')) or f == 'signup'): return super().tratar(route)
        c = json.loads(route.request.post_data or '{}'); s.chamadas.append(('POST', f, c)); j = functools.partial(s.j, route)
        if s.fora or f in s.cai or c.get('p_acao') in s.cai: return route.abort()
        if f == 'signup': return j(dict(id='x', confirmation_sent_at=em()) if s.cadastro_confirma else dict(access_token='t', refresh_token='r', expires_in=3600, user=dict(id=base.UID, email=c['email'], user_metadata={})))
        if not s.existe: return j(dict(code='PGRST202', message='Could not find the function'), 404)
        if f == 'talent_gestao_situacao': return j(dict(limite=s.limite, usados=len(s.pessoas) + len(s.convites), papeis=[], pessoas=s.pessoas, convites=s.convites, sugestoes=s.sugestoes, cuido=s.cuido))
        if f == 'talent_gestao_registro': return j([x for x in s.reg if not c.get('p_antes') or x['id'] < c['p_antes']][:c['p_limite']])
        if f == 'talent_gestao_decidir':
            s.sugestoes = [x for x in s.sugestoes if x['id'] != c['p_id']]; return j(True)
        if f == 'talent_gestao_tirar':
            for l in (s.pessoas, s.convites, s.cuido): l[:] = [x for x in l if x['id'] != c['p_id']]
            return j(True)
        if f == 'talent_convite_criar':
            assert c['p_nivel'] == 'acompanhar' and c['p_de_acordo'] is True, c
            if len(s.pessoas) + len(s.convites) >= s.limite: return j(dict(code='P0001', message='seu plano não tem lugar', hint='limite_plano'), 400)
            s.convites.append(dict(id='v9', apelido=c['p_apelido'], email=c['p_email'], nivel='acompanhar', vence_em=em(days=7), vencido=False)); return j(dict(estado='ok', id='v9', codigo=COD, vence_em=em(days=6, hours=23)))
        if f == 'talent_convite_ver': return j(dict(estado='ok', de='Ana', nivel='acompanhar', email='c•••@exemplo.com', vence_em=em(days=6)) if s.estado == 'ok' else dict(estado=s.estado))
        if f == 'talent_convite_aceitar':
            if s.aceite != 'ok': return j(dict(estado=s.aceite))
            s.cuido.append(s.perfil(len(s.cuido), 'Ana Prado')); return j(dict(estado='ok', perfil=s.cuido[-1]['perfil'], de='Ana', nivel='acompanhar'))
        if f == 'talent_papel_marcar': return j(True)
        assert f == 'talent_gestao' and c['p_acao'] in ('ver_resumo', 'ver_vagas', 'ver_match', 'ver_robo', 'sugerir'), c
        if s.fechado: return j(dict(code='42501', message='você não tem acesso a este perfil'), 403)
        a, d = c['p_acao'], c['p_dados']
        if a == 'ver_resumo': return j(dict(inscricoes=128, hoje=6, em_aberto=9, no_match=8))
        if a == 'ver_robo': return j(dict(robo=True, pausado=False, proxima=em(hours=3), agora=[dict(empresa='Empresa Alfa', vaga=CARGOS[0], portal='gupy', etapa='curriculo')] if s.trabalhando else [], ultima=dict(empresa='Grupo Beta', vaga=CARGOS[1], em=em(hours=-1), resultado='enviada')))
        if a == 'ver_vagas':
            tudo = [dict(empresa=['Empresa Alfa', 'Grupo Beta', 'Rede Gama'][i % 3], vaga=CARGOS[i % 4], portal='gupy', classe='enviada', em=em(hours=-3 * i - 1)) for i in range(23)]; p = d.get('pula', 0)
            return j(dict(itens=tudo[p:p + d['limite']], mais=len(tudo) > p + d['limite']))
        if a == 'ver_match': return j([dict(empresa='Empresa %d' % i, vaga=CARGOS[i % 4], portal='gupy', local='Recife, PE', modalidade='Remoto', nota=94 - 3 * i) for i in range(8)])
        s.sugeridas.append((d['assunto'], d['valor'])); return j(dict(estado='ok'))


class Tela(base.Tela):
    def url(s, resto='', code=True): return f'http://127.0.0.1:{s.porta}/talent/app/?view={"app" if s.w < 700 else "portal"}{"&code=x" if code else ""}{resto}'
    def dentro(s): return s.p.locator('dialog.cg-tela, #raiz').last
    def botao(s, t, exato=True): return s.p.get_by_role('button', name=t, exact=exato)
    def titulo(s, t): s.p.wait_for_function("t=>[...document.querySelectorAll('.cg h1,.cg-convite h1')].some(h=>h.offsetParent&&h.textContent.includes(t))", arg=t, timeout=8000); s.p.wait_for_timeout(250)

    def cap(s, nome, inteira=False):
        p = s.p; s.i += 1; p.wait_for_timeout(500 if s.mov else 150)
        larg = p.evaluate("Math.max(document.documentElement.scrollWidth,...[...document.querySelectorAll('dialog.cg-tela')].map(e=>e.scrollWidth))"); assert larg <= s.w + 1, (nome, larg)
        ruins = p.evaluate("""[...document.querySelectorAll(':is(.cg,.cg-convite,.cg-curta) :is(button,strong,small,p,h1,h2,a)')].filter(e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline'||e.tagName==='BUTTON'&&e.getBoundingClientRect().height<34)).map(e=>e.className+'|'+e.textContent.slice(0,50))""")
        assert not ruins, (nome, ruins)
        texto = ' '.join(p.locator('.cg, .cg-convite, .cg-curta').all_inner_texts()); assert 'Gerenciar' not in texto and 'R$' not in texto and 'undefined' not in texto and 'NaN' not in texto, nome
        if not CAPS: return
        if inteira: p.set_viewport_size(dict(width=s.w, height=min(2600, p.evaluate("Math.max(700,Math.ceil((document.querySelector('dialog.cg-tela')||document.documentElement).scrollHeight))")))); p.wait_for_timeout(150)
        p.screenshot(path=str(CAPS / f'{s.nome}-{s.i:02d}-{nome}.png'))
        if inteira: p.set_viewport_size(dict(width=s.w, height=s.h))


def tela(nav, porta, b, w=390, h=844, nome='x', mov='reduce'):
    t = Tela(nav, porta, b, w, h, nome, mov); t.h = h; t.p.set_default_timeout(8000)
    t.p.add_init_script("window.__fora=[];window.open=u=>{window.__fora.push(u);return null};navigator.share=undefined;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__copia=t}}})"); return t

def titular(**k):
    b = Banco(nome='Ciclana', revisao=dict(base.REVISAO), **k); b.linha = dict(b.vazia(), **base.PERFIL, onboarding_concluido_em='2026-12-01T10:00:00Z'); return b

def ate_conta(t):
    t.p.goto(t.url()); t.p.wait_for_selector('#raiz .abas, #raiz nav'); t.p.wait_for_timeout(400); t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.vt'); t.p.locator('#tp-aba-ajustes').click()
    if t.w < 900: t.p.locator('.tp-gaveta', has_text='Conta e segurança').click()
    t.p.wait_for_timeout(300)

def sem_banco(T):
    """O app vai ao ar antes do banco: nada aparece e nada dá erro."""
    b = titular(existe=False); t = T(b, nome='sembanco'); ate_conta(t)
    assert t.p.locator('.tp-row:visible', has_text='Minha assinatura').count() == 1 and not t.p.locator('.tp-row', has_text='cuida').count() and not t.p.locator('[role=alert]:visible').count(); t.cap('conta')
    assert ('POST', 'talent_gestao_situacao') in [c[:2] for c in b.chamadas]; t.fim()
    for cai in (True, False):  # rede caiu só nesta chamada, ou resposta estranha: também não aparece
        b = titular(); (b.cai.add('talent_gestao_situacao') if cai else setattr(b, 'limite', None)); t = T(b, nome='x'); ate_conta(t); assert not t.p.locator('.tp-row', has_text='cuida').count() and not t.p.locator('[role=alert]:visible').count(); t.fim()
    # conta sem acesso continua recebendo o aviso de sempre; link de convite cai no login, sem erro
    b = Banco(existe=False, acesso='nenhum'); t = T(b, nome='x'); t.p.goto(t.url()); t.p.wait_for_selector('text=acesso antecipado'); t.fim()
    b = Banco(existe=False, acesso='nenhum'); t = T(b, nome='sembanco'); t.p.goto(t.url('#convite=' + COD, code=False)); t.p.wait_for_selector('.entrada'); assert not t.p.locator('#erro').inner_text() and t.p.locator('.entrada h1').inner_text() == 'Entrar' and '#' not in t.p.url; t.fim()

def dono(T, w=390, h=844, nome='dono'):
    b = titular().cheio(); t = T(b, w, h, nome); ate_conta(t); p = t.p
    r = p.locator('.tp-row', has_text='Quem cuida da minha busca'); r.wait_for(); assert '2 sugestões esperam o seu OK' in r.inner_text(); r.scroll_into_view_if_needed(); p.wait_for_timeout(100)
    if CAPS: p.screenshot(path=str(CAPS / f'{nome}-00-perfil.png'))
    r.click(); t.titulo('Quem cuida'); p.wait_for_selector('.cg-linha'); t.cap('cuidam', True)
    assert p.locator('.cg-lugar').count() == 3 and '3 lugares livres' in p.locator('.cg-lugar.livre').inner_text()
    # sugestões: aceitar, falhar (volta) e recusar
    p.get_by_role('group', name='Tem carteira de motorista B?').get_by_role('button', name='Está certo').click(); p.wait_for_selector('text=Confirmado'); assert b.chamadas[-1][2] == dict(p_id='s1', p_aceita=True), b.chamadas[-1]
    b.cai.add('talent_gestao_decidir'); g = p.get_by_role('group', name='Terraform'); g.get_by_role('button', name='Não é isso').click(); p.wait_for_selector('.cg-aviso:has-text("Sem conexão")'); assert g.is_visible(), 'a sugestão volta'
    b.cai.clear(); g.get_by_role('button', name='Não é isso').click(); p.wait_for_selector('text=Recusado'); assert p.locator('text=Esperando o seu OK').is_hidden() and b.chamadas[-1][2] == dict(p_id='s2', p_aceita=False)
    t.botao('Ver mais').click(); p.wait_for_selector('.cg-linhas .cg-linha >> nth=9'); t.botao('Ver mais').click(); p.wait_for_timeout(250); assert p.locator('.cg-linhas .cg-linha').count() == 14 and t.botao('Ver mais').is_hidden()
    # convidar: consentimento desmarcado, erros claros, link uma vez só
    p.locator('.cg-lugar.livre').click(); t.titulo('Convidar alguém'); assert not p.locator('.cg-ck input').is_checked(); t.cap('convidar', True)
    vai = t.botao('Criar convite'); erro = p.locator('.cg .erro'); vai.click(); assert 'e-mail' in erro.inner_text()
    p.get_by_label('E-mail da pessoa').fill('pessoa@exemplo.com'); vai.click(); assert 'próprio' in erro.inner_text(); p.get_by_label('E-mail da pessoa').fill('duda@exemplo.com'); vai.click(); assert 'chama' in erro.inner_text()
    p.get_by_label('Como você chama').fill('Duda'); vai.click(); assert 'compartilhar' in erro.inner_text() and not [c for c in b.chamadas if c[1] == 'talent_convite_criar']; t.cap('falta-concordar')
    p.locator('.cg-ck input').check(); vai.click(); t.titulo('Convite pronto para Duda'); assert '/talent/convite/#' + COD in p.locator('.cg-link').inner_text(); t.cap('link', True)
    t.botao('Copiar link').click(); p.wait_for_selector('text=Copiado'); assert p.evaluate('__copia').endswith('/talent/convite/#' + COD); t.botao('Enviar').click(); assert p.evaluate('__fora')[0].startswith('https://wa.me/?text=Oi%2C%20Duda')
    t.botao('Pronto').click(); t.titulo('Quem cuida'); p.wait_for_selector('.cg-lugar >> nth=3'); assert COD not in p.content(), 'o link não fica na tela'
    p.locator('.cg-lugar', has_text='Duda').click(); t.titulo('Convite para Duda'); t.cap('pendente'); t.botao('Cancelar convite').click(); t.cap('confirma'); p.locator('dialog.cg-curta').get_by_role('button', name='Cancelar convite').click(); t.titulo('Quem cuida'); p.wait_for_selector('.cg-lugar'); assert not p.locator('.cg-lugar', has_text='Duda').count()
    p.locator('.cg-lugar', has_text='Bruno').click(); t.titulo('Bruno'); t.cap('pessoa', True); t.botao('Tirar o acesso agora').click(); p.locator('dialog.cg-curta').get_by_role('button', name='Voltar').click(); assert b.pessoas
    t.botao('Tirar o acesso agora').click(); p.locator('dialog.cg-curta').get_by_role('button', name='Tirar o acesso').click(); t.titulo('Quem cuida'); p.wait_for_selector('.cg-lugar'); assert not b.pessoas and not p.locator('.cg-lugar', has_text='Bruno').count()
    t.botao('Perfil').last.click(); p.wait_for_selector('dialog.cg-tela', state='detached'); p.wait_for_timeout(200); assert '1 convite enviado' in p.locator('.tp-row', has_text='Quem cuida').inner_text(); t.fim()

def dono360(T): dono(T, 360, 740, 'dono360')
def dono1366(T): dono(T, 1366, 768, 'dono1366')

def limites(T):
    b = titular(limite=0); t = T(b, nome='semplano'); ate_conta(t); r = t.p.locator('.tp-row', has_text='Quem cuida'); r.wait_for(); assert 'A partir do plano Plus' in r.inner_text(); r.click(); t.titulo('Quem cuida'); t.p.wait_for_selector('text=não inclui convites'); assert not t.p.locator('.cg-lugar').count(); t.cap('essencial'); t.p.keyboard.press('Escape'); t.p.wait_for_selector('dialog.cg-tela', state='detached'); t.fim()
    b = titular(limite=1); t = T(b, nome='cheio'); ate_conta(t); t.p.locator('.tp-row', has_text='Quem cuida').click(); t.p.locator('.cg-lugar.livre').click(); b.cheio(); b.convites = []
    t.p.get_by_label('E-mail da pessoa').fill('d@exemplo.com'); t.p.get_by_label('Como você chama').fill('Duda'); t.p.locator('.cg-ck input').check(); t.botao('Criar convite').click(); t.p.wait_for_selector('text=não tem lugar livre'); t.p.keyboard.press('Escape'); t.titulo('Quem cuida'); t.p.wait_for_selector('text=Todos os lugares'); t.fim()
    b = titular(); t = T(b, nome='rede'); ate_conta(t); r = t.p.locator('.tp-row', has_text='Quem cuida'); r.wait_for(); b.fora = True; r.click(); t.p.wait_for_selector('.cg >> text=Não foi possível carregar'); t.cap('falha'); b.fora = False; t.botao('Tentar de novo').click(); t.p.wait_for_selector('.cg-lugar'); t.fim()

def entrar_email(t):
    if t.p.locator('#abre-email').is_visible(): t.p.locator('#abre-email').click()
    t.p.locator('#email').fill('carla@exemplo.com'); t.p.locator('#senha').fill('ficticia-123'); t.p.locator('#fe [type=submit]').click()

def convidado(T, w=390, h=844, nome='convidado', mov='reduce'):
    """Do link até dentro do perfil, em conta nova que só acompanha."""
    b = Banco(acesso='nenhum', nome='Carla Reis'); t = T(b, w, h, nome, mov); p = t.p
    p.goto(f'http://127.0.0.1:{t.porta}/talent/convite/#{COD}'); p.wait_for_url('**/talent/app/**'); t.titulo('Ana convidou você'); assert COD not in p.url; t.cap('convite')
    t.botao('Criar meu cadastro').click(); p.wait_for_selector('.entrada'); assert p.locator('.entrada h1').inner_text() == 'Criar cadastro' and 'c•••@exemplo.com' in p.locator('.aviso-login').inner_text(); t.cap('cadastro')
    entrar_email(t); t.titulo('Falta combinar com Ana'); assert [c for c in b.chamadas if c[1] == 'signup'], [c[:2] for c in b.chamadas]; ok = t.botao('Aceitar e começar'); assert not p.locator('.cg-ck input').is_checked() and ok.is_disabled(); t.cap('aceite', True)
    p.locator('.cg-ck input').check(); ok.click(); t.titulo('A busca de Ana'); p.wait_for_selector('text=Trabalhando agora'); p.wait_for_selector('.cg-card .cg-linha >> nth=4'); t.cap('dentro', True)
    assert p.locator('.cg-nums b').all_inner_texts() == ['128', '6', '8'] and 'Empresa Alfa, anexando o currículo' in p.locator('.cg').inner_text() and not p.locator('.cg img, .cg canvas, .cg a[href]').count()
    aba = lambda n: p.get_by_role('tab', name=n, exact=True).click()
    aba('Inscrições'); p.wait_for_selector('.cg-linha >> nth=9'); t.cap('inscricoes'); t.botao('Ver mais').click(); p.wait_for_selector('.cg-linha >> nth=19'); t.botao('Ver mais').click(); p.wait_for_selector('.cg-linha >> nth=22'); assert t.botao('Ver mais').is_hidden()
    aba('Match'); p.wait_for_selector('.cg-linha >> nth=7'); assert 'Quem escolhe é Ana' in p.locator('.cg').inner_text() and not p.locator('#cg-corpo button').count(); t.cap('match')
    aba('Sugerir'); g = p.get_by_role('group', name='Tem carteira de motorista B?'); g.get_by_role('button', name='Sim').click(); p.wait_for_selector('text=Sugestão enviada para Ana'); assert g.get_by_role('button', name='Sim').get_attribute('aria-pressed') == 'true'
    p.get_by_label('Ferramenta ou certificação').fill('terra'); p.locator('.cg-achados .chip', has_text='Terraform').first.click(); p.get_by_role('group', name='Terraform').get_by_role('button', name='Só estudou').click(); p.wait_for_timeout(200); t.cap('sugerir', True)
    b.cai.add('sugerir'); v = p.get_by_role('group', name='Aceita viajar a trabalho?'); v.get_by_role('button', name='Não').click(); p.wait_for_selector('.cg-aviso:has-text("Sem conexão")'); assert v.get_by_role('button', name='Não').get_attribute('aria-pressed') == 'false', 'desfaz'
    b.cai.clear(); assert b.sugeridas == [('cnh_b', 'Sim'), ('ferramenta:terraform', 'estudei')], b.sugeridas
    # o dono tira o acesso: o próximo toque já avisa
    b.fechado = True; b.cuido = []; aba('Resumo'); p.wait_for_selector('text=O seu acesso terminou'); t.cap('acabou'); t.botao('Ver os meus perfis').click(); t.titulo('Perfis que você cuida'); assert 'não acompanha ninguém' in p.locator('.cg').inner_text(); t.cap('ninguem')
    t.botao('Sair').click(); p.wait_for_selector('.entrada'); assert not p.locator('#erro').inner_text() and p.evaluate("sessionStorage.getItem('dassh-talent:convite')") is None; t.fim()

def convidado360(T): convidado(T, 360, 740, 'convidado360')
def convidado1366(T): convidado(T, 1366, 768, 'convidado1366', 'no-preference')

def recusas(T):
    for estado, frase in (('vencido', 'Este convite venceu'), ('usado', 'já foi usado'), ('invalido', 'não vale mais')):
        b = Banco(estado=estado, acesso='nenhum'); t = T(b, nome='recusa'); t.p.goto(t.url('#convite=' + COD, code=False)); t.titulo(frase); t.cap(estado); t.botao('Entrar no Talent').click(); t.p.wait_for_selector('.entrada'); t.fim()
    b = Banco(aceite='outro_email', acesso='nenhum'); t = T(b, nome='recusa'); t.p.goto(t.url('#convite=' + COD, code=False)); t.titulo('Ana convidou'); t.botao('Já tenho conta').click(); assert t.p.locator('.entrada h1').inner_text() == 'Entrar'; entrar_email(t); t.titulo('Falta combinar')
    t.p.locator('.cg-ck input').check(); t.botao('Aceitar e começar').click(); t.titulo('é de outro e-mail'); t.cap('outro-email'); t.botao('Trocar de conta').click(); t.titulo('Ana convidou'); t.fim()
    for e, frase in (('sem_lugar', 'Não há lugar'), ('perfis_demais', 'já cuida de 3'), ('confirme_email', 'Falta confirmar')):
        b = Banco(aceite=e, acesso='nenhum'); t = T(b, nome='recusa'); t.p.goto(t.url('#convite=' + COD)); t.titulo('Falta combinar'); t.p.locator('.cg-ck input').check(); t.botao('Aceitar e começar').click(); t.titulo(frase); t.cap(e); t.fim()
    b = Banco(acesso='nenhum'); b.cadastro_confirma = True; t = T(b, nome='recusa'); t.p.goto(t.url('#convite=' + COD, code=False)); t.titulo('Ana'); t.botao('Criar meu cadastro').click(); entrar_email(t); t.p.wait_for_selector('text=Confirme o e-mail'); t.cap('confirmar-email'); entrar_email(t); t.titulo('Falta combinar'); t.fim()
    b = Banco(acesso='nenhum'); b.fora = True; t = T(b, nome='recusa'); t.p.goto(t.url('#convite=' + COD, code=False)); t.titulo('Não foi possível abrir'); b.fora = False; t.botao('Tentar de novo').click(); t.titulo('Ana convidou'); t.fim()
    t = T(Banco(), nome='recusa'); t.p.goto(f'http://127.0.0.1:{t.porta}/talent/convite/#abc'); t.p.wait_for_selector('text=Este link está incompleto'); t.cap('incompleto'); t.fim()

def dois_papeis(T):
    """Quem já tem o Talent próprio aceita por cima e volta para o seu perfil. Vários perfis: a lista e a troca."""
    b = titular(); t = T(b, nome='dois'); p = t.p; p.goto(t.url('#convite=' + COD)); t.titulo('Falta combinar'); assert p.locator('dialog.cg-tela').count() == 1; p.locator('.cg-ck input').check(); t.botao('Aceitar e começar').click(); t.titulo('A busca de Ana')
    p.locator('.cg-faixa').click(); t.cap('trocar'); t.botao('Voltar ao meu perfil').click(); p.wait_for_selector('dialog.cg-tela', state='detached'); assert p.locator('#raiz .abas').count()
    p.evaluate("location.hash='#perfil'"); p.wait_for_selector('.vt'); p.locator('#tp-aba-ajustes').click(); p.locator('.tp-gaveta', has_text='Conta e segurança').click(); p.locator('.tp-row', has_text='Perfis que você cuida').click(); t.titulo('A busca de Ana'); p.keyboard.press('Escape'); p.wait_for_selector('dialog.cg-tela', state='detached'); t.fim()
    b = Banco(acesso='nenhum', cuido=('Ana Prado', 'Diego Lima')); t = T(b, nome='varios'); p = t.p; p.goto(t.url()); t.titulo('Perfis que você cuida'); t.cap('lista'); p.locator('.cg-linha', has_text='Diego').click(); t.titulo('A busca de Diego'); b.trabalhando = False
    p.locator('.cg-faixa').click(); t.cap('trocar'); p.locator('dialog .cg-linha', has_text='Ana Prado').click(); t.titulo('A busca de Ana'); p.wait_for_selector('text=Próxima rodada'); assert [c for c in b.chamadas if c[1] == 'talent_gestao'][-1][2]['p_perfil'] == ANA; t.cap('robo-parado')
    p.locator('.cg-faixa').click(); t.botao('Deixar de acompanhar Ana').click(); p.locator('dialog.cg-curta').last.get_by_role('button', name='Deixar de acompanhar', exact=True).click(); t.titulo('Perfis que você cuida'); p.wait_for_timeout(200); assert p.locator('.cg-linha').count() == 1 and len(b.cuido) == 1
    b.cuido = [b.perfil(0, 'Ana Prado', False)]; p.reload(); t.fim()
    b = Banco(acesso='nenhum'); b.cuido = [b.perfil(0, 'Ana Prado', False)]; t = T(b, nome='pausa'); t.p.goto(t.url()); t.titulo('Perfis que você cuida'); assert 'Em pausa' in t.p.locator('.cg').inner_text() and not t.p.locator('button.cg-linha').count(); t.cap('pausa'); t.fim()


CENARIOS = [sem_banco, dono, dono360, dono1366, limites, convidado, convidado360, convidado1366, recusas, dois_papeis]

def main():
    class Mudo(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=str(base.RAIZ))); threading.Thread(target=srv.serve_forever, daemon=True).start(); ruins = 0
    import os
    with sync_playwright() as pw:
        nav = pw.chromium.launch(executable_path=os.environ.get('DASSH_ROBO_CHROMIUM') or None, args=['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'])  # nada sai da máquina, nem por engano
        for f in CENARIOS:
            if SO and f.__name__ not in SO: continue
            try: f(lambda b, w=390, h=844, nome='x', mov='reduce': tela(nav, srv.server_port, b, w, h, nome, mov)); print('ok', f.__name__, flush=True)
            except Exception:
                ruins += 1; print('FALHOU', f.__name__); traceback.print_exc()
                for cx in nav.contexts:
                    if CAPS and cx.pages: cx.pages[0].screenshot(path=str(CAPS / f'ERRO-{f.__name__}.png'))
            for cx in nav.contexts: cx.close()
        nav.close()
    sys.exit(ruins)

if __name__ == '__main__': main()
