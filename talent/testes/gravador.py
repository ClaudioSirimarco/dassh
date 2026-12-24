"""Grava o app de verdade em vídeo: dedo na tela, efeito no toque e som de clique. Só dados fictícios; nada sai da máquina.
Uso (em videos.py): g = Gravador(page, pasta, nome); g.toque(loc); g.arrasta(x0, y0, x1, y1, seg); g.fim()"""
import array, base64, math, pathlib, random, shutil, subprocess, time, wave

# O ponteiro fica fora do app (camada própria, sem receber toque): o que se vê embaixo é a tela real.
DEDO = """(()=>{if(window.__dedo)return;const E=(t,s)=>{const e=document.createElement(t);Object.assign(e.style,s);return e};
const c=E('div',{position:'fixed',inset:'0',width:'auto',height:'auto',margin:'0',padding:'0',border:'0',background:'transparent',pointerEvents:'none',overflow:'hidden',maxWidth:'none',maxHeight:'none',zIndex:2147483647});c.setAttribute('popover','manual');c.setAttribute('aria-hidden','true');
const d=E('div',{position:'absolute',left:'0',top:'0',width:'46px',height:'46px',marginLeft:'-23px',marginTop:'-23px',borderRadius:'50%',background:'rgba(20,20,20,.30)',border:'3px solid rgba(255,255,255,.95)',boxShadow:'0 3px 14px rgba(0,0,0,.35)',boxSizing:'border-box',opacity:'0',transition:'opacity .25s, scale .14s, background .14s',willChange:'transform'});c.append(d);
let x=innerWidth/2,y=innerHeight*.8;const por=()=>{d.style.translate=`${x}px ${y}px`};
const subir=()=>{if(!c.isConnected)document.documentElement.append(c);try{if(c.matches(':popover-open'))c.hidePopover();c.showPopover()}catch(e){}};
window.__dedo={subir,mostra(v){subir();por();d.style.opacity=v?'1':'0'},
 ir(nx,ny,ms){subir();por();d.style.opacity='1';const ox=x,oy=y,t0=performance.now();return new Promise(r=>{const f=t=>{const k=Math.min(1,Math.max(0,(t-t0)/ms)),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;x=ox+(nx-ox)*e;y=oy+(ny-oy)*e;por();k<1?requestAnimationFrame(f):r()};requestAnimationFrame(f)})},
 em(nx,ny){x=nx;y=ny;por()},
 aperta(v){d.style.scale=v?'.76':'1';d.style.background=v?'rgba(140,220,50,.55)':'rgba(20,20,20,.30)'},
 onda(){for(const [a,b,o] of [[1,2.6,0],[1,1.9,90]]){const w=E('div',{position:'absolute',left:x-23+'px',top:y-23+'px',width:'46px',height:'46px',boxSizing:'border-box',borderRadius:'50%',border:'4px solid #9be22d',opacity:'0'});c.prepend(w);w.animate([{transform:`scale(${a})`,opacity:.95},{transform:`scale(${b})`,opacity:0}],{duration:560,delay:o,easing:'ease-out'}).onfinish=()=>w.remove()}}};
const ini=()=>subir();document.documentElement?ini():addEventListener('DOMContentLoaded',ini)})()"""


# Uma passada das animações: todas ficam paradas e andam só o tempo de um quadro. Transição nova entra no quadro seguinte.
PASSO = """dt=>{const m=window.__an||(window.__an=new WeakMap());for(const a of document.getAnimations()){if(a.playState==='finished'||a.playState==='idle')continue;const f=a.effect?.getComputedTiming().endTime??0;
let t=m.has(a)?m.get(a)+dt:(+a.currentTime||0);if(isFinite(f)&&t>=f){m.delete(a);try{a.finish()}catch{a.cancel()}continue}m.set(a,t);a.pause();a.currentTime=t}}"""


def _toque(taxa, rnd):
    r = []
    for i in range(int(taxa * .07)):
        t = i / taxa; v = .55 * math.sin(2 * math.pi * (1500 * t - 5200 * t * t)) * math.exp(-t * 95) + .35 * rnd.uniform(-1, 1) * math.exp(-t * 650); r.append(max(-1, min(1, v * min(1, t * 4000))) * 19000)
    return r
def _tecla(taxa, rnd):
    f, g, r = rnd.uniform(160, 230), rnd.uniform(.75, 1), []
    for i in range(int(taxa * .06)):
        t = i / taxa; u = max(0, t - .028); v = .5 * math.sin(2 * math.pi * f * t) * math.exp(-t * 90) + .5 * rnd.uniform(-1, 1) * math.exp(-t * 420) + (.22 * rnd.uniform(-1, 1) * math.exp(-u * 520) if u else 0); r.append(v * g * min(1, t * 6000) * 17000)
    return r
