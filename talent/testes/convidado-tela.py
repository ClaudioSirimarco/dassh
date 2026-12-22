"""Teste de tela de quem envia a própria inscrição, com API simulada (dados fictícios, nada sai da máquina).
Uso: python talent/testes/convidado-tela.py [pasta-das-capturas] [cenario ...]   (precisa de playwright + chromium)"""
import functools, http.server, json, pathlib, re, sys, threading, traceback
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
http.server.ThreadingHTTPServer.request_queue_size = 128  # com a fila padrão (5), a máquina cheia recusava arquivos do app

RAIZ = pathlib.Path(__file__).resolve().parents[2]
CAPS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
SO = sys.argv[2:]
UID = '00000000-0000-4000-8000-000000000001'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
REVISAO = dict(user_id=UID, revisao='11111111-1111-4111-8111-111111111111', criado_em='2026-12-01T10:00:00Z', nome='Joana Modelo', areas=['Marketing'], niveis=['Pleno'], regimes=['CLT'], modalidades=['Remoto'],
               escopo='brasil', salario_modo='inteligente', resposta_empresa='perguntar', resposta_indicacao='perguntar', candidaturas_automaticas=True, portais=None, termos_personalizados=[])
CARGOS = ['Analista de Marketing Digital', 'Coordenação de Conteúdo e Redes Sociais para Operação Nacional', 'Especialista em CRM', 'Analista de Mídia Paga']


def vaga(i, **k):
    return dict(dict(source_key=f'gupy:exemplo:{i}', empresa=f'Empresa Exemplo {i}', vaga=CARGOS[i % 4], portal='gupy', local='Remoto' if i % 2 else 'Recife, PE', modalidade='Remoto' if i % 2 else 'Híbrido',
                     link=f'https://exemplo.invalid/vaga/{i}', aderencia=92 - i % 40, motivos=['Marketing', 'Nível Pleno', 'Remoto', 'CLT ok'], criterio='Área compatível com o perfil'), **k)


class Banco:
    """Imita as regras do banco: resposta exige inscrição antes; quem decide no Match entra em Quero."""
    def __init__(s, novo=True, perfil=True, prontas=12, minhas=0, partes=1, dono=False):
        s.dono = dono; s.novo, s.perfil, s.partes, s.recusar, s.fora = novo, perfil, partes, False, False
        s.deck = [vaga(i) for i in range(prontas)]; s.minhas = {}; s.chamadas = []; s.atraso = 0
        for i in range(100, 100 + minhas): s.guardar(vaga(i))

    def guardar(s, v):
        s.minhas[v['source_key']] = dict(chave=v['source_key'], etapa='quero', resposta=None, inscrita_em=None, mudou_em='2026-12-22T10:00:00Z', no_ar=not v['source_key'].endswith('103'),
                                         **{k: v[k] for k in ('empresa', 'vaga', 'portal', 'local', 'link', 'aderencia', 'motivos')})

    def j(s, route, dado, status=200): route.fulfill(status=status, headers=CORS, content_type='application/json', body=json.dumps(dado))

    def tratar(s, route):
        q = route.request; u = urlparse(q.url); p = u.path; m = q.method
        if m == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        c = json.loads(q.post_data) if q.post_data else None; s.chamadas.append((p.split('/')[-1], c))
        if p.endswith('/token'): return s.j(route, dict(access_token='t', refresh_token='r', expires_in=3600, user=dict(id=UID, email='pessoa@exemplo.com', user_metadata={})))
        if p.endswith('/talent_acesso'): return s.j(route, [dict(user_id=UID)] if s.dono else [])
        if p.endswith('/talent_piloto_acesso'): return s.j(route, [dict(ativo=True)])
        if p.endswith('/talent_vagas_resumo'): return s.j(route, [dict(total=0)])
        if s.fora: return route.abort()
        if p.endswith('/talent_perfil_revisoes'): return s.j(route, [REVISAO] if s.perfil else [])
        if p.endswith('/rpc/talent_radar_por_perfil'): return s.j(route, [vaga(i) for i in range(200, 240)] + s.deck)
        if '/rpc/' in p and not s.novo: return s.j(route, dict(message='Could not find the function'), 404)
        if p.endswith('/rpc/talent_minha_triagem'):
            s.partes -= 1; return s.j(route, dict(estado='continua' if s.partes > 0 else 'pronta', pendentes=max(0, s.partes) * 40, match=len(s.deck)))
        if p.endswith('/rpc/talent_match_deck'): return s.j(route, s.deck[:40] if c['p_modo'] == 'escolha' else [])
        if p.endswith('/rpc/talent_match_decidir'):
            v = next((x for x in s.deck if x['source_key'] == c['p_source_key']), None)
            if v:
                s.deck.remove(v)
                if c['p_decisao'] == 'direita': s.guardar(v)
            return s.j(route, dict(ok=True, fila='quero_inscrever'))
        if p.endswith('/rpc/talent_minhas_vagas'): return s.j(route, list(s.minhas.values()))
        if p.endswith('/rpc/talent_minha_vaga_marcar'):
            if s.recusar: return s.j(route, dict(message='falha simulada'), 500)
            k, a = c['p_source_key'], c['p_acao']
            if k not in s.minhas: s.guardar(next(x for x in [vaga(i) for i in range(200, 240)] + s.deck if x['source_key'] == k))
            v = s.minhas[k]; feita = v['etapa'] in ('inscrita', 'respondida')
            if a == 'quero': v.update(etapa='quero', resposta=None, inscrita_em=None)
            elif a == 'inscrevi': v.update(etapa='inscrita', resposta=None, inscrita_em=c['p_quando'] or '2026-12-22')
            elif a == 'desisti' and not feita: v.update(etapa='desisti')
            elif not feita: return s.j(route, dict(message='marque primeiro que você já se inscreveu'), 400)
            elif a == 'sem_resposta': v.update(etapa='inscrita', resposta=None)
            else: v.update(etapa='respondida', resposta='desistencia' if a == 'desisti' else a)
            return s.j(route, dict(chave=k, etapa=v['etapa'], resposta=v['resposta']))
        return s.j(route, [] if m == 'GET' else None)


