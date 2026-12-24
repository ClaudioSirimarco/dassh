"""Teste de tela do onboarding e do Perfil com API simulada (dados fictícios, nada sai da máquina).
Uso: python talent/testes/onboarding-tela.py [pasta-das-capturas] [cenario ...]   (precisa de playwright + chromium)
Uma instância de navegador; cada cenário usa um contexto novo."""
import functools, http.server, json, pathlib, re, sys, threading, traceback
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright
http.server.ThreadingHTTPServer.request_queue_size = 128  # com a fila padrão (5), a máquina cheia recusava arquivos do app

RAIZ = pathlib.Path(__file__).resolve().parents[2]
CAPS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
SO = sys.argv[2:]
PDF = str(RAIZ / 'talent/testes/amostras/curriculo-ficticio.pdf')
UID = '00000000-0000-4000-8000-000000000001'
API = 'supabase.co'
CATALOGO = [dict(codigo=c, nome=n, ativo=True, busca=b, inscricao=i) for c, n, b, i in [
    ('gupy', 'Gupy', True, True), ('lever', 'Lever', True, False), ('greenhouse', 'Greenhouse', True, False),
    ('smartrecruiters', 'SmartRecruiters', True, False), ('linkedin', 'LinkedIn', False, False), ('infojobs', 'InfoJobs', False, False), ('vagas', 'Vagas.com', False, False)]]
PERFIL = dict(nome_exibicao='Ciclana Exemplo Prado', titulo='Analista de Infraestrutura Sênior', cargo_atual='Analista Sênior', empresa_atual='Nuvem Fictícia', cidade='Recife', uf='PE',
    resumo='Profissional de infraestrutura e nuvem, com foco em automação e estabilidade.', senioridade='Sênior', area_principal='Infraestrutura',
    experiencias=[dict(empresa='Empresa Exemplo %d' % i, cargo='Analista de Infraestrutura', inicio='%d-01' % (2022 - 2 * i), fim='' if i == 0 else '%d-12' % (2023 - 2 * i), atual=i == 0, local='Recife, PE', descricao='Servidores, nuvem e rotina de backup.\nMigração de sistemas.', tecnologias=['Azure', 'Linux']) for i in range(6)],
    formacao=[dict(instituicao='Faculdade Exemplo', curso='Redes de Computadores', inicio='2010', fim='2013')],
    certificacoes=[dict(nome='Certificação Exemplo %d' % i, emissor='Emissor Exemplo', obtida_em='2024-05', valida_ate='2027-05' if i % 2 else '2025-01', codigo='') for i in range(5)],
    idiomas=[dict(idioma='Inglês', nivel='Avançado')], competencias=['Azure', 'Linux', 'VMware', 'Terraform', 'Zabbix', 'PowerShell', 'Active Directory', 'Docker', 'Redes', 'Backup', 'ITIL', 'Veeam', 'Python', 'Ansible', 'Grafana'],
    linkedin_url='https://www.linkedin.com/in/pessoa-ficticia', github_url=None, site_url=None, foto_url=None, origem=dict(resumo='linkedin', nome_exibicao='voce'))
REVISAO = dict(user_id=UID, revisao='11111111-1111-4111-8111-111111111111', criado_em='2026-12-01T10:00:00Z', nome='Ciclana Exemplo Prado', resumo='', formacao='', certificacoes='', competencias='',
    areas=['Infraestrutura', 'Cloud'], niveis=['Júnior', 'Pleno', 'Sênior'], regimes=['CLT', 'PJ'], modalidades=['Remoto', 'Híbrido'], escopo='brasil', localidades='', jornada='', prioridades='', exclusoes='',
    salario_modo='inteligente', clt_min=None, clt_max=None, pj_min=None, pj_max=None, cv_principal='', cv_ia='', resposta_empresa='perguntar', resposta_indicacao='perguntar', mba_concluido=None,
    candidaturas_automaticas=True, origem_distancia='', raio_km=None, origem_lat=None, origem_lon=None, origem_geo_fonte=None, origem_geo_id=None, portais=None, termos_personalizados=[])


