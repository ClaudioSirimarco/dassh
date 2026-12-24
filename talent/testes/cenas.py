"""Vídeos com o aparelho inteiro: celular com moldura e notebook com teclado, com as gravações do app de verdade dentro da tela.
Uso: python talent/testes/cenas.py pasta clipes [nome ...]      grava as telas que entram nos aparelhos
     python talent/testes/cenas.py pasta celular|computador limpo|legenda|verde      monta a cena (verde: fundo para recorte, sem câmera)
     ... rascunho          só um quadro a cada 1,2 s, para conferir
     ... 0:700  e depois  ... 700:9999 junta      grava em partes (PC com pouca memória) e une no fim"""
import json, pathlib, subprocess, sys, time
ARG = sys.argv[1:]; sys.argv = ['x', ARG[0], 'celular']
import videos as v
import gravador
from gravador import Gravador
SAIDA = pathlib.Path(ARG[0]); CLIPES = SAIDA / 'clipes'; AQUI = pathlib.Path(__file__).resolve().parent


# ---------- telas do app, uma por clipe ----------
def _g(p, nome): return Gravador(p, CLIPES, nome, v.W, v.H)
def _fim(g, sobra=.5):
    g.fim(sobra); (CLIPES / f'{g.nome}.json').write_text(json.dumps(dict(cliques=g.cliques, teclas=g.teclas)), encoding='utf-8'); d = CLIPES / g.nome; d.mkdir(exist_ok=True)
    for f in d.glob('*.jpg'): f.unlink()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(CLIPES / f'{g.nome}.mp4'), '-q:v', '2', str(d / '%05d.jpg')], check=True)

def c_venda():
    p = v.Nav().new_context(viewport=None).new_page(); p.goto('https://dassh.com.br/talent/'); p.wait_for_timeout(1500); g = _g(p, 'venda'); g.pausa(1.2); g.rola(300, 1.5); g.rola(-300, .9); g.toque(p.locator('a.btn.primary[href="#planos"]:visible').last, depois=.3)
    alvo = p.locator('[data-plano=Plus]'); y = p.evaluate("e=>e.getBoundingClientRect().top+scrollY-420", alvo.element_handle()); o = p.evaluate('scrollY'); g.rola(y - o, 1.3); g.toque(alvo, depois=.5); _fim(g, .2)

def c_conta():
    pl = v.modulo('plano-tela'); b = pl.Banco(); b.tem = False; b.modo = 'robo'; cx = v.Nav().new_context(viewport=None, service_workers='block', reduced_motion=v.MOV, locale='pt-BR'); cx.route('**/*.supabase.co/**', b.tratar); p = cx.new_page()
    p.goto('https://dassh.com.br/talent/app/?plano=plus&view=app'); p.wait_for_selector('#abre-email'); p.wait_for_timeout(2500); g = _g(p, 'conta'); g.pausa(1); g.toque(p.locator('#abre-email'), depois=.4); g.digita(p.locator('#email'), 'marcos@exemplo.com', 60); g.digita(p.locator('#senha'), 'senhaficticia', 60); g.toque(p.locator('#fe [type=submit]'), depois=.3); _fim(g, .1)

def c_inicio():  # o app já aberto no navegador
    t = v.titular(); g = _g(t.p, 'inicio'); g.pausa(2); _fim(g, .2)
def c_app():
    t = v.titular(); p = t.p; g = _g(p, 'app'); g.pausa(1.5); g.toque(v.aba(t, 'match'), depois=1.2)
    for lado in (1, -1):
        g.ate('.tm-card:not(.tm-next)'); c = p.locator('.tm-card:not(.tm-next)').first.bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] * .42; g.arrasta(x, y, x + lado * 150, y + 8, seg=1.8, segura=.8, depois=1.1)
    g.toque(v.aba(t, 'cands'), depois=1.6); g.toque(v.aba(t, 'inicio'), depois=1.4); _fim(g)

def c_pc():
    t = v.titular(entra=False); p = t.p; p.goto('https://dassh.com.br/talent/app/?view=portal'); p.wait_for_selector('#abre-email:visible, #email:visible'); p.get_by_text('Desbloquear com biometria').click(); p.wait_for_timeout(2500); g = _g(p, 'pc'); g.pausa(1)
    if p.locator('#abre-email').is_visible(): g.toque(p.locator('#abre-email'), depois=.4)
    g.digita(p.locator('#email'), 'marcos@exemplo.com', 105); g.digita(p.locator('#senha'), 'senhaficticia', 105); g.teclas.append((g.n / g.fps, 'enter')); p.locator('#senha').press('Enter'); g.ate('.mesa-topo'); g.pausa(1.4); _fim(g, .1)

