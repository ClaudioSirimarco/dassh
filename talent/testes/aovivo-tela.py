"""Robô ao vivo na tela: cartão do Início, janela flutuante, aba na borda e visão completa. API simulada, imagem cifrada de um site inventado; nada sai da máquina.
Uso: python talent/testes/aovivo-tela.py [pasta-das-capturas] [cenario ...]   (precisa de playwright + chromium + cryptography)"""
import base64, importlib.util, json, os, pathlib, sys, traceback, uuid
from datetime import datetime, timedelta, timezone
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from playwright.sync_api import sync_playwright

AQUI = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('titular_tela', AQUI / 'titular-tela.py'); base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
from titular_dados import Banco, EMP, CARGO
CAPS, SO = base.CAPS, base.SO
SITE = """<body style="margin:0;font:18px/1.5 sans-serif;background:#f4f5fb;color:#223"><header style="background:#223a7a;color:#fff;padding:26px 60px;font-size:26px;font-weight:700">%s</header>
<main style="width:760px;margin:40px auto;background:#fff;border-radius:14px;padding:40px 50px"><h1 style="margin:0 0 6px;font-size:30px">%s</h1><p style="color:#667;margin:0 0 28px">Etapa 3 de 5: perguntas da empresa</p>
<p><b>Há quanto tempo você trabalha com infraestrutura?</b></p><div style="border:2px solid #cfd4e6;border-radius:8px;padding:14px">Mais de 10 anos</div><p><b>Você tem disponibilidade para trabalho remoto?</b></p>
<div style="border:2px solid #223a7a;border-radius:8px;padding:14px">Sim</div><p><b>Qual o seu nível de inglês?</b></p><div style="border:2px solid #cfd4e6;border-radius:8px;padding:14px">Avançado</div>
<div style="margin-top:34px;background:#223a7a;color:#fff;border-radius:8px;padding:14px;text-align:center;font-weight:700">Continuar</div></main></body>"""


class BancoVivo(Banco):
    """talent_ao_vivo com a mesma cifra do robô de verdade."""
    def __init__(s, sessoes=(), site=None, **k):
        super().__init__(**k); s.sessoes, s.site, s.ordem, s.ultima, s.proxima = list(sessoes), site or {}, 0, None, '2099-01-01T12:25:00Z'; s.vivo, s.sem_imagem, s.todas, s.agenda, s.terminaram = True, False, False, {}, []  # todas: banco com lugar, terminaram e talent_ao_vivo_quadros

    def tratar(s, route):
        if route.request.url.endswith('/talent_ao_vivo_quadros') and route.request.method != 'OPTIONS' and not s.fora:
            c = json.loads(route.request.post_data); s.chamadas.append(('talent_ao_vivo_quadros', c))
            if not s.todas: return s.j(route, dict(code='PGRST202', message='Could not find the function'), 404)
            s.ordem += 1; chave = next(x['p_chave'] for n, x in reversed(s.chamadas) if n == 'talent_ao_vivo' and x.get('p_olho') == c['p_olho'] and x['p_chave'])
            return s.j(route, [dict(cifrar(c['p_olho'], chave, x['id'], s.ordem, s.site[x['id']]), lugar=int(x['id'][-1]) + 1) for x in s.sessoes if not x['coberta']])
        if not route.request.url.endswith('/talent_ao_vivo') or route.request.method == 'OPTIONS' or s.fora: return super().tratar(route)
        c = json.loads(route.request.post_data or '{}'); s.chamadas.append(('talent_ao_vivo', c))
        if c.get('p_chave') == '': return s.j(route, {})
        alvo = next((x for x in s.sessoes if x['id'] == c.get('p_transmissao')), s.sessoes[-1] if s.sessoes else None)
        lista = ([alvo] if alvo else []) + [x for x in s.sessoes if x is not alvo]; im = None  # o banco manda o observado na frente
        if c.get('p_olho') and alvo and not alvo['coberta'] and alvo['id'] in s.site and not s.sem_imagem:
            s.ordem += 1; im = cifrar(c['p_olho'], c['p_chave'], alvo['id'], s.ordem, s.site[alvo['id']])
        r = dict(robo=True, pausado=s.pausado, proxima=None if s.pausado else s.proxima, cheio=False, sessoes=lista, ultima=s.ultima, imagem=im)
        r.update(s.agenda)  # prontas e atrasada: só no banco novo
        if s.todas: r.update(sessoes=[dict(dict(lugar=int(x['id'][-1]) + 1), **x) for x in lista], terminaram=s.terminaram)
        s.j(route, r)