class Banco:
    def __init__(s, acesso='assinante', nome='Joana Modelo', linha=None, revisao=None, tabela=True, respostas_ok=True):
        s.acesso, s.nome, s.tabela, s.respostas_ok, s.fora = acesso, nome, tabela, respostas_ok, False
        s.linha = linha; s.revs = [revisao] if revisao else []; s.resp = []; s.chamadas = []; s.pdfs = []; s.pdf_falha = False

    def vazia(s):
        return dict(user_id=UID, experiencias=[], formacao=[], certificacoes=[], idiomas=[], competencias=[], origem={}, onboarding_concluido_em=None, onboarding_passo=None, onboarding_respostas={})

    def tratar(s, route):
        q = route.request; u = urlparse(q.url); p = u.path; m = q.method; ar = parse_qs(u.query)
        if 'photon' in u.netloc:
            return s.j(route, {'features': [{'properties': dict(countrycode='BR', name='Recife', state='Pernambuco', osm_type='R', osm_id=1), 'geometry': dict(coordinates=[-34.9, -8.05])}]})
        if m == 'OPTIONS':
            return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
        if '/storage/v1/object/' in p:
            if '/list/' in p: return s.j(route, s.pdfs[::-1])
            s.chamadas.append((m, p, None))
            if s.pdf_falha: return s.j(route, {}, 500)
            if m == 'POST': assert q.post_data_buffer[:5] == b'%PDF-' and f'/talent-curriculos/{UID}/' in p, p; s.pdfs.append(dict(id=str(len(s.pdfs)), name=p.split('/')[-1], created_at='2026-12-24T12:00:00Z', metadata=dict(size=len(q.post_data_buffer))))
            return s.j(route, {})
        corpo = json.loads(q.post_data) if q.post_data else None
        s.chamadas.append((m, p, corpo))
        if s.fora: return route.abort()
        if p.endswith('/token'):
            return s.j(route, dict(access_token='t', refresh_token='r', expires_in=3600, user=dict(id=UID, email='pessoa@exemplo.com', user_metadata=dict(full_name=s.nome))))
        if p.endswith('/talent_acesso'): return s.j(route, [dict(user_id=UID)] if s.acesso == 'assinante' else [])
        if p.endswith('/talent_piloto_acesso'): return s.j(route, [dict(ativo=True)] if s.acesso == 'piloto' else [])
        if p.endswith('/talent_vagas_resumo'): return s.j(route, [dict(total=0)])
        if p.endswith('/talent_portais_catalogo'): return s.j(route, CATALOGO)
        if p.endswith('/rpc/talent_perfil_profissional_iniciar'):
            if not s.tabela: return s.j(route, dict(message='Could not find the function'), 404)
            if s.linha is None:
                s.linha = s.vazia()
                if s.revs: s.linha.update(nome_exibicao=s.revs[-1]['nome'], onboarding_concluido_em=s.revs[-1]['criado_em'])
            return s.j(route, s.linha)
        if p.endswith('/talent_perfil_profissional') and m == 'POST':
            if not s.tabela: return s.j(route, {}, 404)
            s.linha = dict(s.linha or s.vazia(), **corpo); return route.fulfill(status=201, headers={'access-control-allow-origin': '*'})
        if p.endswith('/talent_perfil_revisoes'):
            if m == 'POST':
                s.revs.append(dict(corpo, criado_em='2026-12-22T10:00:00Z')); return s.j(route, [s.revs[-1]], 201)
            if ar.get('limit') == ['0']: return s.j(route, [])
            return s.j(route, s.revs[-1:])
        if p.endswith('/talent_respostas_candidato'):
            if m == 'POST':
                if not s.respostas_ok: return s.j(route, dict(message='row-level security'), 403)
                s.resp.append(corpo); return route.fulfill(status=201, headers={'access-control-allow-origin': '*'})
            return s.j(route, s.resp[-1:])
        return s.j(route, [] if m == 'GET' else None)

    def j(s, route, dado, status=200):
        route.fulfill(status=status, headers={'access-control-allow-origin': '*', 'access-control-expose-headers': '*'}, content_type='application/json', body=json.dumps(dado))


class Tela:
    def __init__(s, nav, porta, banco, w, h, nome, movimento='reduce'):
        s.b, s.w, s.nome, s.i, s.porta, s.erros, s.fora = banco, w, nome, 0, porta, [], []
        s.mov = movimento != 'reduce'; s.cx = nav.new_context(viewport=dict(width=w, height=h), service_workers='block', reduced_motion=movimento, has_touch=w < 700, locale='pt-BR')
        s.cx.route(lambda u: not u.startswith('http://127.0.0.1:'), banco.tratar)
        s.cx.on('request', lambda r: s.fora.append(r.url) if not re.search(r'127\.0\.0\.1|supabase\.co|photon\.komoot|^blob:|^data:', r.url) else None)
        s.p = s.cx.new_page(); s.p.on('pageerror', lambda e: s.erros.append(str(e)))
        s.p.add_init_script("sessionStorage.setItem('dassh-talent:pkce', JSON.stringify({v:'v',prov:'google',manter:false}))")

    def abrir(s):
        modo = 'app' if s.w < 700 else 'portal'
        s.p.goto(f'http://127.0.0.1:{s.porta}/talent/app/?view={modo}&code=x'); s.p.wait_for_selector('#raiz .abas, #raiz nav, .ob', timeout=15000)

    def ob(s): s.p.wait_for_selector('.ob-tela h1'); return s
    def h1(s): return s.p.locator('.ob-tela h1').last.inner_text()

    def espera(s, titulo):
        s.p.wait_for_function("t => { const h=[...document.querySelectorAll('.ob-tela h1')].pop(); return h && h.textContent.includes(t) }", arg=titulo, timeout=6000); s.p.wait_for_timeout(420 if s.mov else 190)

    def cap(s, nome):
        s.i += 1; s.p.wait_for_timeout(500 if s.mov else 120)
        larg = s.p.evaluate("Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll('.ob-palco,.tp-shell')].map(e => e.scrollWidth - e.clientWidth + innerWidth))")
        assert larg <= s.w + 5, f'{nome}: vazou na largura ({larg} > {s.w})'
        if CAPS: s.p.screenshot(path=str(CAPS / f'{s.nome}-{s.i:02d}-{nome}.png'))

    def op(s, texto): s.p.locator('.ob-op', has_text=texto).first.click()
    def chip(s, texto): s.p.locator('.ob-palco .chip').get_by_text(texto, exact=True).first.click()
    def seguir(s): s.p.locator('.ob-principal').click()
    def pular(s): s.p.locator('.ob-pular').click()

    def fim(s):
        assert not s.erros, s.erros
        assert not s.fora, ('chamou outro endereço', s.fora)
        s.cx.close()


