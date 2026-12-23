"""Tela "O que o robô sabe de você" no navegador, com API simulada e dados fictícios (nada sai para a rede).
Uso: python talent/testes/saber-tela.py [pasta das capturas]   (precisa de playwright + chromium)"""
import functools, json, os, re, sys, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ThreadingHTTPServer.request_queue_size = 128
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); CAPS = sys.argv[1] if len(sys.argv) > 1 else None
if CAPS: os.makedirs(CAPS, exist_ok=True)
NIV = ['nunca', 'estudei', 'pratica', 'dominio']; ok = 0


def confere(c, nome):
    global ok
    if not c: raise AssertionError(nome)
    ok += 1


class Banco:
    """Imita as funções talent_fatos_*: o plano de cada pergunta diz de quais fatos ela depende."""
    def __init__(s, plano=True, cheio=True):
        s.modo, s.gravou = 'ok', []
        s.fatos = {f['assunto']: f for f in [dict(assunto='ferramenta:linux', valor='pratica', longa='Cuidei de servidores Linux.'), dict(assunto='ferramenta:python', valor='estudei'), dict(assunto='pj', valor='Sim', curta='Sim, aceito PJ.'),
                   dict(assunto='regra:empresa', valor='nao_salvo_contrario'), dict(assunto='ingles', valor='Intermediário'), dict(assunto='documento:cpf', valor='000.000.000-00'), dict(assunto='empresa:padaria alfa', valor='Não')]} if cheio else {}
        P = [('Tem experiência com Docker?', ['ferramenta:docker']), ('Já usou Docker e Terraform?', ['ferramenta:docker', 'ferramenta:terraform']), ('Tem prática com SIEM?', ['ferramenta:siem']), ('Possui certificação ITIL 4 válida?', ['certificacao:itil 4']),
             ('Tem participação societária em alguma empresa?', ['societaria']), ('Raça ou cor', ['pessoal:raca']), ('Nome do pai', ['documento:pai'])] if cheio else []
        s.perg = [dict(pergunta_id=f'p{i}', texto=t, tipo='texto', opcoes=[], escopo='vaga', estado='aberta', criado_em='2026-12-20', contexto=dict(source_key=f'gupy:portal:{i}', empresa='Empresa Fictícia', vaga='Analista', precisa=p, **({'plano': {'v': 1}} if plano else {}))) for i, (t, p) in enumerate(P)]

    def tratar(s, metodo, url, corpo):
        cam = urlparse(url).path
        if cam.startswith('/auth/v1/token'): return 200, dict(access_token='t', refresh_token='r', expires_in=3600, expires_at=int(time.time()) + 3600, user=dict(id='u1', email='pessoa@exemplo.test'))
        if '/rpc/talent_fatos_' in cam:
            if s.modo == 'erro' or (s.modo == 'erro_gravar' and cam.endswith('gravar')): return 500, {}
            if cam.endswith('listar'): return 200, list(s.fatos.values())
            if cam.endswith('faltando'):
                n = {}
                for p in s.perg:
                    if 'plano' in p['contexto']:
                        for a in p['contexto']['precisa']:
                            if a not in s.fatos: n[a] = n.get(a, 0) + 1
                return 200, [dict(assunto=a, abertas=q, rotulo=dict([('pessoal:raca', 'Raça ou cor')]).get(a, a.split(':')[-1]), opcoes=['Parda', 'Preta', 'Branca', 'Amarela', 'Indígena', 'Prefiro não informar'] if a == 'pessoal:raca' else [] if a.startswith('documento') else ['Sim', 'Não'] if a == 'societaria' else NIV) for a, q in n.items()]
            f = corpo['p_fatos'][0]; a = f['assunto']; assert re.match(r'^[a-z0-9_]{2,40}(:[a-z0-9][a-z0-9 +#./_-]{0,59})?$', a), a
            s.gravou.append(f); s.fatos.pop(a, None)
            if f['valor'] is not None: s.fatos[a] = f
            antes = len(s.perg); s.perg = [p for p in s.perg if 'plano' not in p['contexto'] or not all(x in s.fatos for x in p['contexto']['precisa'])]
            return 200, dict(gravados=1, perguntas_fechadas=antes - len(s.perg))
        if cam == '/rest/v1/talent_perguntas': return 200, s.perg
        if cam == '/rest/v1/talent_acesso': return 200, [dict(user_id='u1')]
        if cam == '/rest/v1/talent_vagas_resumo': return 200, [dict(total=0, enviadas=0, descartadas=0, em_aberto=0, enviadas_hoje=0, aberto_robo=0, aberto_voce=0, aberto_conferir=0, aberto_decidir=0, esteira_fila=0, esteira_match=0, perguntas_abertas=len(s.perg), vagas_esperando=0)]
        if cam.endswith('talent_perfil_profissional_iniciar'): return 200, dict(user_id='u1', nome_exibicao='Pessoa Fictícia', onboarding_concluido_em='2026-12-01')
        return 200, []