def trilha(caminho, total, cliques, teclas, taxa=48000):
    """Toques e teclas gerados aqui (sem arquivo de terceiros), cada um no instante certo."""
    rnd = random.Random(5); a = [0.0] * int(total * taxa)
    for lista, faz in ((cliques, _toque), (teclas, _tecla)):
        for q in lista:
            o = int(q * taxa)
            for i, v in enumerate(faz(taxa, rnd)):
                if o + i < len(a): a[o + i] += v
    with wave.open(str(caminho), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(taxa); w.writeframes(array.array('h', (int(max(-32000, min(32000, v))) for v in a)).tobytes())


class Gravador:
    """O relógio do app só anda quando um quadro é gravado: a duração e a fluidez não dependem da velocidade do PC. A página precisa de page.clock.install() antes de abrir."""
    def __init__(s, page, pasta, nome, larg=1080, alt=1920, fps=30):
        s.p, s.nome, s.larg, s.alt, s.fps = page, nome, larg, alt, fps; s.saida = pathlib.Path(pasta); s.n, s.cliques, s.teclas, s.antes = 0, [], [], None; s.cdp = page.context.new_cdp_session(page); s.t0 = time.time(); s.dev = 0.0
        s.mudo = s.saida / ('_' + nome + '.mp4'); page.clock.pause_at(page.evaluate('(Date.now()+50)/1000')); page.evaluate(DEDO)
        s.ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(fps), '-i', '-', '-vf', f'scale={larg}:{alt}:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', str(s.mudo)], stdin=subprocess.PIPE)

    def quadro(s):
        if s.antes: s.antes()
        s.dev += 1000 / s.fps; ms = int(s.dev); s.dev -= ms
        s.p.clock.run_for(ms); s.p.evaluate(PASSO, 1000 / s.fps)
        s.ff.stdin.write(base64.b64decode(s.cdp.send('Page.captureScreenshot', dict(format='jpeg', quality=94, optimizeForSpeed=True))['data'])); s.n += 1

    def pausa(s, seg):
        for _ in range(max(1, round(seg * s.fps))): s.quadro()
    def ate(s, loc, limite=10):
        """Espera algo aparecer, gravando: o app só chega lá se o relógio dele andar."""
        loc = s.p.locator(loc).first if isinstance(loc, str) else loc.first
        for _ in range(limite * s.fps):
            if loc.is_visible(): return loc
            s.quadro()
        raise AssertionError(f'não apareceu: {loc}')
    def _centro(s, loc):
        s.ate(loc); loc.scroll_into_view_if_needed(); c = loc.bounding_box(); return c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
    def _some(s, seg):  # o dedo sai de cena para não cobrir o texto
        a = min(.3, seg); s.pausa(a); s.p.evaluate('window.__dedo&&__dedo.mostra(false)')
        if seg > a: s.pausa(seg - a)
    def clique(s): s.cliques.append(s.n / s.fps); s.p.evaluate('__dedo.onda()')

    def toque(s, loc, antes=.25, depois=.9, ir=.55, xy=None):
        x, y = xy or s._centro(loc); s.p.evaluate(DEDO); s.p.evaluate('([x,y,m])=>{__dedo.ir(x,y,m)}', [x, y, ir * 1000]); s.pausa(ir + antes)
        s.p.evaluate('__dedo.aperta(true)'); s.p.mouse.move(x, y); s.pausa(.09); s.clique(); s.p.mouse.down(); s.p.mouse.up()
        s.pausa(.12); s.p.evaluate('window.__dedo&&(__dedo.aperta(false),__dedo.subir())'); s._some(depois)

    def arrasta(s, x0, y0, x1, y1, seg=1.8, segura=.5, depois=1.0):
        """Arrastar de verdade: o app recebe os mesmos movimentos que receberia de um dedo."""
        s.p.evaluate('([x,y,m])=>{__dedo.ir(x,y,m)}', [x0, y0, 500]); s.pausa(.65); s.p.evaluate('__dedo.aperta(true)'); s.p.mouse.move(x0, y0); s.clique(); s.p.mouse.down(); n = round(seg * s.fps)
        for i in range(1, n + 1):
            k = i / n; e = k * k * (3 - 2 * k); x, y = x0 + (x1 - x0) * e, y0 + (y1 - y0) * e; s.p.mouse.move(x, y); s.p.evaluate('([x,y])=>__dedo.em(x,y)', [x, y]); s.quadro()
        s.pausa(segura); s.p.mouse.up(); s.p.evaluate('window.__dedo&&__dedo.aperta(false)'); s._some(depois)

    def rola(s, dy, seg=1.2, sel=None):
        o = s.p.evaluate('q=>(q?document.querySelector(q):document.scrollingElement).scrollTop', sel); n = round(seg * s.fps)
        for i in range(1, n + 1):
            k = i / n; s.p.evaluate("([y,q])=>(q?document.querySelector(q):document.scrollingElement).scrollTo({top:y,behavior:'instant'})", [o + dy * k * k * (3 - 2 * k), sel]); s.quadro()
        s.pausa(.35)

    def digita(s, loc, texto, ritmo=70):
        s.toque(loc, depois=.15); s.p.evaluate('__dedo.mostra(false)')  # o dedo não cobre o que está sendo escrito
        for c in texto: s.teclas.append((s.n / s.fps, c)); loc.press_sequentially(c); s.pausa(ritmo / 1000)
        s.pausa(.4)

    def fim(s, sobra=.8):
        s.pausa(sobra); s.ff.stdin.close(); assert s.ff.wait(60) == 0; s.p.clock.resume(); total = s.n / s.fps; som = s.saida / ('_' + s.nome + '.wav'); trilha(som, total, s.cliques, [t for t, _ in s.teclas]); saida = s.saida / (s.nome + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(s.mudo), '-i', str(som), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(saida)], check=True); cl = s.cliques
        s.mudo.unlink(); som.unlink(); print(f'{s.nome}: {total:.1f}s, {s.n} quadros, {len(cl)} toques, {saida.stat().st_size // 1024} KB, gravado em {time.time() - s.t0:.0f}s', flush=True)