def ti_curriculo(T):
    b = Banco(nome=''); t = T(b, 390, 844, 'ti'); t.abrir(); t.ob(); t.espera('Boas-vindas'); t.cap('inicio')
    t.op('Com o meu currículo'); t.espera('currículo'); t.cap('importar')
    antes = len(b.chamadas); t.p.set_input_files('.pi input[type=file]', PDF); t.p.wait_for_selector('.pi-rev'); t.espera('Encontramos isto'); t.cap('conferir-arquivo')
    assert not [c for c in b.chamadas[antes:] if 'talent_perfil' not in c[1] and c[0] == 'POST'], 'nada é enviado antes de confirmar'
    t.p.get_by_text('Usar estes dados').click(); t.espera('Confira quem você é'); t.cap('quem'); assert len(b.pdfs) == 1, 'ao confirmar, o PDF fica guardado'; assert t.p.locator('.ob input').first.input_value() == 'Ciclana Exemplo Prado'
    assert not b.linha.get('nome_exibicao'), 'nada do currículo é salvo antes de confirmar'
    t.seguir(); t.espera('Em que área'); t.cap('setor'); t.seguir() if t.p.locator('.ob-chip[aria-pressed=true]').count() else t.chip('Tecnologia')
    t.espera('especialidade'); t.cap('especialidade'); t.chip('DevOps'); t.espera('nível hoje'); t.cap('nivel'); t.op('Sênior')
    t.espera('já trabalhou'); t.cap('ferramentas'); assert t.p.locator('.fe-ficha[aria-pressed=true]').count() == 0, 'nenhuma ficha vem marcada'
    t.p.locator('.fe-ficha').get_by_text('Terraform', exact=True).click(); t.p.get_by_role('button', name='Estudei').click(); t.p.locator('.fe-ficha').get_by_text('Kubernetes', exact=True).click(); t.cap('ferramentas-nivel'); t.p.get_by_role('button', name='Domino').click(); t.cap('ferramentas-ok'); t.seguir()
    t.espera('outro nível'); t.chip('Pleno'); t.cap('outros-niveis'); t.seguir(); t.espera('Como você quer trabalhar'); t.op('Remoto'); t.op('Híbrido'); t.cap('modalidade'); t.seguir()
    t.espera('De onde você sai'); t.p.locator('.ob input[type=text]').fill('Recife'); t.p.wait_for_selector('.tg-option', timeout=5000); t.cap('cidade'); t.p.locator('.tg-option').first.click(); t.seguir()
    t.espera('contratação'); t.cap('regime'); t.op('Tanto faz'); t.espera('ganhar por mês'); t.cap('pretensao'); t.seguir(); t.espera('Onde procuramos'); t.cap('sites'); t.seguir(); t.espera('robô pode'); t.cap('automacao'); t.op('Sim, nas'); t.espera('Tudo pronto'); t.cap('pronto')
    t.seguir(); t.p.wait_for_selector('.ob', state='detached'); r = b.revs[-1]
    assert (r['niveis'], r['regimes'], r['areas'], r['candidaturas_automaticas'], r['portais'], r['raio_km'], r['salario_modo'], r['clt_min']) == (['Sênior', 'Pleno'], ['CLT', 'PJ'], ['DevOps'], True, None, 30, 'faixa', 10000), r
    assert b.resp == [dict(pergunta_id='experiencia_ferramentas', source_key=None, resposta=dict(itens=dict(terraform='estudei', kubernetes='dominio')))], b.resp
    assert b.linha['onboarding_concluido_em'] and b.linha['senioridade'] == 'Sênior' and 'niveis' not in b.linha and len(b.linha['experiencias']) >= 2
    t.abrir(); t.p.wait_for_timeout(700); assert not t.p.locator('.ob').count(), 'concluído não reabre'; t.fim()


def fora_de_ti(T):
    b = Banco(acesso='piloto'); t = T(b, 360, 740, 'saude'); t.abrir(); t.ob(); t.espera('Oi, Joana'); t.cap('inicio'); t.op('Sem arquivo')
    t.espera('Quem é você'); t.cap('quem'); t.p.locator('.ob input').nth(1).fill('Técnica de enfermagem'); t.seguir(); t.espera('Em que área'); t.cap('setor'); assert t.p.locator('.ob-chip[aria-pressed=true]').inner_text() == 'Saúde'; t.seguir()
    t.espera('nível hoje'); t.cap('nivel'); assert not t.p.locator('.ob-op', has_text='Arquitetura').count(); t.op('Pleno'); t.espera('já trabalhou'); t.cap('ferramentas'); assert not t.p.locator('.fe-ficha').get_by_text('Azure').count()
    t.p.locator('.fe-nova input').fill('Bomba de infusão'); t.p.locator('.fe-nova button').click(); t.p.get_by_role('button', name='Uso na prática').click(); t.cap('ferramentas-ok'); t.seguir()
    t.espera('Que cargos'); t.cap('cargos'); t.p.locator('.fe-nova input').fill('Técnica de enfermagem'); t.p.locator('.fe-nova button').click(); t.p.locator('.fe-nova input').fill('Instrumentadora'); t.cap('cargos-ok'); t.seguir()
    t.espera('outro nível'); t.seguir(); t.espera('Como você quer'); t.op('Presencial'); t.seguir(); t.espera('De onde'); t.pular(); t.espera('contratação'); t.op('CLT'); t.espera('ganhar por mês'); t.cap('pretensao-sem-tabela')
    assert t.p.locator('.ob-valor input').first.input_value() == '', 'fora de TI não chuta salário'
    t.seguir(); assert 'Preencha' in t.p.locator('.ob-aviso').inner_text(); t.cap('pretensao-erro'); t.p.locator('.ob-valor input').nth(0).fill('2800'); t.p.locator('.ob-valor input').nth(1).fill('3600'); t.p.wait_for_timeout(200); t.seguir()
    t.espera('Onde procuramos'); t.seguir(); t.espera('Tudo pronto'); t.cap('pronto'); t.seguir(); t.p.wait_for_selector('.ob', state='detached'); t.p.wait_for_timeout(300)
    r = b.revs[-1]; assert (r['areas'], r['termos_personalizados'], r['candidaturas_automaticas'], r['clt_min'], r['clt_max'], r['mba_concluido']) == (['Saúde'], ['Técnica de enfermagem', 'Instrumentadora'], False, 2800, 3600, None), r
    assert b.resp[-1]['resposta']['itens'] == {'bomba de infusao': 'pratica'}; t.fim()