class Tela:
    def __init__(s, nav, porta, banco, w, h, nome, movimento='reduce'):
        s.b, s.w, s.h, s.nome, s.i, s.porta, s.erros = banco, w, h, nome, 0, porta, []
        s.cx = nav.new_context(viewport=dict(width=w, height=h), service_workers='block', reduced_motion=movimento, has_touch=w < 700, locale='pt-BR')
        s.cx.route(lambda u: '127.0.0.1' not in u, banco.tratar)
        s.p = s.cx.new_page(); s.p.set_default_timeout(8000); s.p.on('pageerror', lambda e: s.erros.append(str(e)))
        s.p.add_init_script("sessionStorage.setItem('dassh-talent:pkce', JSON.stringify({v:'v',prov:'google',manter:false}))")

    def abrir(s):
        s.p.goto(f'http://127.0.0.1:{s.porta}/talent/app/?view={"app" if s.w < 700 else "portal"}&code=x'); s.p.wait_for_selector('.pilot-nav' if not s.b.dono else '.abas'); s.p.wait_for_timeout(500)

    def ir(s, aba): s.p.locator('.pilot-tab', has_text=aba).click(); s.p.wait_for_timeout(250)
    def botao(s, t, onde='main', n=0): return s.p.locator(onde).get_by_role('button', name=t, exact=True).nth(n)
    def quero(s): s.p.locator('.tm-action', has_text=re.compile(r'(?<!Não )Quero')).first.click()
    def texto(s): return s.p.locator('main').inner_text()
    def casa(s, t): return s.p.locator('.pv-etapa', has_text=t).locator('b').inner_text()

    def cap(s, nome, telas=3.2):
        s.i += 1; s.p.wait_for_timeout(120)
        larg, alt = s.p.evaluate('[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
        if CAPS: s.p.screenshot(path=str(CAPS / f'{s.nome}-{s.i:02d}-{nome}.png'))
        assert larg <= s.w, f'{nome}: vazou na largura ({larg} > {s.w})'
        assert alt <= s.h * telas, f'{nome}: rolagem longa demais ({alt}px, {alt / s.h:.1f} telas)'
        robo = re.findall(r'[^.\n]*rob[ôo][^.\n]*', s.texto(), re.I); assert not robo, (nome, 'promete robô', robo)
        curtos = s.p.evaluate("[...document.querySelectorAll('.pilot-tab span,.pv-acoes .btn,.pv-etapa span')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)"); assert not curtos, (nome, 'texto cortado', curtos)

    def foto(s, nome):
        s.i += 1
        if CAPS: s.p.screenshot(path=str(CAPS / f'{s.nome}-{s.i:02d}-{nome}.png'))

    def fim(s): assert not s.erros, s.erros; s.cx.close()


def caminho(T, w, h, nome):
    b = Banco(prontas=12, minhas=0); t = T(b, w, h, nome); t.abrir()
    assert t.p.locator('.pilot-tab').count() == 5; t.cap('inicio'); assert t.p.locator('.pv-num').first.inner_text() == '12'
    t.botao('Escolher vagas no Match').click(); t.p.wait_for_selector('.te-card:not(.tm-next) .te-score'); t.p.wait_for_timeout(200); t.cap('match', 1.02)
    for _ in range(3): t.quero(); t.p.wait_for_timeout(350)
    assert 'Minhas vagas' in t.p.locator('.tm-message').inner_text(); t.cap('match-quero', 1.02)
    t.p.locator('.tm-message .te-link').click(); t.p.wait_for_selector('.pv-carta'); assert t.p.locator('.pv-carta').count() == 3 and t.casa('Quero') == '3'; t.cap('minhas')
    a = t.p.locator('.pv-carta a').first; assert a.get_attribute('href').startswith('https://exemplo.invalid/vaga/') and a.get_attribute('rel') == 'noopener noreferrer'
    with t.cx.expect_page() as nova: a.click()
    nova.value.close(); t.p.wait_for_selector('.pv-dica'); t.cap('voltou-do-anuncio')
    t.botao('Já me inscrevi').click(); t.p.wait_for_timeout(150); assert (t.casa('Quero'), t.casa('Já me')) == ('2', '1'); t.cap('inscrita-aviso')
    t.botao('Desfazer').click(); t.p.wait_for_timeout(150); assert t.casa('Quero') == '3'
    t.botao('Já me inscrevi').click(); t.p.wait_for_timeout(150); t.p.locator('.pv-etapa', has_text='Já me').click(); t.cap('ja-me-inscrevi')
    t.botao('Entrevista').click(); t.p.wait_for_timeout(150); t.p.locator('.pv-etapa', has_text='Com resposta').click(); assert t.p.locator('.chip[aria-pressed=true]').inner_text() == 'Entrevista'; t.cap('com-resposta')
    t.botao('Não me inscrevi').click(); t.p.wait_for_timeout(150); t.botao('Desfazer').click(); t.p.wait_for_timeout(250); assert t.casa('Com resposta') == '1'
    assert sorted((v['etapa'], v['resposta']) for v in b.minhas.values()) == [('quero', None), ('quero', None), ('respondida', 'entrevista')], b.minhas
    t.p.locator('.pv-etapa', has_text='Desisti').click(); t.cap('vazia')
    t.ir('Início'); assert [x.inner_text() for x in t.p.locator('.pv-num').all()] == ['9', '2', '0', '1']; t.cap('inicio-depois')
    t.ir('Radar'); t.p.wait_for_selector('.pv-radar'); assert t.p.locator('.pv-radar').count() == 12; t.cap('radar', 3.6)
    t.p.locator('.pv-radar').first.get_by_role('button', name='Quero').click(); t.p.wait_for_timeout(200); assert 'Quero me inscrever' in t.p.locator('.pv-radar').first.inner_text()
    t.p.get_by_role('button', name='Próxima').click(); t.cap('radar-2', 3.6); t.p.locator('.pv-busca').fill('CRM'); t.p.wait_for_timeout(350); assert all('CRM' in x for x in t.p.locator('.pv-radar').all_inner_texts())
    t.ir('Perfil'); t.p.wait_for_timeout(400); t.foto('perfil'); t.ir('Início'); t.p.locator('.pv-numeros .kpi').nth(1).click(); t.p.wait_for_selector('.pv-carta'); assert t.casa('Quero') == '3'; t.fim()


def celular(T): caminho(T, 390, 844, 'cel')
def computador(T): caminho(T, 1366, 768, 'pc')


def falhas(T):
    b = Banco(minhas=20); t = T(b, 390, 844, 'falha'); t.abrir(); t.ir('Minhas'); t.p.wait_for_selector('.pv-carta'); assert t.p.locator('.pv-carta').count() == 8; t.cap('cheia', 3.4)
    b.recusar = True; t.botao('Já me inscrevi').click(); t.p.wait_for_selector('.pv-msg >> text=Não deu para gravar'); assert (t.casa('Quero'), t.casa('Já me')) == ('20', '0'); t.cap('recusou', 3.4)
    b.recusar = False; t.botao('Tentar de novo').click(); t.p.wait_for_timeout(200); assert (t.casa('Quero'), t.casa('Já me')) == ('19', '1')
    t.p.get_by_role('button', name='Próxima').click(); t.p.wait_for_timeout(100); assert t.p.evaluate('scrollY') == 0
    b.fora = True; t.ir('Radar'); t.p.wait_for_selector('text=Não foi possível carregar'); t.cap('sem-rede'); b.fora = False; t.botao('Tentar de novo').click(); t.p.wait_for_selector('.pv-radar'); t.fim()


def sem_banco(T):
    b = Banco(novo=False); t = T(b, 390, 844, 'antigo'); t.abrir(); t.cap('inicio'); t.ir('Match'); t.p.wait_for_selector('text=O Match liga em breve'); t.cap('match', 1.02)
    t.ir('Minhas'); t.p.wait_for_selector('text=Minhas vagas liga em breve'); t.cap('minhas'); t.botao('Abrir o Radar').click(); t.p.wait_for_selector('.pv-radar'); assert not t.p.locator('.pv-radar .lime').count(); t.cap('radar', 3.6); t.fim()


def sem_perfil(T):
    b = Banco(perfil=False, prontas=0); t = T(b, 360, 640, 'novo'); t.abrir(); assert t.botao('Configurar meu perfil').count(); t.cap('inicio')
    for aba in ('Match', 'Radar'): t.ir(aba); t.p.wait_for_selector('text=Salve seu perfil primeiro'); t.cap(aba.lower())
    t.fim()


def fila_vazia(T):
    b = Banco(prontas=1, partes=3); t = T(b, 390, 844, 'fim', 'no-preference'); t.abrir(); t.ir('Match'); t.p.wait_for_selector('.te-card:not(.tm-next)'); t.p.wait_for_timeout(300); t.quero(); t.p.wait_for_selector('.tm-empty'); t.p.wait_for_timeout(400); t.cap('acabou', 1.02)
    t.p.locator('.tm-empty').get_by_role('button', name='Minhas vagas').click(); t.p.wait_for_selector('.pv-carta'); t.fim()


def dono(T):
    b = Banco(dono=True); t = T(b, 390, 844, 'dono'); t.abrir(); assert not t.p.locator('.pilot-nav').count(); t.p.locator('.abas a', has_text='Match').click(); t.p.wait_for_selector('.te-card:not(.tm-next)'); t.p.wait_for_timeout(300)
    t.quero(); t.p.wait_for_timeout(300); assert t.p.locator('.tm-message').inner_text() == 'Liberada: o robô vai se inscrever nesta vaga.', t.p.locator('.tm-message').inner_text(); t.foto('match')
    assert not [c for c, _ in b.chamadas if 'minha' in c], 'o dono não usa as funções da conta pessoal'; t.fim()


CENARIOS = [dono, celular, computador, falhas, sem_banco, sem_perfil, fila_vazia]


class Mudo(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    if CAPS: CAPS.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=str(RAIZ))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    ruins = feitos = 0
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        for c in CENARIOS:
            if SO and c.__name__ not in SO: continue
            feitos += 1; abertas = []
            def T(*a): x = Tela(nav, srv.server_port, *a); abertas.append(x); return x
            try: c(T); print('ok', c.__name__, flush=True)
            except Exception:
                ruins += 1; print('FALHOU', c.__name__, abertas[-1].erros if abertas else '', '\n', ''.join(traceback.format_exc().splitlines(True)[-12:]), flush=True)
                if CAPS and abertas: abertas[-1].p.screenshot(path=str(CAPS / f'FALHA-{c.__name__}.png'))
                for x in abertas: x.cx.close()
        nav.close()
    srv.shutdown(); print(f'{feitos - ruins}/{feitos} cenários passaram'); sys.exit(1 if ruins else 0)


main()
