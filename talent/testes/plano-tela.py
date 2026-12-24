"""Tela da assinatura e do cadastro sem convite, com API simulada (nada sai da máquina).
Uso: python talent/testes/plano-tela.py [pasta-das-capturas]"""
import functools, http.server, importlib.util, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).resolve().parent
_a, sys.argv = sys.argv, sys.argv[:1]
_e = importlib.util.spec_from_file_location('convidado', AQUI / 'convidado-tela.py'); C = importlib.util.module_from_spec(_e); _e.loader.exec_module(C); sys.argv = _a
CAPS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
PLANOS = [('essencial', 'Essencial', 2990, 6990, 5), ('plus', 'Plus', 4990, 11990, 15), ('pro', 'Pro', 8990, 21490, 40), ('ilimitado', 'Ilimitado', 14990, 35990, None)]


class Banco(C.Banco):
    aberto = True; tem = True; situacao = 'teste'; assinatura = None; recusa = None; venda = True; fatura = None; modo = 'pessoa'; confirma = 0

    def tratar(s, route):
        q = route.request; p = q.url.split('?')[0]
        if q.method == 'OPTIONS': return super().tratar(route)
        c = json.loads(q.post_data) if q.post_data else {}
        if p.endswith('/signup'): s.chamadas.append(('signup', c)); return s.j(route, dict(id=C.UID))
        if p.endswith('/talent_piloto_acesso'): return s.j(route, [dict(ativo=True)] if s.tem else [])
        if p.endswith('/rpc/talent_entrar'): s.tem = s.aberto; s.chamadas.append(('entrar', c)); return s.j(route, s.aberto)
        if p.endswith('/rpc/talent_modo'): return s.j(route, s.modo)
        if p.endswith('/rpc/talent_meu_plano'):
            if s.confirma:
                s.confirma -= 1
                if not s.confirma: s.situacao = 'ativa'; s.assinatura = dict(forma='pix')
            of = [dict(codigo=k + f, nome='DASSH Talent ' + n, preco_centavos=v, periodicidade=per, inclui=['O robô encontra a vaga e se inscreve']) for k, n, m, t, _ in PLANOS for f, v, per in (('', m, 'mensal'), ('_3m', t, 'trimestral'))]
            teste = s.situacao == 'teste'
            return s.j(route, dict(plano=dict(codigo='teste' if teste else 'pro', nome='Teste grátis' if teste else 'Pro', inscricoes_por_dia=15 if teste else 40, robos=1, robos_max=1), ate='2027-01-20T03:00:00Z', hoje=3,
                                   planos=[dict(codigo=k, nome=n, inscricoes_por_dia=d, robos_max=4 if k == 'ilimitado' else 1) for k, n, _, _, d in PLANOS],
                                   compra=dict(situacao=s.situacao, assinatura=s.assinatura, fatura=s.fatura, ofertas=[] if s.assinatura else of)))
        if p.endswith('/functions/v1/talent-assinar'):
            s.chamadas.append(('assinar', c))
            if c['acao'] == 'situacao': return s.j(route, dict(ok=True, disponivel=s.venda, teste=True))
            if s.recusa: return s.j(route, dict(ok=False, motivo=s.recusa))
            if c['acao'] == 'cupom': return s.j(route, dict(ok=True, preco_centavos=100) if c['cupom'] == 'DASSH-AAAA-BBBB-CCCC' else dict(ok=False, motivo='cupom_invalido'))
            if c['acao'] == 'cancelar': s.situacao = 'cancelada'; s.assinatura = None; s.venda = False; return s.j(route, dict(ok=True))
            return s.j(route, dict(ok=True, url='https://pagamento.invalid/' + c['plano'] + '/' + c['forma']))
        return super().tratar(route)