def pular_tudo(T):
    b = Banco(respostas_ok=False); t = T(b, 390, 844, 'pular'); t.abrir(); t.ob(); t.op('Com o meu LinkedIn'); t.espera('LinkedIn'); t.cap('linkedin'); t.pular(); t.espera('Quem é você'); t.seguir()
    t.espera('Em que área'); t.chip('Tecnologia'); t.espera('especialidade'); t.chip('Suporte'); t.espera('nível hoje'); t.op('Júnior'); t.espera('já trabalhou'); t.pular()
    t.espera('Como você quer'); t.op('Remoto'); t.seguir(); t.espera('contratação'); t.op('PJ'); t.espera('ganhar'); t.p.get_by_text('Prefiro que o Talent').click(); t.espera('Onde'); t.seguir(); t.espera('robô'); t.op('Só com'); t.espera('Tudo pronto'); t.cap('pronto'); t.seguir(); t.p.wait_for_selector('.ob', state='detached')
    r = b.revs[-1]; assert (r['salario_modo'], r['niveis'], r['raio_km'], r['origem_distancia'], r['candidaturas_automaticas']) == ('inteligente', ['Júnior'], None, '', False); assert not b.resp; t.fim()


def voltar_fechar_retomar(T):
    b = Banco(); t = T(b, 390, 844, 'retomar'); t.abrir(); t.ob(); assert t.p.locator('.ob-icone').first.is_disabled(); t.op('Sem arquivo'); t.espera('Quem'); t.seguir(); t.espera('Em que área'); t.chip('Tecnologia'); t.espera('especialidade'); t.chip('Dados'); t.espera('nível')
    t.p.get_by_label('Voltar').click(); t.espera('especialidade'); assert t.p.locator('.ob-chip[aria-pressed=true]').inner_text() == 'Dados'; t.p.get_by_label('Voltar').click(); t.espera('Em que área'); t.chip('Finanças'); t.espera('nível'); t.op('Pleno'); t.espera('já trabalhou')
    assert not t.p.locator('.fe-ficha').get_by_text('Tableau').count(); t.p.wait_for_timeout(200)
    t.abrir(); t.ob(); t.espera('já trabalhou'); t.cap('retomou-apos-fechar-aba')
    t.p.get_by_label('Terminar depois').click(); t.p.wait_for_selector('.ob', state='detached'); t.p.wait_for_timeout(300); t.cap('terminou-depois'); assert b.linha['onboarding_respostas']['_adiado']
    t.abrir(); t.p.wait_for_timeout(900); assert not t.p.locator('.ob').count(), 'não insiste logo depois'
    t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.tp-continuar'); t.cap('perfil-continuar'); t.p.locator('.tp-continuar').click(); t.ob(); t.espera('já trabalhou'); t.fim()


def sem_rede(T):
    b = Banco(); t = T(b, 360, 740, 'rede'); t.abrir(); t.ob(); t.op('Sem arquivo'); t.espera('Quem'); t.seguir(); t.espera('Em que área'); t.p.wait_for_timeout(200); b.fora = True; t.chip('Tecnologia'); t.espera('especialidade'); t.p.wait_for_timeout(300); t.cap('sem-conexao')
    assert 'Sem conexão' in t.p.locator('.ob-aviso').inner_text(); t.chip('Redes'); t.espera('nível'); t.p.wait_for_timeout(250); assert t.p.evaluate("!!sessionStorage.getItem('talent:onboarding')"); b.fora = False
    assert b.linha['onboarding_passo'] == 'setor'
    t.abrir(); t.ob(); t.espera('nível'); assert 'Sem' not in t.p.locator('.ob-aviso').inner_text(); t.op('Pleno'); t.espera('já trabalhou'); t.p.wait_for_timeout(250); assert b.linha['onboarding_respostas']['area'] == 'Redes' and not t.p.evaluate("!!sessionStorage.getItem('talent:onboarding')")
    t.pular(); t.espera('outro nível'); t.pular(); t.espera('Como você'); t.op('Remoto'); t.seguir(); t.espera('contratação'); t.op('CLT'); t.espera('ganhar'); t.seguir(); t.espera('Onde'); t.seguir(); t.espera('robô'); t.op('Só com'); t.espera('Tudo pronto'); t.p.wait_for_timeout(200); b.fora = True; t.seguir(); t.p.wait_for_timeout(500); t.cap('falha-ao-concluir'); assert 'Não foi possível' in t.p.locator('.ob-aviso').inner_text()
    b.fora = False; t.seguir(); t.p.wait_for_selector('.ob', state='detached'); assert len(b.revs) == 1; t.fim()