def cifrar(olho, chave, sessao, ordem, jpg):
    b64 = lambda b: base64.b64encode(b).decode(); par, k = ec.generate_private_key(ec.SECP256R1()), sessao.replace('-', '').encode()  # chave por sessão: fixa só porque é teste
    comum = par.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), base64.b64decode(chave)))
    emb = HKDF(hashes.SHA256(), 32, olho.encode(), ('dassh-ao-vivo-v1|' + sessao).encode()).derive(comum); cab = json.dumps(dict(w=1366, h=900, site='vagas.exemplo')).encode()
    return dict(sessao=sessao, ordem=ordem, dado=b64(AESGCM(k).encrypt(ordem.to_bytes(12, 'big'), len(cab).to_bytes(2, 'big') + cab + jpg, f'{sessao}|quadro|{ordem}'.encode())),
                chave_robo=b64(par.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)), embrulho=b64(AESGCM(emb).encrypt(bytes(12), k, b'chave')))


ETAPA = ['perguntas', 'curriculo', 'confirmacao', 'login', 'abrir_vaga', 'revisao', 'dados_pessoais', 'perguntas']
def sessao(i, **k): return dict(dict(id=f'00000000-0000-4000-8000-00000000000{i}', empresa=EMP[i % 8], vaga=CARGO[i % 5], portal='gupy', ensaio=False, etapa=ETAPA[i], coberta=ETAPA[i] == 'login', etapa_ha=3, comecou_ha=90 - i, sinal_ha=1), **k)
def foto(t, nome):
    t.i += 1; t.p.wait_for_timeout(420)
    if CAPS: t.p.screenshot(path=str(CAPS / f'{t.nome}-{t.i:02d}-{nome}.png'))
def olhando(b, d=0): return [c for n, c in b.chamadas[d:] if n == 'talent_ao_vivo' and c.get('p_olho') and c.get('p_chave')]
def cabe(t, sel):
    """Inteira na área livre: abaixo do topo, acima da barra e sem texto cortado."""
    m = t.p.evaluate("""s=>{const r=document.querySelector(s).getBoundingClientRect(),topo=document.querySelector('.topo,.mesa-topo').getBoundingClientRect().bottom,nav=[...document.querySelectorAll('.abas')].map(e=>e.getBoundingClientRect()).find(r=>r.width>r.height&&r.top>innerHeight/2);
      return {e:r.left,d:innerWidth-r.right,t:r.top-topo,b:(nav?nav.top:innerHeight)-r.bottom,larg:document.documentElement.scrollWidth-innerWidth,cortado:[...document.querySelectorAll(s+' .fl-topo p,'+s+' .btn')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)}}""", sel)
    assert min(m['e'], m['d'], m['t'], m['b']) >= -.5 and m['larg'] <= 0 and not m['cortado'], (t.nome, sel, m); return m
def arrastar(t, sel, dx, dy=0, passos=8):
    c = t.p.locator(sel).bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + min(24, c['height'] / 2); t.p.mouse.move(x, y); t.p.mouse.down()
    for i in range(1, passos + 1): t.p.mouse.move(x + dx * i / passos, y + dy * i / passos)
    t.p.mouse.up(); t.p.wait_for_timeout(450)


