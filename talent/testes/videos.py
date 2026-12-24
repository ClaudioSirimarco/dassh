"""Takes de navegação do app real para os vídeos de venda, só com dados fictícios.
Uso: python talent/testes/videos.py pasta celular|computador [take ...]"""
import importlib.util, mimetypes, pathlib, re, sys, traceback, urllib.parse
SAIDA, MODO, SO = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3:]; sys.argv = ['x']
AQUI = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(AQUI))
from gravador import Gravador, DEDO
def modulo(n):
    e = importlib.util.spec_from_file_location(n.replace('-', '_'), AQUI / (n + '.py')); m = importlib.util.module_from_spec(e); e.loader.exec_module(m); return m
from playwright.sync_api import sync_playwright
CEL = MODO == 'celular'; L, A, DPR = (390, 693, 1080 / 390) if CEL else (1440, 810, 4 / 3); W, H = (1080, 1920) if CEL else (1920, 1080)
MOV = 'no-preference'; real = None


def local(rota):
    f = AQUI.parents[1] / urllib.parse.urlparse(rota.request.url).path.lstrip('/'); f = f / 'index.html' if f.is_dir() else f
    if AQUI.parents[1] not in f.resolve().parents or not f.is_file(): return rota.fulfill(status=404, body='')
    rota.fulfill(body=f.read_bytes(), content_type={'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json'}.get(f.suffix) or mimetypes.guess_type(f.name)[0] or 'application/octet-stream')


class Nav:
    def new_context(s, **k):  # a escala vem do navegador, não da emulação: é o que deixa cada quadro na resolução cheia
        k.pop('viewport'); k.pop('has_touch', None); c = real.new_context(no_viewport=True, **k); c.clock.install(); c.add_init_script(DEDO); c.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}})"); novo = c.new_page
        def pagina():  # na tela aparece o endereço de verdade; os arquivos vêm desta pasta
            p = novo(); p.route('https://dassh.com.br/**', local); ir_ = p.goto; p.goto = lambda u, **k: ir_(re.sub(r'http://127\.0\.0\.1:\d+', 'https://dassh.com.br', u), **k); return p
        c.new_page = pagina; return c


def g_(p, nome): return Gravador(p, SAIDA, f'{MODO}-{nome}', W, H)
def titular(banco=None, mod='titular-tela', entra=True, **k):
    tt = modulo(mod); srv, porta = getattr(tt, 'base', tt).servir(AQUI.parents[1]) if mod != 'titular-tela' else tt.servir(AQUI.parents[1])
    b = banco or tt.Banco(pausado=False, **k)
    for i, d in enumerate(getattr(b, 'deck', [])):
        d.update(salario_anunciado=['R$ 14.000', 'R$ 11.500', 'R$ 16.200', 'R$ 12.800'][i % 4], regime='CLT', motivos=[['Infraestrutura', 'Coordenação', 'CLT'], ['Nuvem', 'Remoto', 'Coordenação'], ['Segurança', 'Nível certo', 'CLT']][i % 3])
    t = getattr(tt, 'base', tt).Tela(Nav(), porta, b, L, A, 'v', movimento=MOV); t.p.set_default_timeout(20000)
    if entra: t.abrir('app' if CEL else 'portal', '.abas' if CEL else '.mesa-topo'); t.p.wait_for_timeout(1200)
    return t
def ir(t, h, espera):
    t.p.evaluate("h=>{location.hash=h}", '#' + h); t.p.wait_for_selector(espera); t.p.wait_for_timeout(2500)
def aba(t, k): return t.p.locator(f'.abas [data-s={k}]').first if CEL else t.p.locator(f'a[href="#{k}"]:visible, [data-s={k}]:visible').first


# ---------- Match ----------
def match_arrastar():
    t = titular(); p = t.p; ir(t, 'match', '.tm-card'); g = g_(p, 'match-arrastar'); g.pausa(1.4)
    for lado in (1, -1, 1):
        c = p.locator('.tm-card:not(.tm-next)').first.bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] * .42
        g.arrasta(x, y, x + lado * min(150, c['width'] * .42), y + 8, seg=2.3, segura=1.0, depois=1.2)
    g.fim(); t.p.context.close()