def quem_ja_usa(T):
    b = Banco(revisao=dict(REVISAO)); t = T(b, 390, 844, 'jausa'); t.abrir(); t.p.wait_for_timeout(1200); assert not t.p.locator('.ob').count(), 'perfil preenchido não cai no onboarding'; t.fim()
    b = Banco(revisao=dict(REVISAO), tabela=False); t = T(b, 390, 844, 'semtabela'); t.abrir(); t.p.wait_for_timeout(1000); assert not t.p.locator('.ob').count()
    t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.vt'); t.cap('perfil-sem-tabela'); assert t.p.locator('.vt [data-editar]').count() == 1; t.p.locator('.vt [data-editar=topo]').click(); t.cap('dados-sem-tabela'); t.fim()
    b = Banco(revisao=None, tabela=False); t = T(b, 390, 844, 'novosemtabela'); t.abrir(); t.p.wait_for_timeout(1000); assert not t.p.locator('.ob').count(); t.fim()
    b = Banco(revisao=dict(REVISAO)); b.linha = b.vazia(); t = T(b, 390, 844, 'buscapronta'); t.abrir(); t.p.wait_for_timeout(1200); assert not t.p.locator('.ob').count() and b.linha['onboarding_concluido_em']; t.fim()


def ajustes(t): t.p.locator('#tp-aba-ajustes').click(); t.p.wait_for_selector('.tp-gaveta')


def com_perfil(w, h, nome, T, perfil=PERFIL, mov='reduce', **k):
    b = Banco(nome='Ciclana', revisao=dict(REVISAO), **k); b.linha = dict(b.vazia(), **perfil, onboarding_concluido_em='2026-12-01T10:00:00Z')
    t = T(b, w, h, nome, mov); t.abrir(); t.p.wait_for_timeout(400); t.p.locator('.pilot-tab', has_text='Perfil').click() if k.get('acesso') == 'piloto' else t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.vt'); t.p.wait_for_timeout(300); return b, t


def perfil(T):
    """Menu Busca e conta: tudo que saiu da vitrine continua acessível."""
    for w, h, nome in ((390, 844, 'perfil390'), (360, 740, 'perfil360'), (1366, 768, 'perfil1366')):
        b, t = com_perfil(w, h, nome, T); assert not re.search('Júnior|Pleno', t.p.locator('.vt').inner_text()), 'busca não aparece no perfil'
        ajustes(t); assert t.p.locator('.vt').is_hidden(); t.cap('ajustes'); tx = t.p.locator('.tp-ajustes').evaluate('e => e.textContent')
        for x in ('Minha busca', 'Vagas de interesse', 'Pretensão salarial', 'Currículos', 'Respostas frequentes', 'Conta e segurança', 'Cofre de acessos', 'Minha assinatura', 'Rever configuração inicial'): assert x in tx, x
        def linha(txt, gav=None):
            if w < 700 and not t.p.locator('.tp-row:visible', has_text=txt).count(): t.p.locator('.tp-gaveta', has_text=gav).click()
            t.p.locator('.tp-row:visible', has_text=txt).first.click(); t.p.wait_for_timeout(150)
        for txt, gav, c in [('Vagas de interesse', 'Minha busca', 'vagas'), ('Busca e inscrição', 'Minha busca', 'busca'), ('Pretensão', 'Minha busca', 'salario'), ('Respostas frequentes', 'Documentos', 'respostas'), ('Cofre', 'Conta', 'cofre')]:
            if w == 360 and c != 'vagas': continue
            linha(txt, gav); t.cap(c); t.p.locator('.tp-back').click(); t.p.wait_for_timeout(100); assert t.p.locator('.tp-gaveta').first.is_visible(), 'volta para Busca e conta'
        if w == 1366:
            linha('Rever configuração'); t.ob(); t.espera('Oi, Ciclana'); t.cap('refazer'); antes = len(b.chamadas); t.op('Só rever'); t.espera('Quem é você'); t.cap('refazer-quem'); t.seguir(); t.espera('Em que área'); t.cap('refazer-area')
            assert not [c for c in b.chamadas[antes:] if c[0] == 'POST'], 'refazer só grava no fim'; t.p.get_by_label('Fechar sem salvar').click(); t.p.wait_for_selector('.ob', state='detached')
        t.fim()


LONGO = dict(PERFIL, nome_exibicao='Maria Aparecida Fictícia de Albuquerque Vasconcelos Montenegro', titulo='Coordenadora de Operações Logísticas e Transformação de Processos | Gestão de equipes, indicadores e contratos de longo prazo com fornecedores',
    resumo='Coordeno operações. ' * 60 + '\nFale comigo: (81) 90000-0000 ou pessoa@exemplo.com', site_url='https://exemplo.invalid/' + 'a' * 120,
    experiencias=[dict(PERFIL['experiencias'][0], empresa='Companhia Nacional Fictícia de Armazenagem, Distribuição e Transporte Intermodal S.A.', cargo='Coordenadora de Operações Logísticas e Transformação de Processos', descricao='Conduzi a equipe e os indicadores da operação. ' * 25)] + PERFIL['experiencias'][1:],
    certificacoes=[dict(nome='Certificação com um nome bastante comprido para testar a quebra de linha no celular', emissor='Emissor Exemplo', obtida_em='2024-05', valida_ate='2027-05', codigo='COD-SECRETO-9')], competencias=PERFIL['competencias'] + ['Palavramuitocompridasemespaçosparatestaraquebra' + 'x' * 12])


def folha(t, nome):
    """Captura o perfil inteiro, não só o que cabe na tela."""
    t.cap(nome)
    if CAPS:
        h = t.p.viewport_size['height']; t.p.set_viewport_size(dict(width=t.w, height=int(t.p.locator('.tp-shell').bounding_box()['height']) + 260)); t.p.wait_for_timeout(150)
        t.p.screenshot(path=str(CAPS / f'{t.nome}-{t.i:02d}-{nome}-inteiro.png')); t.p.set_viewport_size(dict(width=t.w, height=h)); t.p.wait_for_timeout(100)