def proposta(T):
    """As seis telas para mostrar ao dono."""
    ids = {sessao(i)['id']: T.site(EMP[i], CARGO[i % 5]) for i in range(8)}; prox = (datetime.now(timezone(timedelta(hours=-3))) + timedelta(days=1)).replace(hour=9, minute=25).isoformat()
    b = BancoVivo(site=ids, fila=8); b.proxima = prox; t = T(b, nome='1-inicio-em-espera'); t.abrir(); foto(t, 'celular'); t.fim()
    b = BancoVivo([sessao(0)], ids); t = T(b, nome='2-inicio-trabalhando'); t.abrir(); foto(t, 'celular'); t.fim()
    b = BancoVivo([sessao(0)], ids); t = T(b, nome='3-janela-aberta'); t.abrir(); t.p.click('.av-robo .btn'); t.p.wait_for_selector('.fl-win img[data-a=img]:visible'); foto(t, 'celular'); cabe(t, '.fl-win')
    t.p.click('.fl-rec'); t.nome = '4-janela-recolhida'; foto(t, 'celular'); cabe(t, '.fl-aba'); t.fim()
    for w, h, nome in ((390, 844, '5-quatro-robos-celular'), (1366, 768, '6-quatro-robos-computador')):
        b = BancoVivo([sessao(i) for i in range(4)], ids); t = T(b, w, h, nome); t.abrir('app' if w < 1000 else 'portal', '.abas' if w < 1000 else '.mesa-topo'); t.p.locator('.av-robo .btn' if w < 1000 else '[data-ao-vivo]').click()
        t.p.wait_for_selector('.fl-win img[data-a=img]:visible'); foto(t, 'janela'); t.p.click('.fl-win [data-a=expandir]'); t.p.wait_for_selector('dialog.av img[data-a=img]:visible'); foto(t, 'completa'); t.fim()


TAMANHOS = [(320, 568, 'app'), (390, 844, 'app'), (844, 390, 'app'), (768, 1024, 'app'), (1366, 768, 'portal')]
def sites(T): return {sessao(i)['id']: T.site(EMP[i], CARGO[i % 5]) for i in range(8)}
def abrir(t, modo):
    t.abrir(modo, '.abas' if modo == 'app' else '.mesa-topo'); t.p.locator('.av-robo .btn' if modo == 'app' else '[data-ao-vivo]').click(); t.p.wait_for_selector('.fl-win img[data-a=img]:visible'); t.p.wait_for_timeout(450)
def reabrir(t): t.p.evaluate("sessionStorage.setItem('dassh-talent:pkce', JSON.stringify({v:'v',prov:'google',manter:false}))"); t.abrir()
def batida(t, sel):
    an = t.p.evaluate("s=>document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.effect.target.closest(s)&&a.effect.target.checkVisibility({visibilityProperty:true})).map(a=>[a.effect.getTiming().duration,a.startTime])", sel)
    assert an and all(d % 1600 == 0 for d, _ in an) and len({s for _, s in an}) == 1, (sel, an)


