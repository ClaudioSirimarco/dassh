"""Tela da aba Fazer no navegador, com API simulada e dados fictícios (nada sai para a rede).
Uso: python talent/testes/fazer-tela.py [pasta das capturas]   (precisa de playwright + chromium)"""
import json, os, re, sys, threading, time, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from titular_dados import cartoes
ThreadingHTTPServer.request_queue_size = 128  # com a fila padrão (5), a máquina cheia recusava arquivos do app

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CAPS = sys.argv[1] if len(sys.argv) > 1 else None
if CAPS: os.makedirs(CAPS, exist_ok=True)
EMP = ['Aurora Sistemas', 'Banco Horizonte', 'Cooperativa Serra Azul', 'Delta Telecom', 'Estrela Varejo', 'Fábrica Norte', 'Grupo Mirante de Tecnologia e Serviços Integrados', 'Hospital Vale Verde']
CARGO = ['Analista de Infraestrutura Pleno', 'Analista de Segurança da Informação Sênior - Foco em Detecção e Resposta', 'Técnico de Suporte N2', 'Engenheiro DevOps', 'Analista SOC Júnior']
SN = ['Sim', 'Não']; NIV = ['nunca', 'estudei', 'pratica', 'dominio']

def base(qtd):
    """qtd=140 imita a conta real: muitas vagas com 1 pergunta, umas com várias, repetidas, ferramentas, encerradas e lixo."""
    P, F, R, V = [], [], [], []
    def vaga(i, ad=None, estado='pergunta_pendente'):
        sk = f'gupy:portal:{9000+i}'
        F.append(dict(source_key=sk, portal='gupy', estado=estado, aderencia=ad, perguntas=[]))
        R.append(dict(source_key=sk, portal='gupy', empresa=EMP[i % 8], vaga=CARGO[i % 5], link=f'https://exemplo.test/vaga/{i}'))
        return sk, EMP[i % 8], CARGO[i % 5]
    def perg(v, pid, texto, tipo='texto', ops=None, escopo='vaga'):
        sk, e, c = v
        P.append(dict(pergunta_id=pid, texto=texto, tipo=tipo, opcoes=ops or [], escopo=escopo, estado='aberta', criado_em='2026-12-20T10:00:00Z', contexto=dict(source_key=sk, empresa=e, vaga=c, portal='gupy', texto_original=texto)))
        if sk: next(f for f in F if f['source_key'] == sk)['perguntas'].append(pid)
    if qtd == 0: return P, F, R, V
    if qtd == 1:
        perg(vaga(1, 91), 'espanhol', 'Qual o seu nível de espanhol para atender clientes?'); return P, F, R, V
    v0 = vaga(0, 97)
    perg(v0, 'colab', '1. Você é colaborador(a) do Sistema Serra Azul?', 'escolha', SN)
    perg(v0, 'modelo', '2. Qual modelo de trabalho você tem disponibilidade?', 'escolha', ['Presencial ou híbrido (moro na cidade ou região).', 'Avalio possibilidade de mudança.', 'Apenas remoto.'])
    perg(v0, 'caso', '3. Descreva um incidente de segurança que você tratou do início ao fim.')
    perg(v0, 'normas', '4. Com quais normas você já atuou?', 'multipla', ['ISO 27001', 'NIST', 'LGPD', 'PCI DSS'])
    for i in (1, 2): perg(vaga(i, 88 - i), 'colab', f'{i+1}. Você é colaborador(a) do Sistema Serra Azul?', 'escolha', SN)
    v3 = vaga(3, 93); perg(v3, 'ferramenta_terraform', 'Terraform', 'escolha', NIV, 'global')
    F.append(dict(source_key='gupy:portal:9900', portal='gupy', estado='pergunta_pendente', aderencia=79, perguntas=['ferramenta_terraform'])); R.append(dict(source_key='gupy:portal:9900', portal='gupy', empresa='Usina Solar Leste', vaga='SRE Pleno', link='https://exemplo.test/9900'))
    perg(vaga(4, 86), 'exp_docker', 'Você já trabalhou com Docker, Ansible e Zabbix?')
    perg(vaga(5, 85), 'exp_vee', 'Possui experiência com Veeam?', 'escolha', SN)
    perg(vaga(6, 84), 'exp_stor', 'Já administrou Fortinet, VMware, Hyper-V, Grafana e Linux?')
    v7 = vaga(7, 90)
    perg(v7, 'societaria', 'Você tem alguma participação societária?', 'escolha', SN, 'global')
    perg(v7, 'acessibilidade', 'Precisa de algum recurso de acessibilidade no processo seletivo?', 'texto', None, 'global')
    perg(v7, 'pretensao_salarial', '7. Qual sua pretensão Salarial?', 'texto', None, 'global')
    perg(v7, 'opc1', 'Sim', 'escolha', SN); perg(v7, 'opc2', 'R$ 2.000,00 - R$ 2.500,00', 'escolha', SN)
    perg(vaga(8, 70), 'p6', 'Pergunta 6 de experiência técnica específica')
    P.append(dict(pergunta_id='solta', texto='Aceita viajar a trabalho?', tipo='escolha', opcoes=SN, escopo='vaga', estado='aberta', criado_em='2026-12-20', contexto={}))
    i = 10
    while len(P) < qtd - 60: perg(vaga(i, None if i % 2 else 60 + i % 35), f'u{i}', f'Você tem disponibilidade para atuar na unidade {i}, em regime híbrido?', *(('escolha', SN) if i % 3 else ('texto',))); i += 1
    while len(P) < qtd: perg(vaga(i, 90, 'cancelada'), f'x{i}', f'Pergunta de vaga encerrada número {i}?'); i += 1
    return P, F, R, V