def vitrine(T):
    for w, h, nome in ((390, 844, 'vt390'), (360, 740, 'vt360'), (1366, 768, 'vt1366')):
        b, t = com_perfil(w, h, nome, T); p = t.p; vt = p.locator('.vt'); folha(t, 'leitura')
        assert p.locator('.tp-perfil input, .tp-perfil textarea, .tp-perfil select').count() == 0, 'abre em leitura, sem campo'
        tx = vt.inner_text()
        for x in ('Ciclana Exemplo Prado', 'Recife, PE', 'Remoto e híbrido', 'Só você vê', 'pessoa@exemplo.com', 'Cálculo inteligente', '2 anos', 'Formação', 'Idiomas'): assert x in tx, x
        assert [x.inner_text() for x in p.locator('.vt h3').all()] == ['Sobre', 'Experiência', 'Formação', 'Licenças e certificados', 'Competências e ferramentas', 'Idiomas', 'Só você vê']
        ruins = p.evaluate("[...document.querySelectorAll('.tp-perfil button,.tp-perfil a')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height<43||e.scrollWidth>e.clientWidth+1)).map(e=>e.textContent+'|'+e.getBoundingClientRect().height)"); assert not ruins, ruins
        if w == 1366:
            a, c = p.locator('.vt-col').nth(0).bounding_box(), p.locator('.vt-col').nth(1).bounding_box(); assert abs(a['width'] - c['width']) < 1 and abs(a['y'] - c['y']) < 1
        # editar uma seção: só os campos dela, e só ela é redesenhada
        antes = {k: p.locator(f'.vt section:has(#vt-{k})').element_handle() for k in ('experiencias', 'idiomas', 'sobre')}
        p.get_by_role('button', name='Editar sobre').click(); assert p.locator('.tp-editor .campo:visible').count() == 1; t.cap('editar-sobre'); p.locator('.tp-editor textarea:visible').fill('Novo resumo fictício.'); p.get_by_text('Salvar alterações').click()
        p.wait_for_selector('.vt:visible'); p.wait_for_timeout(250); assert 'Novo resumo fictício.' in vt.inner_text() and b.linha['resumo'] == 'Novo resumo fictício.'; assert p.evaluate("document.activeElement.dataset.editar") == 'sobre', 'foco volta para o lápis'
        assert antes['experiencias'].evaluate('e=>e.isConnected') and antes['idiomas'].evaluate('e=>e.isConnected') and not antes['sobre'].evaluate('e=>e.isConnected'), 'só a seção mexida é trocada'
        assert len(b.revs) == 2 and 'Novo resumo' in b.revs[-1]['resumo'] and b.revs[-1]['niveis'] == REVISAO['niveis'], 'os agentes recebem o perfil novo e a busca não muda'
        p.get_by_role('button', name='Editar experiência').click(); t.cap('editar-experiencia'); p.locator('.pf-item').first.get_by_role('button', name=re.compile('Editar')).click(); assert not p.locator('.pf-form label:visible', has_text='Fim').count(), 'emprego atual não pede fim'
        p.locator('.pf-form input').first.fill('Gerente Fictícia'); t.cap('editar-item'); p.get_by_role('button', name='Salvar', exact=True).click(); p.wait_for_selector('.vt:visible'); assert 'Gerente Fictícia' in vt.inner_text() and b.linha['experiencias'][0]['cargo'] == 'Gerente Fictícia'
        # ferramentas: gravam na resposta do robô; no perfil só as usadas
        p.get_by_role('button', name='Editar competências e ferramentas').click(); p.locator('.fe-ficha').get_by_text('Azure', exact=True).click(); p.get_by_role('button', name='Domino').click(); p.locator('.fe-ficha').get_by_text('Terraform', exact=True).click(); p.get_by_role('button', name='Estudei').click(); t.cap('editar-competencias')
        p.get_by_text('Salvar alterações').click(); p.wait_for_selector('.vt:visible'); f = p.locator('.vt section:has(#vt-competencias) .vt-chips').last.inner_text(); assert 'Azure' in f and 'domina' in f and 'Terraform' not in f, f; assert b.resp[-1]['resposta']['itens'] == dict(azure='dominio', terraform='estudei')
        # descartar
        p.get_by_role('button', name='Editar sobre').click(); p.locator('.tp-editor textarea:visible').fill('Não quero isto'); p.locator('.tp-back').click(); t.cap('nao-salvo'); p.get_by_role('button', name='Descartar').click(); assert 'Não quero isto' not in vt.inner_text() and p.locator('.tp-footer').is_hidden()
        # recrutador
        p.get_by_role('switch').click(); p.wait_for_timeout(250); folha(t, 'recrutador'); tx = vt.inner_text(); assert not re.search('pessoa@exemplo|Só você vê|Pretensão\\b.*inteligente|Adicionar', tx), tx; assert p.locator('.tp-perfil [data-editar]:visible, .vt-acoes').count() == 0 and p.get_by_role('switch').get_attribute('aria-checked') == 'true'
        p.keyboard.press('Space'); p.wait_for_timeout(100); assert p.get_by_role('switch').get_attribute('aria-checked') == 'false' and p.locator('.vt-acoes').count() == 1
        with p.expect_download() as d: p.get_by_role('button', name='Baixar currículo em PDF').click()
        assert d.value.suggested_filename == 'Curriculo-Ciclana-Exemplo-Prado.pdf'; dados = pathlib.Path(d.value.path()).read_bytes(); assert dados[:5] == b'%PDF-' and b'pessoa@exemplo.com' in dados and b'inteligente' not in dados
        if CAPS and w == 390: (CAPS / 'curriculo-ficticio.pdf').write_bytes(dados)
        assert 'PDF' in p.locator('.tp-recado').inner_text(); p.locator('#tp-aba-perfil').focus(); p.keyboard.press('ArrowRight'); assert p.evaluate('document.activeElement.id') == 'tp-aba-ajustes' and p.locator('.tp-gaveta').first.is_visible(); t.fim()