def janela(T):
    """Arrastar, recolher na borda, voltar com um toque, trocar de tela, guardar o lugar e usar só o teclado, em cinco tamanhos."""
    ids = sites(T)
    for w, h, modo in TAMANHOS:
        b = BancoVivo([sessao(0), sessao(1), sessao(2)], ids); t = T(b, w, h, f'jan{w}', movimento='no-preference'); abrir(t, modo); p = t.p; vis = lambda s: p.locator(s).is_visible()
        assert p.locator('.fl-topo p').inner_text() == '3 robôs trabalhando'; cabe(t, '.fl-win'); foto(t, 'aberta'); batida(t, '.fl-win')
        assert all(x['height'] >= 44 and x['width'] >= 44 for x in (p.locator(s).bounding_box() for s in ('.fl-mover', '.fl-win [data-a=expandir]', '.fl-rec', '.fl-prox')))
        antes = p.locator('.fl-vaga b').inner_text(); p.locator('.fl-prox').click(); p.wait_for_timeout(250); assert p.locator('.fl-vaga b').inner_text() != antes and p.locator('.fl-prox').inner_text() != '1 de 3'
        # solta no meio: fica onde a pessoa deixou e não abre a visão completa
        cx = p.locator('.fl-win').bounding_box(); livre = cx['x'] - 10; arrastar(t, '.fl-win', -livre * .5, -60); m = cabe(t, '.fl-win'); assert vis('.fl-win') and abs(p.locator('.fl-win').bounding_box()['x'] - (cx['x'] - livre * .5)) <= 3 and not p.locator('dialog.av').count(), m
        if modo == 'app':
            for aba in ('match', 'fazer', 'cands', 'perfil', 'inicio'): t.ir(aba); assert vis('.fl-win'); cabe(t, '.fl-win'); aba == 'fazer' and w == 390 and foto(t, 'em-fazer')
        # passou da borda: vira a abinha, avisa que parou de olhar e não pede mais imagem
        n = len(b.chamadas); arrastar(t, '.fl-win', w * .75 if w < 1000 else 900); assert vis('.fl-aba') and not vis('.fl-win'), t.nome; m = cabe(t, '.fl-aba'); assert abs(m['d']) <= .5; foto(t, 'recolhida'); batida(t, '.fl-aba')
        assert p.locator('.fl-aba em').inner_text() == '3' and any(c.get('p_chave') == '' for x, c in b.chamadas[n:] if x == 'talent_ao_vivo'); q = len(olhando(b)); p.wait_for_timeout(1500); assert len(olhando(b)) == q, 'recolhida, o robô não precisa fotografar'
        y = p.locator('.fl-aba').bounding_box()['y']; arrastar(t, '.fl-aba', 0, -40); assert vis('.fl-aba') and p.locator('.fl-aba').bounding_box()['y'] < y - 20 or h < 500; cabe(t, '.fl-aba')
        p.locator('.fl-aba').click(); p.wait_for_selector('.fl-win img[data-a=img]:visible'); p.wait_for_timeout(450); assert not vis('.fl-aba'); cabe(t, '.fl-win')
        arrastar(t, '.fl-win', -w * .75 if w < 1000 else -1300); assert vis('.fl-aba'); m = cabe(t, '.fl-aba'); assert abs(m['e']) <= .5 or modo == 'portal'; foto(t, 'recolhida-esquerda')
        # guarda o lugar no aparelho; quem volta com o robô trabalhando encontra a abinha do mesmo lado
        if modo == 'app':
            reabrir(t); p.wait_for_selector('.fl-aba:visible', timeout=9000); p.wait_for_timeout(500); assert abs(cabe(t, '.fl-aba')['e']) <= .5; p.locator('.fl-aba').click()
        else: p.locator('.fl-aba').click()
        # teclado
        p.wait_for_timeout(500); foco = "document.activeElement.className||document.activeElement.dataset.a"; assert p.evaluate(foco) == 'fl-b'; p.keyboard.press('Shift+Tab'); assert p.evaluate(foco) == 'fl-mover'
        x = p.locator('.fl-win').bounding_box()['x']; p.keyboard.press('ArrowRight'); p.wait_for_timeout(400); assert p.locator('.fl-win').bounding_box()['x'] > x or w == 320; p.keyboard.press('Escape'); p.wait_for_timeout(450); assert vis('.fl-aba') and p.evaluate(foco).startswith('fl-aba')
        p.keyboard.press('Enter'); p.wait_for_timeout(450); assert vis('.fl-win'); cabe(t, '.fl-win'); t.fim()