class Banco:
    def __init__(s, qtd): s.P, s.F, s.R, s.V = base(qtd); s.resp, s.chamadas, s.modo, s.lentidao, s.espera = [], [], 'ok', 0, 7; s.cartoes = None  # None = servidor ainda sem os cartões
    def tratar(s, metodo, url, corpo):
        u = urlparse(url); q = {k: v[0] for k, v in parse_qs(u.query).items()}; cam = u.path
        if cam.startswith('/auth/v1/token'): return 200, dict(access_token='t', refresh_token='r', expires_in=3600, expires_at=int(time.time()) + 3600, user=dict(id='u1', email='pessoa@exemplo.test'))
        if cam == '/rest/v1/rpc/talent_pergunta_responder':
            if s.modo == 'erro': return 500, dict(message='falha simulada')
            if corpo['p_pergunta_id'] == 'experiencia_ferramentas':
                it = (corpo.get('p_resposta') or {}).get('itens')
                if s.modo == 'sem_niveis' or corpo.get('p_source_key') or not it or any(not re.match(r'^[a-z0-9][a-z0-9 +#./_-]{0,59}$', k) or v not in NIV for k, v in it.items()): return 400, dict(message='recusado')
                antes = next((r['resposta']['itens'] for r in s.resp if r['pergunta_id'] == 'experiencia_ferramentas'), {}); s.chamadas.append(('niveis', dict(corpo, soma={**antes, **it})))
                s.resp.insert(0, dict(source_key=None, pergunta_id='experiencia_ferramentas', resposta=dict(itens={**antes, **it}), criado_em=f'2026-12-22T10:00:{len(s.resp):02d}Z')); return 200, dict(vagas_liberadas=0)
            s.chamadas.append(('responder', corpo)); a = [p for p in s.P if p['pergunta_id'] == corpo['p_pergunta_id'] and (p['escopo'] != 'vaga' or corpo['p_source_key'] is None or p['contexto'].get('source_key') == corpo['p_source_key'])]
            if len(a) != 1: return 400, dict(message='pergunta não encontrada ou repetida')
            s.P.remove(a[0]); lib = 0
            for f in s.F:
                if f['estado'] == 'pergunta_pendente' and a[0]['pergunta_id'] in f['perguntas'] and (a[0]['escopo'] != 'vaga' or f['source_key'] == a[0]['contexto'].get('source_key')):
                    f['perguntas'].remove(a[0]['pergunta_id'])
                    if not f['perguntas']: f['estado'] = 'liberada'; lib += 1
            return 200, dict(vagas_liberadas=lib)
        if cam == '/rest/v1/rpc/dassh_cartoes': return (404, dict(code='PGRST202')) if s.cartoes is None else (200, dict(total=len(s.cartoes), itens=s.cartoes))
        if cam == '/rest/v1/rpc/dassh_responder':
            if s.modo == 'erro': return 500, dict(message='falha simulada')
            s.chamadas.append(('cartao', corpo)); s.cartoes = [c for c in s.cartoes if c['id'] != corpo['p_id']]; return 200, dict(repetida=False, resolucao=corpo['p_acao'])
        if cam == '/rest/v1/rpc/talent_match_decidir':
            if s.modo == 'erro': return 500, {}
            s.chamadas.append(('decidir', corpo)); next(f for f in s.F if f['source_key'] == corpo['p_source_key'])['estado'] = 'cancelada'; return 200, dict(estado='descartada_triagem')
        if cam == '/rest/v1/rpc/talent_vaga_desistir':
            if metodo == 'GET': return 400, dict(code='22023', message='chave inválida')  # consulta do app: a função existe?
            s.chamadas.append(('desistir', corpo)); next(f for f in s.F if f['source_key'] == corpo['p_source_key'])['estado'] = 'cancelada'; s.P = [p for p in s.P if p['contexto'].get('source_key') != corpo['p_source_key']]; return 200, dict(estado='cancelada')
        if cam == '/rest/v1/talent_respostas_candidato':
            if metodo == 'POST':
                return 403, dict(code='42501', message='row-level security')
            return 200, [r for r in s.resp if 'pergunta_id' not in q or r['pergunta_id'] == q['pergunta_id'][3:]]
        if cam == '/rest/v1/talent_perguntas': return 200, [p for p in s.P if 'pergunta_id' not in q or p['pergunta_id'] == q['pergunta_id'][3:]]
        if cam == '/rest/v1/talent_fila_envio': return 200, [f for f in s.F if f['perguntas']]
        if cam == '/rest/v1/talent_cloud_radar': return 200, [r for r in s.R if 'source_key' not in q or r['source_key'] in q['source_key']]
        if cam == '/rest/v1/talent_vagas_resumo': return 200, [dict(total=2, enviadas=1, descartadas=0, em_aberto=1, enviadas_hoje=0, aberto_robo=1, aberto_voce=0, aberto_conferir=0, aberto_decidir=0, esteira_fila=3, esteira_match=2, perguntas_abertas=len(s.P), vagas_esperando=s.espera)]
        if cam == '/rest/v1/talent_vagas': return 200, [dict(chave=f'v|gupy|{n}', plataforma='Gupy', empresa=EMP[n], vaga=CARGO[n], id_vaga=str(n), status='x', classe=c, situacao='robo', origens=[f'gupy:{n}'], atualizada_em='2026-12-20', ficha=dict(proximo_passo='Conferir o e-mail')) for n, c in ((1, 'enviada'), (2, 'em_aberto'))]
        if cam == '/rest/v1/talent_acesso': return 200, [dict(user_id='u1')]
        return 200, []

