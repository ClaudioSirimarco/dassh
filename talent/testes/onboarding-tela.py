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
        s.linha = linha; s.revs = [revisao] if revisao else []; s.resp = []; s.chamadas = []

    def vazia(s):
        return dict(user_id=UID, experiencias=[], formacao=[], certificacoes=[], idiomas=[], competencias=[], origem={}, onboarding_concluido_em=None, onboarding_passo=None, onboarding_respostas={})

    def tratar(s, route):
        q = route.request; u = urlparse(q.url); p = u.path; m = q.method; ar = parse_qs(u.query)
        if 'photon' in u.netloc:
            return s.j(route, {'features': [{'properties': dict(countrycode='BR', name='Recife', state='Pernambuco', osm_type='R', osm_id=1), 'geometry': dict(coordinates=[-34.9, -8.05])}]})
        if m == 'OPTIONS':
            return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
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
        s.cx.route(lambda u: '127.0.0.1' not in u, banco.tratar)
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
    assert not [c for c in b.chamadas[antes:] if 'talent_perfil' not in c[1] and c[0] == 'POST'], 'o arquivo não pode gerar envio'
    t.p.get_by_text('Usar estes dados').click(); t.espera('Confira quem você é'); t.cap('quem'); assert t.p.locator('.ob input').first.input_value() == 'Ciclana Exemplo Prado'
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
    t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.tp-gaveta'); t.cap('perfil-sem-tabela'); t.p.locator('.tp-gaveta').first.click(); t.p.get_by_text('Dados profissionais').last.click(); t.cap('dados-sem-tabela'); t.fim()
    b = Banco(revisao=None, tabela=False); t = T(b, 390, 844, 'novosemtabela'); t.abrir(); t.p.wait_for_timeout(1000); assert not t.p.locator('.ob').count(); t.fim()
    b = Banco(revisao=dict(REVISAO)); b.linha = b.vazia(); t = T(b, 390, 844, 'buscapronta'); t.abrir(); t.p.wait_for_timeout(1200); assert not t.p.locator('.ob').count() and b.linha['onboarding_concluido_em']; t.fim()


def perfil(T):
    for w, h, nome in ((390, 844, 'perfil390'), (360, 740, 'perfil360'), (1366, 768, 'perfil1366')):
        b = Banco(nome='Ciclana', revisao=dict(REVISAO)); b.linha = dict(b.vazia(), **PERFIL, onboarding_concluido_em='2026-12-01T10:00:00Z'); t = T(b, w, h, nome); t.abrir(); t.p.wait_for_timeout(500); t.p.evaluate("location.hash='#perfil'"); t.p.wait_for_selector('.tp-gaveta'); t.p.wait_for_timeout(300); t.cap('menu')
        ident = t.p.locator('.tp-identity').inner_text(); assert 'Júnior' not in ident and 'Pleno' not in ident, ident
        def linha(txt, gav=None):
            if w < 700 and not t.p.locator('.tp-row:visible', has_text=txt).count(): t.p.locator('.tp-gaveta', has_text=gav).click()
            t.p.locator('.tp-row:visible', has_text=txt).first.click(); t.p.wait_for_timeout(150)
        if w < 700: t.p.locator('.tp-gaveta').first.click(); t.cap('gaveta-perfil')
        for txt, gav, c in [('Sobre você', 'Perfil profissional', 'sobre'), ('Experiência', 'Perfil profissional', 'experiencia'), ('Idiomas e', 'Perfil profissional', 'idiomas'), ('Ferramentas e', 'Perfil profissional', 'ferramentas'), ('Importar', 'Perfil profissional', 'importar'), ('Ver como', 'Perfil profissional', 'vitrine'), ('Vagas de interesse', 'Minha busca', 'vagas'), ('Busca e inscrição', 'Minha busca', 'busca'), ('Pretensão', 'Minha busca', 'salario'), ('Respostas frequentes', 'Documentos', 'respostas')]:
            if w == 360 and c not in ('ferramentas', 'vitrine', 'experiencia'): continue
            linha(txt, gav); t.cap(c)
            if c == 'experiencia': t.p.get_by_role('button', name='Editar').first.click(); t.cap('experiencia-editar'); assert not t.p.locator('.pf-form label:visible', has_text='Fim').count(), 'emprego atual não pede fim'; t.p.get_by_role('button', name='Cancelar', exact=True).click(); t.p.wait_for_timeout(100)
            if c == 'vitrine': assert not re.search('Júnior|Pleno', t.p.locator('.vt').inner_text()), 'busca não aparece no cartão do perfil'
            if c == 'ferramentas' and w != 1366:
                t.p.locator('.fe-ficha').get_by_text('Azure', exact=True).click(); t.p.get_by_role('button', name='Domino').click(); t.p.wait_for_timeout(100); t.cap('ferramentas-marcada'); t.p.get_by_text('Salvar alterações').click(); t.p.wait_for_timeout(400); assert b.resp[-1]['resposta']['itens'] == {'azure': 'dominio'} and len(b.revs) == 1, (b.resp, len(b.revs))
            t.p.locator('.tp-back').click(); t.p.wait_for_timeout(100)
        if w == 1366:
            linha('Rever configuração'); t.ob(); t.espera('Oi, Ciclana'); t.cap('refazer'); antes = len(b.chamadas); t.op('Só rever'); t.espera('Quem é você'); t.cap('refazer-quem'); t.seguir(); t.espera('Em que área'); t.cap('refazer-area')
            assert not [c for c in b.chamadas[antes:] if c[0] == 'POST'], 'refazer só grava no fim'; t.p.get_by_label('Fechar sem salvar').click(); t.p.wait_for_selector('.ob', state='detached')
        t.fim()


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


CENARIOS = [ti_curriculo, fora_de_ti, pular_tudo, voltar_fechar_retomar, sem_rede, quem_ja_usa, perfil, computador, arquivo_que_falta]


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


main()