def varios(T):
    """De 1 a 8 robôs: o destaque troca com o cartão tocado, ninguém mais muda de lugar, e o cartão funciona com e sem imagem."""
    ids = sites(T)
    for w, h, modo in TAMANHOS:
        b = BancoVivo([sessao(i) for i in range(4)], ids); t = T(b, w, h, f'var{w}'); abrir(t, modo); p = t.p; p.locator('.fl-win [data-a=expandir]').click(); p.wait_for_selector('dialog.av img[data-a=img]:visible')
        nomes = lambda: [p.locator('dialog.av .av-vaga b').inner_text()] + [x.inner_text() for x in p.locator('.av-robozinho b').all()]
        assert nomes() == [EMP[0], EMP[1], EMP[2], EMP[3]], nomes(); foto(t, 'quatro'); assert p.locator('.av-robozinho img:visible').count() == 0, 'sem imagem, o cartão não finge ter'
        p.locator('.av-robozinho').nth(1).click(); assert nomes() == [EMP[2], EMP[1], EMP[0], EMP[3]], nomes(); p.wait_for_timeout(1300); assert nomes() == [EMP[2], EMP[1], EMP[0], EMP[3]] and olhando(b)[-1]['p_transmissao'] == sessao(2)['id'], nomes()
        p.locator('.av-robozinho', has_text=EMP[3]).click(); p.wait_for_timeout(1300); assert 'Tela coberta' in p.locator('dialog.av').inner_text() and not p.locator('dialog.av img[data-a=img]').is_visible()
        q = lambda: sum(n == 'talent_ao_vivo_quadros' for n, _ in b.chamadas); assert q() == 1, 'banco sem a função: pergunta uma vez só'; p.locator('.av-robozinho', has_text=EMP[0]).click()
        for q in (2, 5, 8):
            b.sessoes = [sessao(i) for i in range(q)]; p.wait_for_timeout(1400); assert p.locator('.av-robozinho').count() == q - 1; foto(t, f'{q}-robos')
            m = p.evaluate("""(()=>{const d=document.querySelector('dialog.av'),r=d.getBoundingClientRect(),c=d.querySelector('.av-corpo'),o=d.querySelector('.av-outros').getBoundingClientRect(),k=[...d.querySelectorAll('.av-robozinho')].map(x=>x.getBoundingClientRect());
              return {dentro:r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,centro:Math.abs(r.left-(innerWidth-r.right)),vaza:c.scrollWidth-c.clientWidth,o:[o.left,o.right],k:k.map(x=>[x.left,x.right,x.top,x.height])}})()""")
            assert w < 1300 or p.evaluate("(()=>{const c=document.querySelector('.av-corpo');return c.scrollHeight<=c.clientHeight+1})()"), 'no computador cabe sem rolar'
            assert m['dentro'] and m['centro'] <= 1 and m['vaza'] <= 1, (t.nome, q, m)
            for topo in {round(k[2]) for k in m['k']}: l = [k for k in m['k'] if round(k[2]) == topo]; assert abs(min(k[0] for k in l) - m['o'][0]) <= 1 and abs(max(k[1] for k in l) - m['o'][1]) <= 1 and max(k[3] for k in l) - min(k[3] for k in l) <= 1, (t.nome, q, m)
        p.locator('dialog.av .ficha-fechar').click(); p.wait_for_timeout(300); assert p.locator('.fl-win').is_visible() and not p.locator('dialog.av').count(); t.fim()