def match_botoes():
    t = titular(); p = t.p; ir(t, 'match', '.tm-card'); g = g_(p, 'match-botoes'); g.pausa(1.2); import re
    sim, nao = p.locator('.tm-action', has_text=re.compile(r'(?<!Não )Quero')).first, p.locator('.tm-action', has_text='Não quero').first
    d = p.get_by_text('Ver detalhes').first
    if d.is_visible():
        g.toque(d, depois=1.8); f = p.locator('dialog[open] .ficha-fechar, .tm-ficha .ficha-fechar, dialog[open] [aria-label*=echar]').first
        if f.count() and f.is_visible(): g.toque(f, depois=.8)
        else: p.keyboard.press('Escape'); g.pausa(.8)
    g.toque(sim, depois=1.7); g.toque(nao, depois=1.7); g.toque(sim, depois=1.8); g.fim(); t.p.context.close()


# ---------- navegação geral ----------
def passeio():
    t = titular(); p = t.p; g = g_(p, 'passeio'); g.pausa(1.6)
    if CEL: g.rola(260, 1.4); g.rola(-260, 1.0)
    for k in ('match', 'fazer', 'cands', 'perfil', 'inicio'): g.toque(aba(t, k), depois=2.0)
    g.fim(); t.p.context.close()

def minhas_vagas():
    t = titular(); p = t.p; ir(t, 'cands', '.pv-carta' if CEL else '#cands'); g = g_(p, 'minhas-vagas'); g.pausa(1.4)
    if CEL:
        g.toque(p.locator('.tt-cortes .chip', has_text='Hoje').first, depois=1.4); g.toque(p.locator('.pv-etapa', has_text='Na fila').first, depois=1.6); g.toque(p.locator('.pv-etapa', has_text='Inscrições enviadas').first, depois=1.2)
        g.rola(330, 1.6); g.toque(p.locator('.pv-carta [data-ficha]').nth(1), depois=2.4)
        g.ate('dialog.ficha[open]'); g.toque(p.locator('.ficha-fechar').first, depois=1.0)
    else:  # no computador a ficha abre ao lado, clicando na linha
        for x in ('Enviadas', 'Todas'): g.toque(p.get_by_text(x, exact=True).locator('visible=true').first, depois=1.4)
        for x in ('Banco Horizonte', 'Cooperativa Serra Azul'): g.toque(p.get_by_text(x, exact=True).locator('visible=true').first, depois=2.2)
        g.digita(p.get_by_placeholder('Buscar empresa').locator('visible=true').first, 'nuvem'); g.pausa(1.2)
    g.fim(); t.p.context.close()

def perguntas():
    t = titular(); p = t.p; ir(t, 'fazer', '.fz-vaga-b, .fz-entrada'); g = g_(p, 'responder-pergunta'); g.pausa(1.5)
    g.toque(p.locator('.fz-vaga-b').first, depois=1.7); o = p.locator('.fz-passo button:visible', has_text='Sim').first
    if not o.count(): o = p.locator('.fz-passo button:visible').first
    g.toque(o, depois=.9); r = p.locator('.fz-passo button:visible', has_text='Responder').first
    if r.count(): g.toque(r, depois=2.4)
    g.fim(); t.p.context.close()