def c_pc2():  # continua do Início, já dentro da conta
    t = v.titular(); p = t.p; g = _g(p, 'pc2'); g.pausa(1.2); g.toque(v.aba(t, 'cands'), depois=1.4); g.toque(p.get_by_text('Banco Horizonte', exact=True).locator('visible=true').first, depois=2.2); g.toque(v.aba(t, 'match'), depois=2); _fim(g)

CLIP = dict(venda=(c_venda, 697), conta=(c_conta, 697), inicio=(c_inicio, 697), app=(c_app, 769), pc=(c_pc, 0), pc2=(c_pc2, 0))


# ---------- cena ----------
class Acabou(Exception): pass
class Cena(Gravador):
    def __init__(s, p, nome, W, H, modo):
        super().__init__(p, SAIDA, nome, W, H); s.modo = modo; s.verde = modo == 'verde'; p.evaluate("m=>document.body.classList.add(m)", {'verde': 'verde', 'limpo': 'sem', 'legenda': 'com'}[modo])
    faixa, passo = (0, 10 ** 9), 1
    def vale(s): return s.faixa[0] <= s.n < s.faixa[1] and s.n % s.passo == 0
    def quadro(s):  # fora da faixa o tempo anda igual, só não fotografa
        if s.n >= s.faixa[1] and 'junta' not in ARG: raise Acabou
        if s.vale(): return super().quadro()
        s.dev += 1000 / s.fps; ms = int(s.dev); s.dev -= ms; s.p.clock.run_for(ms); s.p.evaluate(gravador.PASSO, 1000 / s.fps); s.n += 1
    def fim(s, sobra=.8):
        if s.passo == 1 and s.faixa == (0, 10 ** 9): return super().fim(sobra)
        try: s.pausa(sobra)
        except Acabou: pass
        s.ff.stdin.close(); assert s.ff.wait(60) == 0; parte = SAIDA / f'{s.nome}.p{s.faixa[0]:05d}.mp4'; s.mudo.replace(parte); print(f'{s.nome}: {s.n} quadros no total, {s.n / s.fps:.1f}s, parte {s.faixa}, {time.time() - s.t0:.0f}s', flush=True)
        if 'junta' not in ARG: return
        l = SAIDA / f'_{s.nome}.txt'; l.write_text(''.join(f"file '{x.name}'\n" for x in sorted(SAIDA.glob(s.nome + '.p*.mp4')))); som = SAIDA / f'_{s.nome}.wav'; gravador.trilha(som, s.n / s.fps, s.cliques, [t for t, _ in s.teclas]); saida = SAIDA / f'{s.nome}.mp4'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(l), '-i', str(som), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(saida)], check=True)
        q = int(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', str(saida)], capture_output=True, text=True, check=True).stdout.strip().strip(',')); assert q == s.n, f'faltam quadros: {q} de {s.n}'
        l.unlink(); som.unlink(); [x.unlink() for x in SAIDA.glob(s.nome + '.p*.mp4')]; print(f'{saida.name}: {saida.stat().st_size // 1024} KB', flush=True)
    def js(s, f, *a): return s.p.evaluate('([f,a])=>C[f](...a)', [f, list(a)])
    def cam(s, *a, dy=None):
        if not s.verde: s.js('cam', *a, (22 if s.modo == 'legenda' else 0) if dy is None else dy)
    def tecla(s, c): s.teclas.append((s.n / s.fps, c)); s.js('tecla', c)
    def quadro1(s, alvo, nome, i=1): s.js('img', alvo, f'/__clipe/{nome}/{i:05d}.jpg')
    def toca(s, alvo, nome, de=0, ate=None, em=()):
        """Passa a gravação dentro da tela; toques e teclas dela entram no som e no teclado. em = [(segundo do clipe, função)]"""
        ev = json.loads((CLIPES / f'{nome}.json').read_text(encoding='utf-8')); fs = len(list((CLIPES / nome).glob('*.jpg'))); a, b = int(de * s.fps), min(fs, int((ate or 999) * s.fps)); em = sorted(em, key=lambda x: x[0])
        for i in range(a, b):
            t = i / s.fps
            while em and em[0][0] <= t: em.pop(0)[1]()
            for c in ev['cliques']:
                if t <= c < t + 1 / s.fps: s.cliques.append(s.n / s.fps)
            for c, k in ev['teclas']:
                if t <= c < t + 1 / s.fps: s.tecla(k)
            if s.vale() or i == b - 1: s.quadro1(alvo, nome, i + 1)
            s.quadro()

FX, FY = 210, 440  # meio do celular
def celular(g):
    saf, app = '.safari .cont', '.app .cont'; g.quadro1(saf, 'venda'); g.quadro1(app, 'app'); k = .755 if g.verde else .7
    g.js('cam', '#cf', FX, FY, k * .9, 0, 0 if g.verde or g.modo == 'limpo' else 22); g.js('cam', '#cl', 860, -4000, .2, 0); g.p.evaluate("(()=>{const r=document.querySelector('.dock [data-i=nav]');const j=document.querySelector('.safari');j.style.setProperty('--ox','38%');j.style.setProperty('--oy','93%')})()"); g.pausa(.2)
    g.js('leg', 'Entre no site pelo celular'); g.js('cam', '#cf', FX, FY, k, 900, 0 if g.verde or g.modo == 'limpo' else 22); g.pausa(1.1); g.toque(g.p.locator('.dock [data-i=nav] i'), depois=.05); g.js('cl', '.safari', 'fora', False); g.pausa(.8)
    fim = json.loads((CLIPES / 'venda.json').read_text(encoding='utf-8'))['cliques'][-1]
    g.toca(saf, 'venda', ate=fim + .02, em=[(.6, lambda: g.cam('#cf', FX, 300, 1.0, 1200)), (fim - 2.2, lambda: g.js('leg', 'Escolha o seu plano'))])
    g.js('leg', 'Crie a sua conta'); ok = json.loads((CLIPES / 'conta.json').read_text(encoding='utf-8'))['cliques'][-1]; g.toca(saf, 'conta', ate=ok + .02, em=[(.5, lambda: g.cam('#cf', FX, 520, 1.0, 1000))]); g.cam('#cf', FX, FY, k, 1000)
    g.js('cl', '.st', 'claro', True); g.p.evaluate("document.querySelector('.safari .topo').style.background='#f0f0f0'"); g.toca(saf, 'inicio'); g.js('leg', 'Não precisa baixar nada. Toque em Compartilhar'); g.cam('#cf', FX, 640, 1.0, 1000); g.pausa(1.5)
    g.toque(g.p.locator('#comp'), depois=.05); g.js('cl', '.som', 'on', True); g.js('cl', '#f1', 'on', True); g.pausa(1.0); g.js('leg', 'Adicionar à Tela de Início'); g.pausa(.6); g.toque(g.p.locator('#add'), depois=.1); g.js('cl', '#f1', 'on', False); g.js('cl', '#f2', 'on', True); g.cam('#cf', FX, 490, 1.0, 700); g.pausa(1.2)
    g.toque(g.p.locator('#ok'), depois=.05); g.js('cl', '#f2', 'on', False); g.js('cl', '.som', 'on', False); g.pausa(.4); g.js('cl', '.safari', 'fora', True); g.js('cl', '.st', 'claro', False); g.cam('#cf', FX, 300, .95, 900); g.js('leg', 'Pronto: virou aplicativo'); g.pausa(.6); g.js('cl', '#novo', 'on', True); g.pausa(1.5)
    g.p.evaluate("(()=>{const j=document.querySelector('.app');j.style.setProperty('--ox','16%');j.style.setProperty('--oy','36%')})()"); g.toque(g.p.locator('#novo img'), depois=.05); g.js('cl', '.app', 'fora', False); g.js('cl', '.st', 'claro', True); g.cam('#cf', FX, FY, k, 900); g.pausa(.7)
    c = json.loads((CLIPES / 'app.json').read_text(encoding='utf-8'))['cliques']
    g.toca(app, 'app', em=[(c[0] + .3, lambda: g.js('leg', 'Deslize e escolha')), (c[0] + .5, lambda: g.cam('#cf', FX, 400, .98, 1300)), (c[3] - 1.2, lambda: g.js('leg', 'Tudo no seu bolso')), (c[3] - 1.2, lambda: g.cam('#cf', FX, FY, k, 1300))]); g.fim(.8)

def computador(g):
    larga = g.larg > g.alt; k = .31 if larga else .222; my = 760; app = '.app .cont'; pag = '.pag'; f = .54 if larga else .7; z = .56 if larga else .40; g.quadro1(app, 'app'); g.quadro1(pag, 'pc'); g.js('cl', '.app', 'fora', False); g.js('cl', '.st', 'claro', True); g.p.evaluate("document.querySelector('.app').style.transition='none'")
    if larga: g.js('cl', 'body', 'larga', True)
    d = 0 if g.modo == 'limpo' else 22; g.js('cam', '#cf', FX, FY, f, 0, d); g.js('cam', '#cl', -5200, my, k, 0, d); g.pausa(.2); g.js('leg', 'Quer uma visão mais completa?'); g.pausa(1.9)
    g.js('cam', '#cf', 2400, FY, f, 1100, d); g.js('cam', '#cl', 860, my, k, 1100, d); g.js('leg', 'Continue no computador'); g.pausa(1.6)
    if not g.verde: g.js('cam', '#cl', 860, 640, z * .8, 900, d); g.pausa(.9)
    g.p.evaluate("document.querySelector('.pag').style.opacity=0"); g.toque(g.p.locator('.doca [data-d=nav]'), depois=.05); g.js('cl', '.nav', 'fora', False); g.pausa(.6); g.js('cam', '#cl', 860 if larga else 640, 570 if larga else 640, .48 if larga else z * .85, 900, d); g.p.evaluate("document.querySelector('#url').classList.add('f')"); g.js('leg', 'Digite o endereço'); g.pausa(1)
    for i, c in enumerate('dassh.com.br/talent'): g.tecla(c); g.p.evaluate("c=>{document.querySelector('#url').textContent+=c}", c); g.pausa(.1 + (i * 7 % 5) * .012)
    g.pausa(.3); g.tecla('enter'); g.pausa(.25); g.p.evaluate("(()=>{document.querySelector('#url').classList.remove('f');document.querySelector('#tit').textContent='DASSH Talent';document.querySelector('.pag').style.opacity=1})()"); g.js('leg', 'Entre com a mesma conta')
    e = json.loads((CLIPES / 'pc.json').read_text(encoding='utf-8')); ent = [t for t, c in e['teclas'] if c == 'enter'][0]
    g.toca(pag, 'pc', em=[(.3, lambda: g.js('cam', '#cl', 860 if larga else 1090, 610 if larga else 840, .5 if larga else z * .87, 1000, d)), (ent + .4, lambda: g.js('leg', 'Todas as vagas numa tela só')), (ent + .5, lambda: g.js('cam', '#cl', 860, 480, .6 if larga else .262, 1300, d))])
    g.toca(pag, 'pc2', em=[(1.6, lambda: None if larga else g.js('cam', '#cl', 1050, 420, .42, 1500, d))])
    g.js('cam', '#cl', 860, my, k, 1200, d); g.js('leg', 'DASSH Talent'); g.fim(2.2)


def rota(r):
    u = r.request.url.split('?')[0]
    if '/__clipe/' in u: return r.fulfill(body=(CLIPES / u.split('/__clipe/')[1]).read_bytes(), content_type='image/jpeg')
    if u.endswith('/__cena'): return r.fulfill(body=(AQUI / 'cenas.html').read_bytes(), content_type='text/html; charset=utf-8')
    return v.local(r)

def navegador(pw, l, a, dpr): return pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--force-color-profile=srgb', f'--force-device-scale-factor={dpr}', f'--window-size={l},{a}', '--hide-scrollbars'])
if __name__ == '__main__':
    CLIPES.mkdir(parents=True, exist_ok=True)
    with v.sync_playwright() as pw:
        if ARG[1] == 'clipes':
            for n in ARG[2:] or CLIP:
                f, alt = CLIP[n]; v.CEL = not n.startswith('pc'); v.L, v.A, v.DPR = (393, alt, 3) if v.CEL else (1440, 810, 4 / 3); v.W, v.H = (1178, alt * 3 // 2 * 2) if v.CEL else (1920, 1080); v.real = navegador(pw, v.L, v.A, v.DPR); f(); v.real.close()
        else:
            nome, modo = ARG[1:3]; larga = 'horizontal' in ARG; l, a, dpr, W, H = (960, 540, 2, 1920, 1080) if larga else (390, 693, 1080 / 390, 1080, 1920); v.real = navegador(pw, l, a, dpr); p = v.real.new_context(no_viewport=True); p.clock.install(); p = p.new_page(); p.route('**/*', rota); p.goto('https://dassh.com.br/__cena'); p.wait_for_timeout(800)
            gravador.DEDO = gravador.DEDO.replace("'46px'", "'34px'").replace("'-23px'", "'-17px'").replace("x-23", "x-17").replace("y-23", "y-17")
            g = Cena(p, f'{nome}-{modo}' + ('-horizontal' if larga else ''), W, H, modo)
            if 'rascunho' in ARG: g.passo = 36
            for x in ARG:
                if x.replace(':', '').isdigit() and ':' in x: g.faixa = tuple(map(int, x.split(':')))
            try: dict(celular=celular, computador=computador)[nome](g)
            except Acabou: g.fim(0)
            v.real.close()