def quadros(T):
    """Banco novo: imagem de todos a cada 4 s só com a visão aberta, cartão preso ao lugar e resultado de quem acabou de terminar."""
    ids = sites(T); novo = '00000000-0000-4000-8000-000000000009'; ids[novo] = T.site(EMP[5], CARGO[1])
    for w, h, modo in TAMANHOS:
        b = BancoVivo([sessao(i) for i in range(4)], ids); b.todas = True; t = T(b, w, h, f'qua{w}'); abrir(t, modo); p = t.p; q = lambda: [c for n, c in b.chamadas if n == 'talent_ao_vivo_quadros']; p.wait_for_timeout(1500); assert not q(), 'janela pequena não pede a imagem dos outros'
        p.locator('.fl-win [data-a=expandir]').click(); p.wait_for_selector('.av-robozinho img:visible'); p.wait_for_timeout(400); assert p.locator('.av-robozinho img:visible').count() == 2, 'só o que está na senha fica sem'; assert w < 1300 or p.evaluate("(()=>{const c=document.querySelector('.av-corpo');return c.scrollHeight<=c.clientHeight+1})()"), 'com imagens também cabe sem rolar'; foto(t, 'imagens')
        n = len(q()); p.wait_for_timeout(5000); assert 1 <= len(q()) - n <= 2 and q()[-1]['p_vistos'], (n, len(q()))
        p.locator('.av-robozinho').nth(0).click(); assert p.locator('dialog.av img[data-a=img]').is_visible() and p.locator('dialog.av .av-vaga b').inner_text() == EMP[1], 'troca sem esperar outra imagem'
        nomes = lambda: [x.inner_text() for x in p.locator('.av-robozinho b').all()]; assert nomes() == [EMP[0], EMP[2], EMP[3]]
        # o robô do lugar 3 termina e mostra o resultado; depois pega outra vaga e fica no mesmo cartão
        fora = b.sessoes.pop(2); b.terminaram = [dict(fora, lugar=3, resultado='enviada', ha=4)]; p.wait_for_timeout(1300); assert nomes() == [EMP[0], EMP[2], EMP[3]] and 'Inscrição confirmada' in p.locator('.av-robozinho').nth(1).inner_text() and '3 robôs' in p.locator('dialog.av .av-topo').inner_text(); foto(t, 'terminou')
        b.sessoes.append(sessao(5, id=novo, lugar=3)); b.terminaram = []; p.wait_for_timeout(1300); assert nomes() == [EMP[0], EMP[5], EMP[3]], nomes()
        # o destaque também: termina, mostra o resultado e segue o mesmo robô
        fora = b.sessoes.pop(1); b.terminaram = [dict(fora, lugar=2, resultado='pergunta_pendente', ha=4)]; p.wait_for_timeout(1300); assert p.locator('dialog.av .av-vaga b').inner_text() == EMP[1] and 'Faltou uma resposta' in p.locator('dialog.av .av-faixa').inner_text(); foto(t, 'destaque-terminou')
        p.locator('dialog.av .ficha-fechar').click(); p.wait_for_timeout(500); n = len(q()); p.wait_for_timeout(4500); assert len(q()) == n, 'fechada, não pede mais'; cabe(t, '.fl-win'); t.fim()