# ---------- robô ----------
SITE = """<body style="margin:0;font:19px/1.45 system-ui,sans-serif;background:#eef1f8;color:#1d2538"><header style="background:#27408b;color:#fff;padding:24px 70px;font-size:26px;font-weight:700">%s <span style="float:right;font-weight:400;font-size:18px">Trabalhe conosco</span></header>
<main style="width:880px;margin:34px auto;background:#fff;border-radius:14px;padding:34px 48px;min-height:640px;box-shadow:0 6px 24px #27408b22"><h1 style="margin:0 0 4px;font-size:30px">%s</h1><p style="color:#68718a;margin:0 0 14px">Etapa %d de 5: %s</p><div style="height:8px;border-radius:9px;background:#e3e7f2;margin-bottom:26px"><i style="display:block;height:8px;border-radius:9px;background:#27408b;width:%d%%"></i></div>%s</main></body>"""
def campo(r, v, foco=False): return f'<p style="margin:0 0 6px"><b>{r}</b></p><div style="border:2px solid {"#27408b" if foco else "#cfd6e8"};border-radius:9px;padding:13px 15px;margin-bottom:20px;min-height:27px">{v}{"<span style=color:#27408b>|</span>" if foco else ""}</div>'
def bt(x): return f'<div style="background:#27408b;color:#fff;border-radius:9px;padding:15px;text-align:center;font-weight:700;margin-top:26px">{x}</div>'
def quadros():
    d = [('Nome completo', 'Marcos Modelo'), ('E-mail', 'marcos@exemplo.com'), ('Cidade', 'Rio de Janeiro, RJ')]; q = [('Há quanto tempo você trabalha com infraestrutura?', 'Mais de 10 anos'), ('Tem disponibilidade para trabalho remoto?', 'Sim'), ('Qual é a sua pretensão salarial?', 'R$ 14.000')]; r = []
    r.append(('abrir_vaga', 1, 'a vaga', 8, '<p>Procuramos uma pessoa para coordenar a infraestrutura e a nuvem.</p><ul><li>Contrato CLT</li><li>Trabalho remoto</li><li>Plano de saúde</li></ul>' + bt('Candidatar-se')))
    for et, n, nome, pc, l in (('dados_pessoais', 2, 'seus dados', 30, d), ('perguntas', 4, 'perguntas da empresa', 68, q)):
        if et == 'perguntas': r.append(('curriculo', 3, 'currículo', 50, '<div style="border:2px dashed #27408b;border-radius:12px;padding:44px;text-align:center"><b>curriculo-marcos-modelo.pdf</b><br><span style="color:#2f8f4e">Enviado</span></div>' + bt('Continuar')))
        for i, (a, v) in enumerate(l):
            for corte in (len(v) // 2, len(v)): r.append((et, n, nome, pc + 6 * i, ''.join(campo(x, y) for x, y in l[:i]) + campo(a, v[:corte], True) + ''.join(campo(x, '') for x, _ in l[i + 1:]) + bt('Continuar')))
    r.append(('revisao', 5, 'revisão', 92, ''.join(campo(x, y) for x, y in d[:1] + q) + bt('Enviar inscrição')))
    r.append(('confirmacao', 5, 'pronto', 100, '<div style="text-align:center;padding:70px 0"><div style="font-size:80px;color:#2f8f4e">✓</div><h2>Inscrição recebida</h2><p>Boa sorte!</p></div>')); return r

def robo():
    av = modulo('aovivo-tela'); s = av.sessao(1, etapa='abrir_vaga', coberta=False); site = {}; fotos = []
    pg = real.new_context(viewport=dict(width=1366, height=900)).new_page()
    for e, n, nome, pc, corpo in quadros(): pg.set_content(SITE % (s['empresa'], s['vaga'], n, nome, pc, corpo)); fotos.append((e, pg.screenshot(type='jpeg', quality=88, scale='css')))
    pg.context.close(); site[s['id']] = fotos[0][1]; b = av.BancoVivo([s], site, pausado=False)
    srv, porta = av.base.servir(AQUI.parents[1]); t = av.base.Tela(Nav(), porta, b, L, A, 'v', movimento=MOV); p = t.p; p.set_default_timeout(25000); t.abrir('app' if CEL else 'portal', '.abas' if CEL else '.mesa-topo'); p.wait_for_timeout(5000)
    g = g_(p, 'robo-trabalhando'); g.pausa(1.2)
    alvo = p.locator('.av-robo .btn:visible, [data-ao-vivo]:visible').first
    if not p.locator('.fl-win:visible').count(): g.toque(alvo, depois=.4)
    g.ate('.fl-win img[data-a=img]:visible'); g.pausa(1.6); g.toque(p.locator('.fl-win [data-a=expandir]'), depois=.4); g.ate('dialog.av img[data-a=img]:visible'); g.pausa(1.2)
    for e, f in fotos[1:]: s['etapa'] = e; site[s['id']] = f; g.pausa(1.5)
    g.pausa(1.2); g.fim(); t.p.context.close()


# ---------- primeira entrada ----------
def onboarding():
    ob = modulo('onboarding-tela'); tt = modulo('titular-tela'); srv, porta = tt.servir(AQUI.parents[1]); b = ob.Banco(nome=''); t = ob.Tela(Nav(), porta, b, L, A, 'v', MOV); p = t.p; p.set_default_timeout(25000)
    def espera(x): g.ate(p.locator('.ob-tela h1', has_text=x)); g.pausa(.9)
    def op(x): g.toque(p.locator('.ob-op:visible', has_text=x).first, depois=.7)
    def chip(x): g.toque(p.locator('.ob-palco .chip:visible').get_by_text(x, exact=True).first, depois=.5)
    def seguir(): g.toque(p.locator('.ob-principal:visible').last, depois=.5)
    t.abrir(); p.wait_for_selector('.ob-tela h1'); p.wait_for_timeout(2000); g = g_(p, 'onboarding-1-curriculo'); g.pausa(1.2)
    op('Com o meu currículo'); espera('currículo'); up = p.locator('.pi label:visible, .pi button:visible').first
    if up.count():
        c = up.bounding_box(); p.evaluate('([x,y,m])=>{__dedo.ir(x,y,m)}', [c['x'] + c['width'] / 2, c['y'] + c['height'] / 2, 500]); g.pausa(.7); g.clique(); g.pausa(.4)
    p.set_input_files('.pi input[type=file]', ob.PDF); g.ate('.pi-rev', 20); espera('Encontramos isto'); g.pausa(.8); g.toque(p.get_by_text('Usar estes dados'), depois=.6); espera('Confira quem você é'); g.pausa(.6); g.fim()
    g = g_(p, 'onboarding-2-perguntas'); seguir(); espera('Em que área'); seguir() if p.locator('.ob-chip[aria-pressed=true]').count() else chip('Tecnologia'); espera('especialidade'); chip('DevOps'); espera('nível hoje'); op('Sênior'); espera('já trabalhou')
    g.toque(p.locator('.fe-ficha').get_by_text('Terraform', exact=True), depois=.5); g.toque(p.get_by_role('button', name='Uso na prática'), depois=.7); seguir(); espera('outro nível'); chip('Pleno'); seguir(); espera('Como você quer trabalhar'); g.fim(.3); g = g_(p, 'onboarding-3-regras-e-robo'); g.pausa(.6); op('Remoto'); op('Híbrido'); seguir(); espera('De onde você sai'); p.locator('.ob input[type=text]:visible').last.fill(''); g.digita(p.locator('.ob input[type=text]:visible').last, 'Recife'); g.ate('.tg-option'); g.toque(p.locator('.tg-option').first, depois=.5); seguir()
    espera('contratação'); op('Tanto faz'); espera('ganhar por mês'); g.pausa(.6); seguir(); espera('Onde procuramos'); seguir(); espera('robô pode'); g.pausa(.6); op('Sim, nas'); espera('Tudo pronto'); g.pausa(1.2); seguir(); g.fim(1.8); t.p.context.close()

def criar_conta():
    pl = modulo('plano-tela'); tt = modulo('titular-tela'); srv, porta = tt.servir(AQUI.parents[1]); b = pl.Banco(); b.tem = False; b.modo = 'robo'
    cx = Nav().new_context(viewport=None, service_workers='block', reduced_motion=MOV, locale='pt-BR'); cx.route('**/*.supabase.co/**', b.tratar); p = cx.new_page(); p.set_default_timeout(25000)
    p.goto(f'http://127.0.0.1:{porta}/talent/app/?plano=plus&view={"app" if CEL else "portal"}'); p.wait_for_selector('#abre-email'); p.wait_for_timeout(2500); g = g_(p, 'criar-conta'); g.pausa(1.8)
    g.toque(p.locator('#abre-email'), depois=.6); g.digita(p.locator('#email'), 'marcos@exemplo.com', 55); g.digita(p.locator('#senha'), 'senha-ficticia', 55); g.fim(.6); cx.close()


# ---------- perfil e configurações ----------
def configuracoes():
    cu = modulo('cuidar-tela'); tt = modulo('titular-tela'); srv, porta = tt.servir(AQUI.parents[1]); b = cu.titular().cheio(); t = cu.Tela(Nav(), porta, b, L, A, 'v', MOV); t.h = A; p = t.p; p.set_default_timeout(25000)
    p.goto(t.url()); p.wait_for_selector('#raiz .abas, #raiz nav'); p.wait_for_timeout(1500); p.evaluate("location.hash='#perfil'"); p.wait_for_selector('.vt'); p.wait_for_timeout(2500)
    g = g_(p, 'perfil'); g.pausa(1.2); g.rola(520, 2.4); g.rola(-520, 1.4); g.toque(p.get_by_role('button', name='Editar sobre'), depois=.8); c = p.locator('.tp-editor textarea:visible'); c.fill(''); g.digita(c, 'Coordeno infraestrutura e nuvem há mais de 10 anos.', 45); g.toque(p.get_by_text('Salvar alterações').last, depois=1.8); g.fim()
    p.evaluate('scrollTo(0,0)'); g = g_(p, 'configuracoes'); g.pausa(.6); g.toque(p.locator('#tp-aba-ajustes'), depois=1.0)
    for gav, linha in (('Minha busca', 'Vagas de interesse'), ('Minha busca', 'Pretensão'), ('Minha busca', 'Busca e inscrição')):
        l = p.locator('.tp-row', has_text=linha).first
        if not l.is_visible(): g.toque(p.locator('.tp-gaveta', has_text=gav).first, depois=.8)
        g.toque(l, depois=1.3); g.rola(260, 1.4); g.toque(p.locator('.tp-back:visible').first, depois=.8)
    g.fim(); t.p.context.close()


# ---------- convite ----------
def convidar():
    cu = modulo('cuidar-tela'); tt = modulo('titular-tela'); srv, porta = tt.servir(AQUI.parents[1]); b = cu.titular().cheio(); b.sugestoes = []; t = cu.Tela(Nav(), porta, b, L, A, 'v', MOV); t.h = A; p = t.p; p.set_default_timeout(25000); cu.ate_conta(t); p.wait_for_timeout(2000)
    g = g_(p, 'convite-enviar'); g.pausa(1.0); g.toque(p.locator('.tp-row', has_text='Quem cuida da minha busca'), depois=1.8); g.toque(p.locator('.cg-lugar.livre').first, depois=1.2)
    g.digita(p.get_by_label('Nome de quem'), 'Duda', 80); g.digita(p.get_by_label('E-mail de quem'), 'duda@exemplo.com', 50); g.toque(p.locator('.cg-ck').first, depois=.7); g.toque(t.botao('Criar convite'), depois=2.0); g.toque(t.botao('Copiar link'), depois=1.6); g.fim(); t.p.context.close()

def receber():
    cu = modulo('cuidar-tela'); tt = modulo('titular-tela'); srv, porta = tt.servir(AQUI.parents[1]); b = cu.Banco(acesso='nenhum', nome='Carla Reis'); t = cu.Tela(Nav(), porta, b, L, A, 'v', MOV); t.h = A; p = t.p; p.set_default_timeout(25000)
    p.goto(f'http://127.0.0.1:{porta}/talent/convite/#{cu.COD}'); p.wait_for_url('**/talent/app/**'); p.locator('h1', has_text='Ana convidou você').first.wait_for(); p.wait_for_timeout(2500)
    g = g_(p, 'convite-receber'); g.pausa(1.8); g.toque(t.botao('Criar meu cadastro'), depois=1.4)
    if p.locator('#abre-email').is_visible(): g.toque(p.locator('#abre-email'), depois=.4)
    g.digita(p.locator('#email'), 'carla@exemplo.com', 50); g.digita(p.locator('#senha'), 'ficticia-123', 50); g.toque(p.locator('#fe [type=submit]'), depois=.4); g.ate(p.locator('h1', has_text='Falta combinar')); g.pausa(1.2)
    g.toque(p.locator('.cg-ck').first, depois=.7); g.toque(t.botao('Aceitar e começar'), depois=.5); g.ate(p.locator('h1', has_text='A busca de Ana')); g.ate('text=Trabalhando agora'); g.fim(1.6)
    g = g_(p, 'cuidar-de-outra-conta'); g.pausa(1.4); g.rola(240, 1.4, 'dialog.cg-tela' if p.locator('dialog.cg-tela[open]').count() else None); g.rola(-240, 1.0, 'dialog.cg-tela' if p.locator('dialog.cg-tela[open]').count() else None)
    for n in ('Inscrições', 'Match', 'Sugerir'): g.toque(p.get_by_role('tab', name=n, exact=True), depois=1.8)
    g.toque(p.get_by_role('group', name='Tem carteira de motorista B?').get_by_role('button', name='Sim'), depois=2.0); g.fim(); t.p.context.close()


TAKES = dict(match_arrastar=match_arrastar, match_botoes=match_botoes, passeio=passeio, minhas_vagas=minhas_vagas, perguntas=perguntas, robo=robo, onboarding=onboarding, criar_conta=criar_conta, configuracoes=configuracoes, convidar=convidar, receber=receber)
if __name__ == '__main__':
    SAIDA.mkdir(parents=True, exist_ok=True); ruins = 0
    with sync_playwright() as pw:
        for nome in SO or TAKES:
            real = pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--force-color-profile=srgb', f'--force-device-scale-factor={DPR}', f'--window-size={L},{A}', '--hide-scrollbars'])
            try: TAKES[nome]()
            except Exception as e:
                ruins += 1; print('FALHOU', nome, str(e)[:700], '|', [f'{x.name}:{x.lineno}' for x in traceback.extract_tb(e.__traceback__) if 'videos' in x.filename], flush=True)
                try: real.contexts[-1].pages[-1].screenshot(path=str(SAIDA / f'ERRO-{MODO}-{nome}.png'))
                except Exception: pass
            real.close()
    sys.exit(ruins)