def servidor():
    class H(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=RAIZ)); threading.Thread(target=s.serve_forever, daemon=True).start(); return s
ok = 0
def confere(cond, nome):
    global ok
    if not cond: raise AssertionError(nome)
    ok += 1

def main():
    srv = servidor(); porta = srv.server_address[1]
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        try:
            def abrir(larg, alt, banco, vista, preparar=None, esperar=True):
                ctx = nav.new_context(viewport=dict(width=larg, height=alt), device_scale_factor=1, service_workers='block', reduced_motion='reduce'); pg = ctx.new_page(); pg.set_default_timeout(6000); erros = []
                pg.on('pageerror', lambda e: erros.append(str(e))); pg.erros = erros; pg.banco = banco; pg.caiu = False
                def rota(r):
                    if pg.caiu: return r.abort()
                    cab = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
                    if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers=cab)
                    if '/talent_perguntas' in r.request.url and banco.modo == 'leitura': return r.fulfill(status=500, headers=cab, body='{}')
                    st, d = banco.tratar(r.request.method, r.request.url, json.loads(r.request.post_data) if r.request.post_data else None)
                    r.fulfill(status=st, headers=cab, content_type='application/json', body='' if d is None else json.dumps(d))
                pg.route('https://**/*', rota)
                pg.goto(f'http://127.0.0.1:{porta}/talent/app/?view={vista}#fazer'); pg.click('#abre-email'); pg.fill('#email', 'pessoa@exemplo.test'); pg.fill('#senha', 'senha-ficticia'); pg.locator('#bio').count() and pg.uncheck('#bio'); pg.press('#senha', 'Enter')
                if esperar: pg.wait_for_selector('.fz-lista[data-viva]')
                return pg
            def foto(pg, nome, cheia=False):
                pg.wait_for_timeout(120)
                larg = pg.evaluate('[document.documentElement.scrollWidth, innerWidth]'); confere(larg[0] <= larg[1], nome + ': sem rolagem lateral ' + str(larg)); confere(pg.evaluate("[...document.querySelectorAll('.fz .btn')].every(e=>!e.offsetParent||e.scrollWidth<=e.clientWidth+1)"), nome + ': botão sem texto espremido')
                fora = pg.evaluate('''()=>[...document.querySelectorAll('.fz *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)}).map(e=>e.className||e.tagName)'''); confere(not fora, f'{nome}: nada cortado {fora[:3]}')
                if CAPS: pg.screenshot(path=os.path.join(CAPS, nome + '.png'), full_page=cheia)
            def achar(pg, t):
                while not pg.locator('.fz-vaga', has_text=t).count(): pg.click('.fz-lista>.fz-mais')
                return pg.locator('.fz-vaga', has_text=t).first
            def fim(pg): confere(not pg.erros, 'sem erro de script: ' + str(pg.erros)); pg.context.close()
            espera_vagas = lambda b: len({f['source_key'] for f in b.F if f['estado'] == 'pergunta_pendente' and any(p != 'p6' for p in f['perguntas'])})

            # ---------- 390 × 844, app, 140 perguntas ----------
            b = Banco(140); confere(len(b.P) == 140, '140 perguntas'); pg = abrir(390, 844, b, 'app'); n0 = espera_vagas(b)
            confere(pg.locator('.fz-vaga').count() == 5, 'no máximo 5 vagas na entrada')
            expect(pg.locator('.fz-topo h2')).to_have_text(f'{n0} vagas esperando você'); expect(pg.locator('[data-s=fazer] .tq-badge')).to_have_text(str(n0)); confere(True, 'selo conta vagas')
            confere(pg.evaluate("document.querySelector('#conteudo').scrollHeight/innerHeight") < 2, 'lista cabe em menos de duas telas'); foto(pg, '390-lista-140')
            pg.evaluate("document.querySelector('#conteudo').scrollTop=9999"); foto(pg, '390-lista-140-fim')
            confere('número 1' not in pg.inner_text('.fz') and 'R$ 2.000' not in pg.inner_text('.fz'), 'opção solta não aparece')
            pg.click('.fz-lista>.fz-mais'); confere(pg.locator('.fz-vaga').count() == 10, 'ver mais traz 5')
            # vaga com 4 perguntas: topo sempre visível, pular, voltar, erro e nova tentativa
            achar(pg, 'Faltam 4 respostas').locator('.fz-vaga-b').click()
            expect(pg.locator('.fz-cab h2')).to_have_text('Aurora Sistemas'); expect(pg.locator('.fz-cab .fz-cargo')).to_be_visible(); expect(pg.locator('.fz-prog span')).to_have_text('1 de 4'); foto(pg, '390-vaga-repetida')
            confere(pg.locator('.fz-qual').count() == 3, 'diz em quais 3 vagas vale'); expect(pg.locator('.fz-acoes .lime')).to_have_text('Usar nas 3 vagas')
            pg.locator('.fz-qual').nth(2).click(); expect(pg.locator('.fz-acoes .lime')).to_have_text('Usar nas 2 vagas')
            pg.click('.fz-acoes .lime'); expect(pg.locator('.fz-erro')).to_have_text('Escolha uma opção.')
            pg.click('.tq-option:has-text("Não")'); pg.click('.fz-acoes .lime'); expect(pg.locator('.fz-prog span')).to_have_text('2 de 4'); pg.wait_for_timeout(150)
            g = [c for t, c in b.chamadas if c['p_pergunta_id'] == 'colab']; confere(len(g) == 2 and len({c['p_source_key'] for c in g}) == 2 and g[0]['p_resposta'] == {'valor': 'Não'}, 'gravou por vaga, só nas 2 escolhidas')
            foto(pg, '390-vaga-opcoes'); pg.click('.fz-acoes button:has-text("Pular")'); expect(pg.locator('.fz-prog span')).to_have_text('3 de 4')
            b.modo = 'erro'; pg.fill('.fz textarea', 'Texto que não pode se perder.'); pg.click('.fz-acoes .lime'); expect(pg.locator('.fz-falha')).to_be_visible(); expect(pg.locator('.fz-prog span')).to_have_text('4 de 4'); foto(pg, '390-erro-ao-gravar')
            b.modo = 'ok'; pg.click('.fz-falha button'); expect(pg.locator('.fz-falha')).to_have_count(0); confere(any(c['p_resposta'] == {'valor': 'Texto que não pode se perder.'} for t, c in b.chamadas if t == 'responder'), 'nova tentativa grava o mesmo texto')
            pg.click('.tq-option:has-text("LGPD")'); pg.click('.tq-option:has-text("NIST")'); pg.click('.fz-acoes .lime'); expect(pg.locator('.fz-fim h3')).to_have_text('1 pergunta ficou para depois'); foto(pg, '390-fim')
            confere(b.chamadas[-1][1]['p_resposta'] == {'valor': ['LGPD', 'NIST']}, 'múltipla vai como lista')
            pg.click('.fz-voltar'); confere(achar(pg, '97%').inner_text().find('Falta 1 resposta') > 0, 'cartão atualizado no lugar')
            # ferramentas
            pg.click('.fz-entrada:has-text("Ferramentas")'); confere(pg.locator('.fz-ficha').count() == 6, '6 fichas por vez'); foto(pg, '390-ferramentas')
            pg.click('.fz-passo>.fz-mais'); confere(pg.locator('.fz-ficha').count() == 10, 'ver mais fichas')
            nivel = lambda f, v: pg.locator('.fz-ficha', has=pg.locator(f'b:text-is("{f}")')).locator(f'button:text-is("{v}")').click()
            nivel('Terraform', 'Estudei'); nivel('Veeam', 'Pratico'); nivel('Docker', 'Pratico'); nivel('Ansible', 'Nunca'); confere(pg.locator('.fz-previa .fz-qual').count() == 1, 'só prevê o que está completo')
            nivel('Zabbix', 'Domino'); confere('Docker: uso na prática. Ansible: nunca usei. Zabbix: domino.' in pg.inner_text('.fz-previa'), 'mostra o texto antes de gravar'); pg.locator('.fz-previa').scroll_into_view_if_needed(); foto(pg, '390-ferramentas-previa')
            b.resp.append(dict(source_key=None, pergunta_id='experiencia_ferramentas', resposta=dict(itens=dict(cobol='dominio', terraform='nunca')), criado_em='2026-12-01'))
            pg.click('.fz-acoes .lime'); expect(pg.locator('.fz-ficha')).to_have_count(5); pg.wait_for_timeout(200)
            nv = [c for t, c in b.chamadas if t == 'niveis'][-1]; confere('p_source_key' not in nv and nv['soma'] == dict(cobol='dominio', terraform='estudei', veeam='pratica', docker='pratica', ansible='nunca', zabbix='dominio'), 'junta com o que a outra tela gravou')
            r = {c['p_pergunta_id']: c for t, c in b.chamadas if t == 'responder'}; confere(r['ferramenta_terraform']['p_resposta'] == {'valor': 'estudei'} and r['exp_vee']['p_resposta'] == {'valor': 'Sim'}, 'responde ferramenta_<nome> e o Sim/Não')
            confere(all(f['estado'] == 'liberada' for f in b.F if f['source_key'] in ('gupy:portal:9900', 'gupy:portal:9003')), 'libera as vagas que esperavam a ferramenta')
            pg.click('.fz-voltar'); pg.click('.fz-entrada:has-text("Valem para várias")'); foto(pg, '390-gerais')
            pg.click('.tq-option:has-text("Não")'); pg.click('.fz-acoes .lime'); pg.click('.fz-voltar')
            # sem vaga identificada nunca se mistura; paradas sem texto à parte
            confere(pg.locator('.fz-resto .fz-entrada').count() == 1 and pg.locator('.fz-paradas').count() == 1, 'blocos à parte')
            # desistir: erro devolve, depois grava
            alvo = pg.locator('.fz-vaga').first; nome = alvo.locator('strong').inner_text(); alvo.locator('.fz-vaga-b').click(); pg.click('.fz-desistir .fz-link'); foto(pg, '390-desistir')
            b.modo = 'erro'; antes = espera_vagas(b); pg.click('.fz-desistir .ink'); expect(pg.locator('.fz-falha')).to_contain_text('Não deu para desistir'); expect(pg.locator('.fz-topo h2')).to_have_text(f'{antes} vagas esperando você')
            b.modo = 'ok'; pg.click('.fz-falha button'); expect(pg.locator('.fz-topo h2')).to_have_text(f'{antes-1} vagas esperando você'); confere(b.chamadas[-1][0] == 'decidir' and b.chamadas[-1][1]['p_decisao'] == 'esquerda', 'desistência gravada')
            # sem rede: mostra a última consulta e a resposta volta
            pg.caiu = True; pg.context.set_offline(True); pg.click('.fz-topo .btn'); expect(pg.locator('.fz-resumo')).to_contain_text('sem internet'); foto(pg, '390-sem-rede'); pg.context.set_offline(False); pg.caiu = False
            fim(pg)
            # níveis recusados pelo banco (regra de hoje): a vaga é respondida mesmo assim
            b = Banco(140); b.modo = 'sem_niveis'; pg = abrir(390, 844, b, 'app'); pg.click('.fz-entrada:has-text("Ferramentas")'); pg.locator('.fz-ficha', has_text='Terraform').locator('button:has-text("Nunca")').click(); pg.click('.fz-acoes .lime')
            expect(pg.locator('.fz-falha')).to_contain_text('Níveis não guardados'); confere(any(c.get('p_pergunta_id') == 'ferramenta_terraform' for t, c in b.chamadas), 'pergunta da ferramenta respondida'); foto(pg, '390-niveis-recusados'); fim(pg)

            # ---------- 360 × 740 ----------
            b = Banco(1); pg = abrir(360, 740, b, 'app'); expect(pg.locator('.fz-topo h2')).to_have_text('1 vaga esperando você'); foto(pg, '360-lista-1'); pg.click('.fz-vaga-b'); confere(pg.locator('.fz-prog').is_hidden(), 'uma pergunta só não tem progresso'); foto(pg, '360-vaga-1')
            pg.fill('.fz textarea', 'Intermediário'); pg.click('.fz-acoes .lime'); expect(pg.locator('.fz-fim')).to_contain_text('voltou para a fila do robô'); foto(pg, '360-fim-1'); pg.click('.fz-acoes button:has-text("Voltar")'); expect(pg.locator('.fz-topo h2')).to_have_text('Nada esperando você'); confere(pg.locator('[data-s=fazer] .tq-badge').is_hidden(), 'selo some'); fim(pg)
            pg = abrir(360, 740, Banco(0), 'app'); foto(pg, '360-vazio'); fim(pg)
            b = Banco(1); b.modo = 'leitura'; pg = abrir(360, 740, b, 'app', esperar=False); expect(pg.locator('.fz-vazio')).to_contain_text('Não deu para carregar'); expect(pg.locator('[data-s=fazer] .tq-badge')).to_have_text('7'); foto(pg, '360-erro-leitura'); b.modo = 'ok'; pg.click('.fz-vazio button'); expect(pg.locator('.fz-vaga')).to_have_count(1); fim(pg)
            # candidatura começada na Gupy: desistir usa a função própria, não o Match
            b = Banco(1); b.F[0]['source_key'] = b.P[0]['contexto']['source_key'] = 'Gupy:candidatura:77'; b.R = []; pg = abrir(360, 740, b, 'app'); pg.click('.fz-vaga-b'); pg.click('.fz-desistir .fz-link'); expect(pg.locator('.fz-desistir')).not_to_contain_text('Match'); foto(pg, '360-desistir-candidatura')
            pg.click('.fz-desistir .ink'); expect(pg.locator('.fz-topo h2')).to_have_text('Nada esperando você'); confere(b.chamadas == [('desistir', dict(p_source_key='Gupy:candidatura:77'))], 'desistência da candidatura gravada'); fim(pg)
            pg = abrir(360, 740, Banco(140), 'app'); foto(pg, '360-lista-140'); pg.click('.fz-entrada:has-text("Ferramentas")'); foto(pg, '360-ferramentas'); fim(pg)
            pg = abrir(390, 844, Banco(140), 'portal'); expect(pg.locator('[data-fazer-vagas]')).not_to_have_text('—'); pg.locator('#fazer').scroll_into_view_if_needed(); foto(pg, '390-portal'); fim(pg)
            # ---------- cartões do robô (cartoes.js): o que travou vem primeiro, com o link e as respostas que o servidor oferece ----------
            GRADE = '''()=>[...document.querySelectorAll('.dc-acoes')].map(g=>{const r=g.getBoundingClientRect(),b=[...g.children].map(e=>{const x=e.getBoundingClientRect();return [Math.round(x.left-r.left),Math.round(x.right-r.left),Math.round(x.top),x.height,e.scrollWidth>e.clientWidth+1]});return {larg:Math.round(r.width),b}})'''
            def alinhados(pg, nome):
                for g in pg.evaluate(GRADE):
                    linhas = {}
                    for esq, dir_, topo, alt, corta in g['b']: linhas.setdefault(topo, []).append((esq, dir_)); confere(alt >= 44 and not corta, f'{nome}: botão com área de toque e sem corte {g}')
                    for l in linhas.values(): confere(min(l)[0] <= 1 and max(x[1] for x in l) >= g['larg'] - 1 and max(b - a for a, b in l) - min(b - a for a, b in l) <= 1, f'{nome}: botões iguais, de borda a borda {g}')
            for larg, alt, modo in ((320, 568, 'app'), (390, 844, 'app'), (768, 1024, 'app'), (1366, 768, 'portal')):
                b = Banco(140); b.cartoes = cartoes(); pg = abrir(larg, alt, b, modo); n0 = espera_vagas(b); nome = f'{larg}-cartoes'
                expect(pg.locator('.fz-topo h2')).to_have_text(f'{n0+4} pendências esperando você'); expect(pg.locator('[data-s=fazer] .tq-badge')).to_have_text(str(n0 + 4))
                confere(pg.locator('.dc-cartao').count() == 3 and pg.locator('.dc-mais').inner_text() == 'Ver mais (1)', nome + ': três por vez'); alinhados(pg, nome); foto(pg, nome)
                pg.click('.dc-mais'); expect(pg.locator('.dc-cartao')).to_have_count(4); alinhados(pg, nome); foto(pg, nome + '-todos', cheia=True); fim(pg)
            b = Banco(140); b.cartoes = cartoes(); pg = abrir(390, 844, b, 'app'); n0 = espera_vagas(b); cx = lambda t: pg.locator('.dc-cartao', has_text=t); titulo = lambda q: expect(pg.locator('.fz-topo h2')).to_have_text(f'{n0+q} pendências esperando você')
            site = cx('O site não aceitou o login'); link = site.locator('a'); confere([link.get_attribute(a) for a in ('href', 'target', 'rel')] == ['https://exemplo.invalid/vaga/71', '_blank', 'noopener noreferrer'], 'abre o site em outra aba'); confere('parou de tentar' in site.inner_text(), 'diz que o robô parou no site')
            cx('três vezes').evaluate("e=>e.dataset.marca='mesma'"); site.get_by_role('button', name='Tentar de novo').click(); expect(site).to_have_count(0); titulo(3); expect(pg.locator('.dc-recado')).to_have_text('O robô volta a este site na próxima rodada.'); foto(pg, '390-cartao-respondido')
            confere(b.chamadas[-1] == ('cartao', dict(p_id=cartoes()[0]['id'], p_acao='tentar_de_novo')) and cx('três vezes').get_attribute('data-marca') == 'mesma', 'grava a resposta e não redesenha os outros cartões')
            etapa = cx('arquivo além do currículo'); etapa.get_by_role('button', name='Desistir').click(); expect(etapa).to_contain_text('Quer mesmo desistir?'); foto(pg, '390-cartao-desistir'); etapa.get_by_role('button', name='Voltar').click(); expect(etapa.locator('.dc-certeza')).to_have_count(0); confere(len(b.cartoes) == 3, 'desistir pergunta antes')
            b.modo = 'erro'; etapa.get_by_role('button', name='Desistir').click(); etapa.locator('.dc-certeza .ink').click(); expect(etapa.locator('.dc-falha')).to_contain_text('Resposta não gravada'); titulo(3); foto(pg, '390-cartao-falha'); confere(pg.evaluate('window.TalentQuestions.sujo()'), 'resposta não gravada segura a saída')
            b.modo = 'ok'; etapa.locator('.dc-falha button').click(); expect(etapa).to_have_count(0); titulo(2); confere(b.chamadas[-1][1]['p_acao'] == 'desistir', 'nova tentativa grava a mesma resposta'); cx('não confirmou o envio').get_by_role('button', name='Entrou', exact=True).click(); titulo(1)
            b.cartoes = []; pg.click('.fz-topo .btn'); expect(pg.locator('.dc-cartao')).to_have_count(0); expect(pg.locator('.fz-topo h2')).to_have_text(f'{n0} vagas esperando você'); fim(pg)  # resolvido em outro aparelho
            b = Banco(0); b.cartoes = cartoes()[:1]; b.cartoes[0]['link'] = 'javascript:alert(1)'; pg = abrir(360, 740, b, 'app'); expect(pg.locator('.fz-topo h2')).to_have_text('1 pendência esperando você'); expect(pg.locator('.fz-resumo')).to_have_text('O robô travou aqui e precisa de você.'); confere(pg.locator('.dc-cartao a').count() == 0, 'só abre link https'); foto(pg, '360-cartao-sozinho')
            pg.locator('.dc-cartao').get_by_role('button', name='Tentar de novo').click(); expect(pg.locator('.fz-topo h2')).to_have_text('Nada esperando você'); expect(pg.locator('.dc-recado')).to_be_visible(); confere(pg.locator('[data-s=fazer] .tq-badge').is_hidden(), 'selo some com o último cartão'); fim(pg)
            # ---------- 1366 ----------
            b = Banco(140); pg = abrir(1366, 768, b, 'portal'); confere(pg.locator('.fz-vaga').count() == 5, 'mesa: 5 vagas'); foto(pg, '1366-lista-140'); achar(pg, 'Faltam 4 respostas').locator('.fz-vaga-b').click(); foto(pg, '1366-vaga'); pg.click('.fz-voltar'); pg.click('.fz-entrada:has-text("Ferramentas")'); foto(pg, '1366-ferramentas'); fim(pg)
            pg = abrir(1366, 768, Banco(0), 'portal'); foto(pg, '1366-vazio'); fim(pg)
        finally: nav.close(); srv.shutdown()
    print(f'ok: tela da aba Fazer, {ok} conferências (0, 1 e 140 perguntas; cartões do robô; 320 a 1366 px; sem rede; erro ao gravar)')
main()