def estados(T):
    """O cartão do Início diz um estado por vez e só conta vaga que o robô pode tentar."""
    amanha = (datetime.now(timezone(timedelta(hours=-3))) + timedelta(days=1)).replace(hour=9, minute=25).isoformat(); outra = dict(id=None, em='2026-12-22T21:40:00Z', etapa=None, resultado='enviada', ensaio=False, portal='gupy', empresa=EMP[7], vaga=CARGO[0])
    for nome, k, muda, diz in [('espera', {}, None, ['Em espera · próxima rodada amanhã, por volta das 9h25', '2 vagas prontas para o robô']), ('voce', {}, 'sem', ['Precisa de você', 'Próxima rodada amanhã']), ('vazio', dict(perguntas=False), 'sem', ['Sem vagas para tentar']), ('pausado', dict(pausado=True), None, ['Pausado', '2 vagas prontas']), ('passou', {}, 'passou', ['Em espera']), ('atrasada', {}, 'agenda', ['Em espera · a rodada de', 'está atrasada', '3 vagas prontas']), ('zerada', dict(perguntas=False), 'agenda0', ['Sem vagas para tentar', 'Próxima rodada'])]:
        b = BancoVivo(fila=14, **k); b.proxima = amanha; b.ultima = outra; livres = [f for f in b.fila if f['estado'] == 'liberada']
        for i, f in enumerate(livres):
            if i >= 8: f['portal'] = 'linkedin'  # site em que o robô ainda não trabalha
            elif i >= 2 or muda == 'sem': f['espera'] = True  # entre tentativas
        if muda == 'passou': b.proxima = '2026-01-01T12:25:00Z'
        if muda in ('agenda', 'agenda0'): b.agenda = dict(prontas=3 if muda == 'agenda' else 0, atrasada='2026-12-22T21:25:00Z')
        for w in (320, 390):
            t = T(b, w, 844 if w == 390 else 568, f'est{w}-{nome}'); t.abrir(); p = t.p; x = p.locator('.av-robo').inner_text(); assert all(d in x.replace('\n', ' ') for d in diz) and not any(z in p.locator('#inicio').inner_text() for z in ('ligado', 'se inscreve', 'na fila', EMP[7] + ' ·')), (nome, x)
            assert nome != 'passou' or 'rodada' not in x; assert p.locator('.fl-casa').count() == 0, 'parado, a abinha não aparece sozinha'; foto(t, 'inicio')
            assert sum(n == 'talent_portais_catalogo' for n, _ in b.chamadas) == (0 if b.agenda else 1 if w == 320 else 2), 'com a conta do banco, nenhuma consulta a mais'; p.locator('.av-robo .btn').click(); p.wait_for_timeout(500); cabe(t, '.fl-win'); assert EMP[7] not in p.locator('.fl-win').inner_text(); w == 390 and foto(t, 'janela'); t.fim()


def fim(T):
    """A vaga termina, o resultado fica à vista; tirar a telinha é respeitado até a pessoa pedir de novo; sair da conta leva tudo."""
    ids = sites(T); b = BancoVivo([sessao(0)], ids); t = T(b, nome='fim'); abrir(t, 'app'); p = t.p; vis = lambda s: p.locator(s).is_visible()
    b.sessoes = []; b.ultima = dict(id=sessao(0)['id'], em=datetime.now(timezone.utc).isoformat(), etapa='confirmacao', resultado='enviada', ensaio=False, portal='gupy', empresa=EMP[0], vaga=CARGO[0]); p.wait_for_timeout(1500)
    assert 'Inscrição confirmada pelo site' in p.locator('.fl-win').inner_text() and vis('.fl-win img[data-a=img]') and p.locator('.fl-win .av-barra [data-f=feita]').count() == 5; cabe(t, '.fl-win'); foto(t, 'resultado')
    b.sessoes = [sessao(1)]; b.ultima = None; p.wait_for_timeout(2600); assert EMP[1] in p.locator('.fl-win').inner_text()
    p.locator('.fl-win [data-a=tela]').click(); p.wait_for_selector('dialog.av[open]'); p.get_by_role('button', name='Tirar a telinha').click(); p.wait_for_timeout(400); assert not p.locator('.fl-casa').count() and not p.locator('dialog.av').count()
    reabrir(t); p.wait_for_selector('.av-robo .btn:visible', timeout=9000); p.wait_for_timeout(900); assert not p.locator('.fl-casa').count(), 'tirou: não volta sozinha'; p.locator('.av-robo .btn').click(); p.wait_for_timeout(500); assert vis('.fl-win')
    p.click('#sair'); p.locator('dialog[open] [data-s]').click(); p.wait_for_timeout(700); assert not p.locator('.fl-casa').count(), 'saiu da conta'; t.fim()