def vitrine_vazia(T):
    for w, h, nome in ((390, 844, 'vazio390'), (360, 740, 'vazio360'), (1366, 768, 'vazio1366')):
        b, t = com_perfil(w, h, nome, T, dict(nome_exibicao='Ciclana')); p = t.p; folha(t, 'convites'); assert p.locator('.vt-convite').count() == 6 and p.get_by_role('button', name='Importar currículo ou LinkedIn').first.is_visible()
        p.get_by_role('switch').click(); p.wait_for_timeout(150); assert p.locator('.vt-sec').count() == 0, 'seção vazia não aparece para fora'; t.cap('recrutador'); p.get_by_role('switch').click()
        p.get_by_role('button', name='Adicionar idioma').click(); assert p.locator('.pf-form').is_visible(), 'abre direto no item novo'; p.get_by_role('button', name='Salvar', exact=True).click(); assert 'Informe o idioma' in p.locator('.pf-form .erro').inner_text(); p.locator('.pf-form input').fill('Francês'); p.get_by_role('button', name='Salvar', exact=True).click(); p.wait_for_selector('.vt:visible'); assert b.linha['idiomas'] == [dict(idioma='Francês', nivel='')] and p.locator('.vt-convite').count() == 5
        if w == 390:
            p.get_by_role('button', name='Importar currículo ou LinkedIn').first.click(); p.set_input_files('.pi input[type=file]', PDF); p.wait_for_selector('.pi-rev'); t.cap('importar'); p.get_by_text('Usar e salvar').click(); p.wait_for_selector('.vt:visible'); p.wait_for_timeout(200); assert len(b.linha['experiencias']) >= 2 and p.locator('.vt-comeco').count() == 0; folha(t, 'importado')
        t.fim()


def curriculo_guardado(T):
    for w, h in ((360, 740), (390, 844), (1366, 768)):
        b, t = com_perfil(w, h, f'cv{w}', T); p = t.p; ed = lambda: p.evaluate("TalentCV.mount(document.body.appendChild(Object.assign(document.createElement('div'),{id:'cvx'})),{user_id:'%s',expira:Date.now()+9e6,access_token:'t'})" % UID)
        ed(); cx = p.locator('#cvx'); cx.get_by_text('Nenhum PDF guardado').wait_for(); cx.scroll_into_view_if_needed(); t.cap('vazio')
        for n in (1, 2): cx.locator('input[type=file]').set_input_files(PDF); p.wait_for_function("n => document.querySelectorAll('#cvx .tc-row').length === n", arg=n)
        assert cx.get_by_text('Em uso pelo robô').count() == 1 and 'Em uso' in cx.locator('.tc-row').first.inner_text() and 'O robô já usa este' in cx.inner_text(); t.cap('guardado')
        b.pdf_falha = True; cx.locator('input[type=file]').set_input_files(PDF); cx.get_by_text('Não foi possível concluir').wait_for(); assert cx.locator('.tc-row').count() == 2; t.fim()


def vitrine_longa(T):
    for w, h, nome in ((390, 844, 'longo390'), (360, 740, 'longo360'), (1366, 768, 'longo1366')):
        b, t = com_perfil(w, h, nome, T, LONGO); p = t.p; folha(t, 'leitura'); r = p.locator('.vt-resumo'); antes = r.bounding_box()['height']; m = p.locator('.vt section:has(#vt-sobre) .vt-mais'); m.click(); assert r.bounding_box()['height'] > antes * 1.5 and m.inner_text() == 'Ver menos' and m.get_attribute('aria-expanded') == 'true'; m.click(); assert abs(r.bounding_box()['height'] - antes) < 1
        assert p.evaluate("[...document.querySelectorAll('.vt *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+1).length") == 0
        p.get_by_role('switch').click(); tudo = p.locator('.vt').evaluate('e=>e.textContent'); assert not re.search('90000|pessoa@|COD-SECRETO', tudo) and '[contato oculto]' in tudo; t.fim()


def vitrine_falha(T):
    b, t = com_perfil(390, 844, 'falha', T); p = t.p; p.get_by_role('button', name='Editar sobre').click(); p.locator('.tp-editor textarea:visible').fill('Texto que não pode sumir'); b.fora = True; p.get_by_text('Salvar alterações').click(); p.wait_for_timeout(500); t.cap('ao-salvar')
    assert 'Não foi possível salvar' in p.locator('.tp-footer').inner_text() and p.locator('.tp-editor textarea:visible').input_value() == 'Texto que não pode sumir' and b.linha['resumo'] == PERFIL['resumo']
    b.fora = False; p.get_by_text('Salvar alterações').click(); p.wait_for_selector('.vt:visible'); assert b.linha['resumo'] == 'Texto que não pode sumir'
    p.get_by_role('button', name='Editar idiomas').click(); p.get_by_role('button', name='Adicionar idioma').click(); p.locator('.pf-form input').fill('Italiano'); b.fora = True; p.get_by_role('button', name='Salvar', exact=True).click(); p.wait_for_timeout(500); assert 'Italiano' in p.locator('.tp-editor').inner_text() and 'Não foi possível' in p.locator('.tp-footer').inner_text(); t.cap('item-ao-salvar')
    b.fora = False; p.get_by_text('Salvar alterações').click(); p.wait_for_selector('.vt:visible'); assert 'Italiano' in p.locator('.vt').inner_text()
    b.fora = True; p.evaluate("location.hash='#inicio'"); p.wait_for_timeout(300); p.evaluate("location.hash='#perfil'"); p.wait_for_selector('text=Não foi possível carregar'); b.fora = False; p.get_by_role('button', name='Tentar de novo').click(); p.wait_for_selector('.vt'); t.fim()