def main():
    class H(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=RAIZ)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        try:
            def abrir(larg, alt, b, vista, hash_='fazer'):
                ctx = nav.new_context(viewport=dict(width=larg, height=alt), service_workers='block', reduced_motion='reduce'); pg = ctx.new_page(); pg.set_default_timeout(8000); pg.erros = []; pg.on('pageerror', lambda e: pg.erros.append(str(e)))
                def rota(r):
                    cab = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
                    if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers=cab)
                    st, d = b.tratar(r.request.method, r.request.url, json.loads(r.request.post_data) if r.request.post_data else None); r.fulfill(status=st, headers=cab, content_type='application/json', body=json.dumps(d))
                pg.route('https://**/*', rota)
                pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/talent/app/?view={vista}#{hash_}'); pg.click('#abre-email'); pg.fill('#email', 'pessoa@exemplo.test'); pg.fill('#senha', 'senha-ficticia'); pg.locator('#bio').count() and pg.uncheck('#bio'); pg.press('#senha', 'Enter'); return pg
            def foto(pg, nome):
                pg.wait_for_timeout(150); larg = pg.evaluate('[document.documentElement.scrollWidth, innerWidth]'); confere(larg[0] <= larg[1], nome + ': sem rolagem lateral')
                fora = pg.evaluate("()=>[...document.querySelectorAll('.sb *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1||(e.classList.contains('sb-op')&&e.scrollWidth>e.clientWidth+1))}).map(e=>e.className+':'+e.textContent.slice(0,20))"); confere(not fora, f'{nome}: nada cortado {fora[:3]}')
                if CAPS: pg.screenshot(path=os.path.join(CAPS, nome + '.png'))
            item = lambda pg, t: pg.locator('.sb-item', has=pg.locator(f'b:text-is("{t}")'))
            op = lambda pg, t, o: item(pg, t).locator(f'button:text-is("{o}")')
            grupo = lambda pg, t: pg.locator('.sb-gaveta', has=pg.locator(f'strong:text-is("{t}")')).first
            def fim(pg): confere(not pg.erros, 'sem erro de script: ' + str(pg.erros)); pg.context.close()

            # ---------- 390, do atalho na aba Fazer ----------
            b = Banco(); pg = abrir(390, 844, b, 'app'); at = pg.locator('.fz-entrada', has_text='O que o robô sabe de você'); expect(at.locator('.fz-num')).to_have_text('7'); confere(at.evaluate('e=>!e.previousElementSibling'), 'atalho em primeiro'); foto(pg, '390-atalho-fazer')
            at.click(); expect(pg.locator('.sb-resumo')).to_contain_text('7 respostas ajudam'); confere(pg.locator('.sb-grupo.aberto').count() == 1, 'só o primeiro grupo aberto'); foto(pg, '390-questionario')
            confere(item(pg, 'Docker').locator('.sb-item-t small').inner_text() == '2 perguntas', 'conta as perguntas')
            confere(pg.locator('.sb-item b').first.inner_text() == 'Docker', 'o que fecha mais vem primeiro')
            na_hora = op(pg, 'Docker', 'Usei no trabalho').evaluate("b=>{b.click();return [b.getAttribute('aria-pressed'),b.closest('.sb-item').querySelector('.sb-nota').textContent]}"); confere(na_hora == ['true', 'Guardando…'], 'a tela muda antes do servidor ' + str(na_hora))
            expect(item(pg, 'Docker').locator('.sb-nota')).to_have_text('Guardado. 1 pergunta respondida.'); confere(b.gravou[0] == dict(assunto='ferramenta:docker', valor='pratica', trabalho=True), 'grava o fato')
            expect(pg.locator('.sb-conta')).to_have_text('1 pergunta respondida agora'); op(pg, 'Terraform', 'Nunca').click(); expect(pg.locator('.sb-conta')).to_have_text('2 perguntas respondidas agora'); foto(pg, '390-fechou')
            # erro: volta ao que era e tenta de novo
            b.modo = 'erro_gravar'; op(pg, 'Docker', 'Domino').click(); expect(pg.locator('.sb-avisos')).to_contain_text('Não foi guardado'); expect(op(pg, 'Docker', 'Usei no trabalho')).to_have_attribute('aria-pressed', 'true'); foto(pg, '390-erro')
            b.modo = 'ok'; pg.click('.sb-avisos button'); expect(op(pg, 'Docker', 'Domino')).to_have_attribute('aria-pressed', 'true'); expect(pg.locator('.sb-avisos')).to_be_empty(); expect(item(pg, 'Docker').locator('.sb-nota')).to_have_text('Guardado.'); confere(b.fatos['ferramenta:docker']['valor'] == 'dominio', 'nova tentativa gravou')
            # certificação vencida, escolha do formulário, texto
            grupo(pg, 'Nuvem e DevOps').click(); grupo(pg, 'Certificações').click(); op(pg, 'ITIL 4 Foundation', 'Já tive, venceu').click(); expect(pg.locator('.sb-conta')).to_have_text('3 perguntas respondidas agora'); confere(b.fatos['certificacao:itil 4'] == dict(assunto='certificacao:itil 4', valor='Não', vencida=True), 'vencida vale Não'); foto(pg, '390-certificacoes')
            grupo(pg, 'Certificações').click(); grupo(pg, 'Sobre você').click(); op(pg, 'Raça ou cor', 'Prefiro não informar').click(); it = item(pg, 'Nome do pai'); it.locator('input').fill('Fulano Fictício'); it.locator('input').press('Enter'); expect(pg.locator('.sb-conta')).to_have_text('5 perguntas respondidas agora'); foto(pg, '390-sobre-voce'); grupo(pg, 'Sobre você').click()
            # já sabe: corrigir, apagar, desfazer
            sab = lambda t: pg.locator('.sb-sabe', has=pg.locator(f'b:text-is("{t}")')); grupo(pg, 'Regras e disponibilidade').scroll_into_view_if_needed(); grupo(pg, 'Regras e disponibilidade').click(); sab('Aceita contrato PJ').locator('.sb-link').click(); pg.wait_for_timeout(80); foto(pg, '390-corrigir')
            sab('Aceita contrato PJ').locator('.sb-op:text-is("Não")').click(); expect(sab('Aceita contrato PJ').locator('.sb-valor')).to_have_text('Não'); pg.wait_for_timeout(150); confere(b.fatos['pj'] == dict(assunto='pj', valor='Não'), 'a frase antiga saiu')
            sab('Inglês').locator('.sb-link').click(); sab('Inglês').locator('.apaga').click(); expect(sab('Inglês')).to_contain_text('Apagado'); pg.wait_for_timeout(150); confere('ingles' not in b.fatos and b.gravou[-1] == dict(assunto='ingles', valor=None), 'apagar manda valor nulo'); foto(pg, '390-apagado')
            sab('Inglês').locator('.sb-link').click(); expect(sab('Inglês').locator('.sb-valor')).to_have_text('Intermediário'); pg.wait_for_timeout(150); confere(b.fatos['ingles']['valor'] == 'Intermediário', 'desfazer regrava')
            grupo(pg, 'Documentos').click(); confere('000.000' not in pg.inner_text('.sb'), 'documento escondido'); fim(pg)
            # erro de leitura
            b = Banco(); b.modo = 'erro'; pg = abrir(390, 844, b, 'app', 'perfil'); pg.click('#tp-aba-ajustes'); pg.click('.tp-gaveta:has-text("Documentos e respostas")'); foto(pg, '390-perfil-linha'); pg.click('.tp-row:has-text("O que o robô sabe de você")'); expect(pg.locator('.sb-vazio')).to_contain_text('Não deu para carregar'); foto(pg, '390-erro-leitura'); b.modo = 'ok'; pg.click('.sb-vazio button'); expect(pg.locator('.sb-grupo.aberto')).to_have_count(1); fim(pg)
            # sem plano nenhum: ordena pelo texto das perguntas; conta nova: ainda oferece tudo
            b = Banco(plano=False); pg = abrir(360, 740, b, 'app'); at = pg.locator('.fz-entrada', has_text='O que o robô sabe de você'); at.click(); expect(item(pg, 'Docker').locator('.sb-item-t small')).to_have_text('2 perguntas'); op(pg, 'Docker', 'Só estudei').click(); expect(item(pg, 'Docker').locator('.sb-nota')).to_have_text('Guardado.'); foto(pg, '360-sem-plano'); fim(pg)
            b = Banco(cheio=False); pg = abrir(360, 740, b, 'app'); pg.wait_for_selector('.fz-lista[data-viva]'); confere(not pg.locator('.fz-entrada', has_text='O que o robô sabe').count(), 'sem nada pedido, sem atalho'); pg.click('.abas [data-s=perfil]'); pg.click('#tp-aba-ajustes'); pg.click('.tp-gaveta:has-text("Documentos e respostas")'); pg.click('.tp-row:has-text("O que o robô sabe de você")')
            grupo(pg, 'Certificações').click(); confere(pg.locator('.sb-item:visible').count() == 6, 'certificações oferecidas, 6 por vez'); pg.click('.sb-mais'); confere(pg.locator('.sb-item:visible').count() == 17, 'ver mais'); grupo(pg, 'Certificações').click(); grupo(pg, 'Segurança').click(); confere(pg.locator('.sb-item:visible').count() == 6, 'ferramentas oferecidas'); foto(pg, '360-conta-nova'); fim(pg)
            # computador
            b = Banco(); pg = abrir(1366, 768, b, 'portal'); pg.locator('.fz-entrada', has_text='O que o robô sabe de você').click(); expect(pg.locator('.sb-grupo.aberto')).to_have_count(1); op(pg, 'Docker', 'Nunca').click(); expect(pg.locator('.sb-conta')).to_be_visible(); foto(pg, '1366-questionario'); fim(pg)
        finally: nav.close(); srv.shutdown()
    print(f'ok: tela O que o robô sabe, {ok} conferências (360, 390 e 1366 px; com e sem plano; erro ao ler e ao gravar)')


main()