def toques(T):
    """Todo toque mostra que aconteceu: fazendo, feito, ou erro com o motivo."""
    b = BancoVivo([sessao(0)], sites(T)); t = T(b, nome='toque'); t.abrir(); p = t.p; a = p.locator('#atualizar-vivo'); espia = "(()=>{window.vistos=[];new MutationObserver(()=>vistos.push(document.querySelector('%s').textContent)).observe(document.querySelector('%s'),{childList:true,subtree:true,characterData:true})})()"
    p.evaluate(espia % (('#atualizar-vivo',) * 2)); a.click(); p.wait_for_timeout(1200); assert p.evaluate('vistos')[:2] == ['Atualizando…', 'Atualizado'], p.evaluate('vistos'); p.wait_for_timeout(1500); assert a.inner_text() == 'Atualizar'
    p.locator('.av-robo .btn').click(); p.wait_for_selector('.fl-win img[data-a=img]:visible'); arrastar(t, '.fl-win', 0, -10); p.locator('.av-robo .btn').click(); assert p.locator('.fl-win.oi').count() == 1, 'já aberta: a janela se mostra'
    c = p.locator('.fl-rec').bounding_box(); p.mouse.move(c['x'] + 20, c['y'] + 20); p.mouse.down(); p.wait_for_timeout(200); assert p.evaluate("getComputedStyle(document.querySelector('.fl-rec')).scale") == '0.96'; p.mouse.up(); p.wait_for_timeout(400); assert p.locator('.fl-aba').is_visible(); p.locator('.fl-aba').click()
    b.fora = True; p.wait_for_selector('.fl-win .av-erro:visible', timeout=9000); foto(t, 'sem-rede'); p.evaluate(espia % (('.fl-win .av-erro .btn',) * 2)); p.locator('.fl-win .av-erro .btn').click(); p.wait_for_timeout(600); assert p.evaluate('vistos')[:2] == ['Tentando…', 'Tentar de novo'] and 'Ainda sem conexão' in p.locator('.fl-win').inner_text()
    p.locator('.fl-rec').click(); p.wait_for_timeout(300); p.evaluate("document.querySelector('#atualizar-vivo').click()"); p.wait_for_timeout(900); assert a.inner_text() == 'Tentar de novo' and 'Falha ao atualizar' in p.locator('.tt-pe').inner_text(); b.fora = False
    p.locator('.fl-aba').click(); p.wait_for_selector('.fl-win img[data-a=img]:visible', timeout=9000); p.locator('.fl-win [data-a=expandir]').click(); p.get_by_role('button', name='Tirar a telinha').click(); p.wait_for_timeout(300); assert 'Telinha guardada' in p.locator('#toast.on').inner_text(); foto(t, 'guardada'); t.fim()


CENARIOS = [proposta, janela, varios, quadros, estados, fim, toques]
if __name__ == '__main__':
    assert not [c for c in SO if c not in {f.__name__ for f in CENARIOS}], SO
    if CAPS: CAPS.mkdir(parents=True, exist_ok=True)
    srv, porta = base.servir(base.RAIZ); ruins = 0
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']); feitos = {}
        def site(emp, cargo):
            if emp not in feitos: p = nav.new_page(viewport=dict(width=1366, height=900)); p.set_content(SITE % (emp, cargo)); feitos[emp] = p.screenshot(type='jpeg', quality=60); p.close()
            return feitos[emp]
        for c in CENARIOS:
            if SO and c.__name__ not in SO: continue
            abertas = []
            def T(b, w=390, h=844, nome='t', **k): x = base.Tela(nav, porta, b, w, h, nome, **k); abertas.append(x); return x
            T.site = site
            try: c(T); print('ok ', c.__name__, flush=True)
            except Exception as e:
                ruins += 1; print('FALHOU', c.__name__, str(e)[:900], [x.erros for x in abertas], flush=True); print(traceback.format_exc().splitlines()[-6:], flush=True)
                for x in abertas:
                    try: CAPS and x.p.screenshot(path=str(CAPS / f'FALHA-{c.__name__}.png')); x.cx.close()
                    except Exception: pass
        nav.close()
    srv.shutdown(); sys.exit(bool(ruins))