def vitrine_convidado(T):
    duas = [dict(PERFIL['experiencias'][0], empresa='Empresa Fictícia Um', cargo='Coordenadora de Operações', inicio='2023-03'), dict(PERFIL['experiencias'][0], empresa='Empresa Fictícia Dois', cargo='Consultora (PJ)', inicio='2024-10')]
    for w, h, nome in ((390, 844, 'convidado390'), (1366, 768, 'convidado1366')): um_convidado(*com_perfil(w, h, nome, T, dict(PERFIL, experiencias=duas), acesso='piloto'))


def um_convidado(b, t):
    p = t.p; folha(t, 'leitura'); assert p.locator('.vt-junto').all_inner_texts() == ['Em paralelo com Empresa Fictícia Um'] and p.locator('.vt-total').count() == 1; ajustes(t); t.cap('ajustes'); tx = p.locator('.tp-ajustes').evaluate('e=>e.textContent'); assert 'Refazer configuração inicial' in tx and 'Cofre' in tx and 'Conta e segurança' in tx; t.fim()


def vitrine_esqueleto(T):
    b = Banco(nome='Ciclana', revisao=dict(REVISAO)); b.linha = dict(b.vazia(), **PERFIL, onboarding_concluido_em='2026-12-01T10:00:00Z'); t = T(b, 390, 844, 'esqueleto', 'no-preference'); p = t.p; t.abrir(); p.wait_for_timeout(500); presas = []
    t.cx.route('**/talent_perfil_revisoes*', lambda r: presas.append(r)); p.evaluate("location.hash='#perfil'"); p.wait_for_selector('.tp-esq'); t.cap('perfil')
    an = p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest('.tp-esq')).map(a=>a.effect.getTiming().duration)"); assert an and all(d % 1600 == 0 for d in an), an
    t.cx.unroute('**/talent_perfil_revisoes*')
    for r in presas: b.tratar(r)
    p.wait_for_selector('.vt'); t.fim()


def computador(T):
    b = Banco(); t = T(b, 1366, 768, 'pc', 'no-preference'); t.abrir(); t.ob(); t.cap('inicio'); t.op('Sem arquivo'); t.espera('Quem'); t.cap('quem'); t.seguir(); t.espera('Em que área'); t.chip('Comercial'); t.espera('nível'); t.cap('nivel'); t.op('Gerência'); t.espera('já trabalhou'); t.p.locator('.fe-ficha').first.click(); t.cap('ferramentas'); t.pular(); t.espera('Que cargos'); t.cap('cargos'); t.pular(); t.espera('outro nível'); t.pular(); t.espera('Como você'); t.cap('modalidade'); t.fim()


def arquivo_que_falta(T):
    b = Banco(revisao=dict(REVISAO)); t = T(b, 390, 844, 'falta1'); vezes = []
    t.cx.route('**/profile.js*', lambda r: (vezes.append(1), r.abort() if len(vezes) == 1 else r.continue_())[1])
    t.abrir(); t.p.wait_for_selector('#raiz .abas', timeout=15000); assert len(vezes) == 2, 'recarrega sozinho uma vez'; t.fim()
    b = Banco(revisao=dict(REVISAO)); t = T(b, 390, 844, 'falta2'); ruim = [True]
    t.cx.route('**/profile.js*', lambda r: r.abort() if ruim[0] else r.continue_())
    t.p.goto(f'http://127.0.0.1:{t.porta}/talent/app/?view=app&code=x'); t.p.wait_for_selector('.falha button', timeout=15000); t.cap('aviso'); assert not b.chamadas, 'não gasta o login'
    ruim[0] = False; t.p.locator('.falha button').click(); t.p.wait_for_selector('#raiz .abas', timeout=15000); t.fim()


CENARIOS = [ti_curriculo, fora_de_ti, pular_tudo, voltar_fechar_retomar, sem_rede, quem_ja_usa, perfil, vitrine, vitrine_vazia, curriculo_guardado, vitrine_longa, vitrine_falha, vitrine_convidado, vitrine_esqueleto, computador, arquivo_que_falta]


class Mudo(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    if CAPS: CAPS.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=str(RAIZ))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    falhas = 0; feitos = 0
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        try:
            for c in CENARIOS:
                if SO and c.__name__ not in SO: continue
                feitos += 1; abertas = []
                def T(*a): x = Tela(nav, srv.server_port, *a); abertas.append(x); return x
                try: c(T); print('ok', c.__name__, flush=True)
                except Exception as e:
                    falhas += 1; print('FALHOU', c.__name__, abertas[-1].erros if abertas else '', '\n', ''.join(traceback.format_exc().splitlines(True)[-14:]), flush=True)
                    if CAPS and abertas:
                        try: abertas[-1].p.screenshot(path=str(CAPS / f'FALHA-{c.__name__}.png'))
                        except Exception: pass
                for x in abertas:
                    try: x.cx.close()
                    except Exception: pass
        finally: nav.close()
    srv.shutdown(); print(f'{feitos - falhas}/{feitos} cenários passaram'); sys.exit(1 if falhas else 0)


if __name__ == "__main__": main()