def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(C.Mudo if hasattr(C, 'Mudo') else http.server.SimpleHTTPRequestHandler, directory=str(C.RAIZ)))
    srv.RequestHandlerClass.log_message = lambda *a: None
    threading.Thread(target=srv.serve_forever, daemon=True).start(); base = f'http://127.0.0.1:{srv.server_port}/talent/app/'
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        for w, h, nome in [t for t in ((390, 844, 'cel'), (320, 640, 'mini'), (1366, 768, 'pc')) if not sys.argv[2:] or t[2] in sys.argv[2:]]:
            def nova(b, caminho=''):
                cx = nav.new_context(viewport=dict(width=w, height=h), service_workers='block', reduced_motion='reduce', locale='pt-BR'); cx.route('**/*.supabase.co/**', b.tratar)
                cx.route('https://pagamento.invalid/**', lambda r: r.fulfill(content_type='text/html', body='pagamento')); p = cx.new_page(); p.erros = []
                p.set_default_timeout(6000); p.on('pageerror', lambda e: p.erros.append(str(e))); p.goto(base + caminho); p.wait_for_selector('#abre-email, #fe:not([hidden])'); return p
            def entrar(p):
                if p.locator('#abre-email').is_visible(): p.click('#abre-email')
                p.fill('#email', 'pessoa@exemplo.com'); p.fill('#senha', 'segredo-ficticio'); p.click('#fe [type=submit]')
            def plano(p):
                p.locator('.pilot-tab', has_text='Perfil').click(); l = p.locator('.tp-row', has_text='Minha assinatura').first; l.is_visible() or (p.locator('#tp-aba-ajustes').is_visible() and p.locator('#tp-aba-ajustes').click()); l.is_visible() or p.locator('.tp-gaveta', has_text='Conta e segurança').click(); l.click(); p.wait_for_selector('.tb-plano:not([aria-busy])')
            def foto(p, n):
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'), (nome, n, 'vaza na largura')
                if CAPS: CAPS.mkdir(parents=True, exist_ok=True); p.screenshot(path=str(CAPS / f'{nome}-{n}.png'), full_page=True)
            # da página de venda: criar conta, confirmar o e-mail, entrar, cair no plano escolhido e ir ao pagamento
            b = Banco(); b.tem = False; p = nova(b, '?plano=pro_3m'); assert p.locator('h1').inner_text() == 'Criar conta' and 'plano=' not in p.url; foto(p, 'criar')
            entrar(p); p.wait_for_selector('.aviso-login'); assert ('signup' in [x[0] for x in b.chamadas]) and p.locator('h1').inner_text() == 'Entrar'
            entrar(p); p.wait_for_selector('.pilot-tab'); assert 'entrar' in [x[0] for x in b.chamadas]
            plano(p); assert p.locator('.tb-oferta').count() == 4 and 'R$\xa0214,90' in p.locator('[data-aberto]').inner_text(), p.locator('.tb-extra').inner_text(); assert 'inscrições no total' in p.locator('.tb-plano').inner_text(); foto(p, 'oferta')
            p.locator('.tb-op', has_text='Mensal').click(); assert 'R$\xa089,90' in p.locator('[data-aberto]').inner_text()
            b.recusa = 'asaas'; p.get_by_role('button', name='Pagar com Pix').click(); p.locator('.tb-compra [role=status]', has_text='Nada foi cobrado').first.wait_for()
            b.recusa = None; p.get_by_role('button', name='Pagar com Pix').click(); p.wait_for_url('https://pagamento.invalid/pro/pix'); assert not p.erros, p.erros; p.context.close()
            # cupom: campo só com ?cupom=1; errado avisa, certo mostra R$ 1 agora e o preço de depois, e o código vai no pedido
            b = Banco(); p = nova(b, '?cupom=1'); entrar(p); p.wait_for_selector('.pilot-tab'); plano(p); p.get_by_role('button', name='Assinar o plano Plus').click(); p.fill('.tb-cupom input', 'errado'); foto(p, 'cupom'); p.click('.tb-cupom button'); p.locator('.tb-compra [role=status]', has_text='não vale para esta conta').first.wait_for()
            p.fill('.tb-cupom input', 'DASSH-AAAA-BBBB-CCCC'); p.click('.tb-cupom button'); p.locator('[data-aberto]', has_text='Cupom aplicado').wait_for(); tx = p.locator('[data-aberto]').inner_text(); assert 'R$\xa01,00 agora' in tx and 'R$\xa049,90 por mês' in tx, tx; foto(p, 'cupom-aplicado')
            p.get_by_role('button', name='Pagar com Pix').click(); p.wait_for_url('https://pagamento.invalid/plus/pix'); assert b.chamadas[-1][1] == dict(acao='assinar', plano='plus', forma='pix', cupom='DASSH-AAAA-BBBB-CCCC'), b.chamadas[-1]; assert not p.erros, p.erros; p.context.close()
            b = Banco(); p = nova(b); entrar(p); p.wait_for_selector('.pilot-tab'); plano(p); p.get_by_role('button', name='Assinar o plano Plus').click(); assert p.locator('.tb-cupom').count() == 0, 'campo escondido para todo mundo'; p.context.close()
            # assinante: fatura, cancelar com confirmação, recusa não diz que cancelou
            b = Banco(); b.situacao = 'ativa'; b.assinatura = dict(forma='pix'); b.fatura = dict(url='https://pagamento.invalid/f', vence='2026-12-30', vencida=False); p = nova(b); entrar(p); p.wait_for_selector('.pilot-tab'); plano(p); foto(p, 'assinante')
            p.get_by_role('button', name='Cancelar assinatura').click(); b.recusa = 'asaas'; p.get_by_role('button', name='Sim, cancelar').click(); p.locator('.tb-extra', has_text='continua ativa').first.wait_for()
            b.recusa = None; p.get_by_role('button', name='Cancelar assinatura').click(); foto(p, 'cancelar'); p.get_by_role('button', name='Sim, cancelar').click(); p.wait_for_selector('.tb-topo .tag:has-text("Cancelado")'); assert not p.erros, p.erros; p.context.close()
            # do cadastro ao teste com robô: o plano escolhido abre sozinho e dá para seguir no teste
            b = Banco(); b.tem = False; b.modo = 'robo'; p = nova(b, '?plano=plus'); entrar(p); p.wait_for_selector('.aviso-login'); entrar(p)
            p.wait_for_selector('.tb-tela [data-aberto]'); assert 'R$\xa049,90' in p.locator('[data-aberto]').inner_text(); foto(p, 'escolhido')
            p.get_by_role('button', name='Continuar no teste grátis').click(); assert p.locator('.tb-tela').count() == 0 and p.locator('.pilot-tab').count() == 0; assert not p.erros, p.erros; p.context.close()
            # volta do Asaas: espera a confirmação e só então diz que o plano está ativo
            b = Banco(); b.modo = 'robo'; b.confirma = 2; p = nova(b, '?pagamento=ok'); assert 'pagamento=' not in p.url; entrar(p)
            p.locator('.tb-tela h1', has_text='Confirmando').wait_for(); foto(p, 'confirmando'); p.locator('.tb-tela h1', has_text='Plano Pro ativo').wait_for(); foto(p, 'ativo')
            p.get_by_role('button', name='Continuar', exact=True).click(); p.locator('.tb-tela').wait_for(state='detached'); assert not p.erros, p.erros; p.context.close()
            # venda desligada: nenhum botão de compra; cadastro fechado: a mesma recusa de antes
            b = Banco(); b.venda = False; p = nova(b); entrar(p); p.wait_for_selector('.pilot-tab'); plano(p); assert p.locator('.tb-oferta').count() == 0; p.context.close()
            b = Banco(); b.tem = False; b.aberto = False; p = nova(b); entrar(p); p.locator('#erro', has_text='por convite').first.wait_for(); p.context.close()
            print(nome, 'passou')
        nav.close()


if __name__ == '__main__': main()
