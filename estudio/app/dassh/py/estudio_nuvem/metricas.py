"""Métricas do YouTube por canal (tabelas no estudio.db) e o COLETOR que as atualiza.

Coleta (sem IA, agendada pelo Instalador):
  - a cada 30 min: Data API (inscritos, views totais, nº de vídeos, views/likes/comentários por vídeo) -> "tempo real";
  - a cada 6 h: Analytics API (views e minutos por dia, inscritos ganhos/perdidos, retenção, origem do tráfego,
    países, top vídeos), se o canal tiver o token de métricas (config/token_analytics.json).
Os tokens são lidos só pelo código (nunca exibidos). Quando renovados, são regravados no mesmo arquivo.
"""
from __future__ import annotations

import json
import traceback
from datetime import date, datetime, timedelta
from pathlib import Path

from . import banco, pipeline

ESQUEMA = """
CREATE TABLE IF NOT EXISTS met_snapshot (
  canal_id TEXT NOT NULL, quando TEXT NOT NULL, inscritos INTEGER, views INTEGER, videos INTEGER,
  titulo_canal TEXT, PRIMARY KEY (canal_id, quando));
CREATE TABLE IF NOT EXISTS met_dia (
  canal_id TEXT NOT NULL, dia TEXT NOT NULL, views INTEGER, minutos REAL, inscritos_ganhos INTEGER,
  inscritos_perdidos INTEGER, duracao_media_s REAL, pct_assistido REAL, likes INTEGER, compartilhamentos INTEGER,
  PRIMARY KEY (canal_id, dia));
CREATE TABLE IF NOT EXISTS met_video (
  canal_id TEXT NOT NULL, video_id TEXT NOT NULL, quando TEXT NOT NULL, titulo TEXT, publicado_em TEXT,
  duracao_s INTEGER, privacidade TEXT, views INTEGER, likes INTEGER, comentarios INTEGER,
  PRIMARY KEY (canal_id, video_id, quando));
CREATE TABLE IF NOT EXISTS met_recorte (
  canal_id TEXT NOT NULL, tipo TEXT NOT NULL, chave TEXT NOT NULL, quando TEXT NOT NULL, views INTEGER, minutos REAL,
  PRIMARY KEY (canal_id, tipo, chave));
CREATE TABLE IF NOT EXISTS met_coleta (
  canal_id TEXT NOT NULL, tipo TEXT NOT NULL, quando TEXT NOT NULL, ok INTEGER, detalhe TEXT,
  PRIMARY KEY (canal_id, tipo));
CREATE TABLE IF NOT EXISTS met_dia_tipo (
  canal_id TEXT NOT NULL, dia TEXT NOT NULL, tipo TEXT NOT NULL, views INTEGER, minutos REAL,
  PRIMARY KEY (canal_id, dia, tipo));
CREATE TABLE IF NOT EXISTS met_video_an (
  canal_id TEXT NOT NULL, video_id TEXT NOT NULL, periodo TEXT NOT NULL, quando TEXT NOT NULL, views INTEGER, minutos REAL,
  dur_media_s REAL, pct_assistido REAL, inscritos INTEGER, likes INTEGER, compart INTEGER,
  PRIMARY KEY (canal_id, video_id, periodo));
CREATE INDEX IF NOT EXISTS ix_video_canal ON met_video(canal_id, video_id, quando);
"""
ESC_DATA = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"]
ESC_ANALYTICS = ["https://www.googleapis.com/auth/yt-analytics.readonly"]
INTERVALO_ANALYTICS_H = 6


def iniciar() -> None:
    with banco.conexao() as con:
        con.executescript(ESQUEMA)


# ------------------------------------------------------------------ leitura (usada pela análise e pela API)
def ultima_coleta(canal_id: str) -> dict:
    with banco.conexao() as con:
        return {r["tipo"]: {"quando": r["quando"], "ok": bool(r["ok"]), "detalhe": r["detalhe"]}
                for r in con.execute("SELECT * FROM met_coleta WHERE canal_id=?", (canal_id,))}


def snapshots(canal_id: str, desde: str) -> list[dict]:
    with banco.conexao() as con:
        return [dict(r) for r in con.execute(
            "SELECT quando, inscritos, views, videos FROM met_snapshot WHERE canal_id=? AND quando>=? ORDER BY quando",
            (canal_id, desde))]


def ultimo_snapshot(canal_id: str) -> dict | None:
    with banco.conexao() as con:
        r = con.execute("SELECT * FROM met_snapshot WHERE canal_id=? ORDER BY quando DESC LIMIT 1", (canal_id,)).fetchone()
    return dict(r) if r else None


def dias(canal_id: str, desde: str) -> list[dict]:
    with banco.conexao() as con:
        return [dict(r) for r in con.execute("SELECT * FROM met_dia WHERE canal_id=? AND dia>=? ORDER BY dia", (canal_id, desde))]


def soma_minutos(canal_id: str, desde: str) -> float | None:
    with banco.conexao() as con:
        r = con.execute("SELECT SUM(minutos) s, COUNT(*) n FROM met_dia WHERE canal_id=? AND dia>=?", (canal_id, desde)).fetchone()
    return r["s"] if r and r["n"] else None


def tem_tipos(canal_id: str) -> bool:
    """True se já há dados separados por tipo de conteúdo (Shorts x vídeos longos x lives)."""
    iniciar()
    with banco.conexao() as con:
        return bool(con.execute("SELECT 1 FROM met_dia_tipo WHERE canal_id=? LIMIT 1", (canal_id,)).fetchone())


def minutos_qualificados(canal_id: str, desde: str) -> float | None:
    """Minutos que contam para o YPP: só vídeos longos (videoOnDemand) e lives (liveStream). Shorts, posts e não classificados ficam de fora."""
    with banco.conexao() as con:
        r = con.execute("SELECT SUM(minutos) s, COUNT(*) n FROM met_dia_tipo WHERE canal_id=? AND dia>=? AND LOWER(tipo) IN ('videoondemand','livestream')",
                        (canal_id, desde)).fetchone()
    return (r["s"] or 0.0) if r and r["n"] else None


def views_shorts(canal_id: str, desde: str) -> int | None:
    with banco.conexao() as con:
        r = con.execute("SELECT SUM(views) s, COUNT(*) n FROM met_dia_tipo WHERE canal_id=? AND dia>=? AND LOWER(tipo)='shorts'",
                        (canal_id, desde)).fetchone()
    return int(r["s"] or 0) if r and r["n"] else 0


def dias_tipo(canal_id: str, desde: str) -> list[dict]:
    with banco.conexao() as con:
        return [dict(r) for r in con.execute("SELECT dia, tipo, views, minutos FROM met_dia_tipo WHERE canal_id=? AND dia>=? ORDER BY dia",
                                             (canal_id, desde))]


def videos_atuais(canal_id: str) -> list[dict]:
    """Último registro de cada vídeo + views do registro de ~24 h atrás (para velocidade)."""
    with banco.conexao() as con:
        atual = [dict(r) for r in con.execute(
            "SELECT v.* FROM met_video v JOIN (SELECT video_id, MAX(quando) q FROM met_video WHERE canal_id=? GROUP BY video_id) u "
            "ON v.video_id=u.video_id AND v.quando=u.q WHERE v.canal_id=?", (canal_id, canal_id))]
        corte = (datetime.now() - timedelta(hours=24)).isoformat(timespec="seconds")
        antes = {r["video_id"]: r["views"] for r in con.execute(
            "SELECT v.video_id, v.views FROM met_video v JOIN (SELECT video_id, MAX(quando) q FROM met_video "
            "WHERE canal_id=? AND quando<=? GROUP BY video_id) u ON v.video_id=u.video_id AND v.quando=u.q WHERE v.canal_id=?",
            (canal_id, corte, canal_id))}
    for v in atual:
        v["views_24h"] = (v["views"] or 0) - antes[v["video_id"]] if v["video_id"] in antes else None
    return sorted(atual, key=lambda v: v.get("publicado_em") or "", reverse=True)


def _views_em(con, canal_id: str, corte: str, tolerancia_h: int = 0) -> dict:
    """Views de cada vídeo no último registro até `corte` (para calcular quanto cada um ganhou no período).
    Com `tolerancia_h`, quem ainda não tem registro tão antigo usa o mais antigo até `corte`+tolerância (aproximação)."""
    q = ("SELECT v.video_id, v.views FROM met_video v JOIN (SELECT video_id, %s(quando) q FROM met_video "
         "WHERE canal_id=? AND quando%s? GROUP BY video_id) u ON v.video_id=u.video_id AND v.quando=u.q WHERE v.canal_id=?")
    r = {x["video_id"]: x["views"] for x in con.execute(q % ("MAX", "<="), (canal_id, corte, canal_id))}
    if tolerancia_h:
        lim = (datetime.fromisoformat(corte) + timedelta(hours=tolerancia_h)).isoformat(timespec="seconds")
        for x in con.execute(q % ("MIN", "<="), (canal_id, lim, canal_id)):
            r.setdefault(x["video_id"], x["views"])
    return r


def desempenho(canal_id: str) -> list[dict]:
    """Todos os vídeos do canal com views, horas assistidas, retenção e ganho recente (base da tela Desempenho)."""
    iniciar()
    agora = datetime.now()
    c24, c7 = (agora - timedelta(hours=24)).isoformat(timespec="seconds"), (agora - timedelta(days=7)).isoformat(timespec="seconds")
    with banco.conexao() as con:
        an = {(r["video_id"], r["periodo"]): dict(r) for r in con.execute("SELECT * FROM met_video_an WHERE canal_id=?", (canal_id,))}
        a24, a7 = _views_em(con, canal_id, c24), _views_em(con, canal_id, c7, 30)
    saida = []
    for v in videos_atuais(canal_id):
        vid = v["video_id"]
        try:
            pub = datetime.fromisoformat((v.get("publicado_em") or "").replace("Z", "+00:00")).replace(tzinfo=None)
            horas_no_ar = max(1.0, (datetime.utcnow() - pub).total_seconds() / 3600)
            novo24, novo7 = pub > datetime.utcnow() - timedelta(hours=24), pub > datetime.utcnow() - timedelta(days=7)
        except ValueError:
            horas_no_ar, novo24, novo7 = None, False, False
        views = v["views"] or 0
        t, m = an.get((vid, "total")), an.get((vid, "28d"))
        d24 = views - a24[vid] if vid in a24 else (views if novo24 else None)
        d7 = views - a7[vid] if vid in a7 else (views if novo7 else None)
        saida.append({
            "video_id": vid, "titulo": v.get("titulo"), "publicado_em": v.get("publicado_em"), "quando": v.get("quando"), "duracao_s": v.get("duracao_s"),
            "tipo": "short" if (v.get("duracao_s") or 0) <= 180 else "longo", "privacidade": v.get("privacidade"),
            "views": views, "likes": v.get("likes"), "comentarios": v.get("comentarios"), "v24h": d24, "v7d": d7,
            "horas": round(t["minutos"] / 60, 2) if t else None, "retencao": round(t["pct_assistido"], 1) if t else None,
            "dur_media_s": round(t["dur_media_s"]) if t else None, "inscritos": t["inscritos"] if t else None,
            "compart": t["compart"] if t else None,
            "v28d": m["views"] if m else None, "horas28d": round(m["minutos"] / 60, 2) if m else None,
            "vph": round(views / horas_no_ar, 2) if horas_no_ar else None,
        })
    return saida


def recortes(canal_id: str, tipo: str) -> list[dict]:
    with banco.conexao() as con:
        return [dict(r) for r in con.execute("SELECT chave, views, minutos, quando FROM met_recorte WHERE canal_id=? AND tipo=? "
                                             "ORDER BY minutos DESC", (canal_id, tipo))]


# ------------------------------------------------------------------ coleta
def _cred(arq: Path, escopos: list[str]):
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from . import cofre_arquivo
    cred = cofre_arquivo.credenciais_google(arq, escopos)   # S-02: token cifrado no disco
    if cred.expired and cred.refresh_token:
        cred.refresh(Request())
        from .conectores import gravar_atomico   # B-15: gravação atômica, sem token truncado
        gravar_atomico(arq, cred.to_json())
    if not cred.valid:
        raise RuntimeError("autorização vencida: renove no canal (upload_youtube.py autorizar / estudio.py autorizar-metricas)")
    return cred


def _iso_dur(s: str) -> int:
    import re
    m = re.match(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", s or "")
    if not m:
        return 0
    d, h, mi, se = (int(x or 0) for x in m.groups())
    return d * 86400 + h * 3600 + mi * 60 + se


def _msg_erro(e: Exception) -> str:
    """Texto claro para o erro mais comum: autorização do Google vencida ou revogada."""
    if "invalid_grant" in str(e):
        return ("a autorização do YouTube deste canal expirou ou foi revogada: reconecte em Conexões › Conectar YouTube "
                "(no navegador do PC, http://127.0.0.1:8780)")
    return f"{type(e).__name__}: {e}"


def _registrar_coleta(canal_id: str, tipo: str, ok: bool, detalhe: str) -> None:
    with banco.conexao() as con:
        con.execute("INSERT INTO met_coleta (canal_id,tipo,quando,ok,detalhe) VALUES (?,?,?,?,?) ON CONFLICT(canal_id,tipo) DO UPDATE SET "
                    "quando=excluded.quando, ok=excluded.ok, detalhe=excluded.detalhe",
                    (canal_id, tipo, banco.agora(), int(ok), detalhe[:500]))


def coletar_data(c: dict) -> str:
    from googleapiclient.discovery import build
    arq = pipeline.pasta_canal(c) / "config" / "token.json"
    if not arq.exists():
        raise RuntimeError("canal sem autorização do YouTube (config/token.json)")
    yt = build("youtube", "v3", credentials=_cred(arq, ESC_DATA), cache_discovery=False)
    ch = yt.channels().list(part="statistics,snippet,contentDetails", mine=True).execute()["items"][0]
    st, agora = ch["statistics"], banco.agora()
    uploads = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    ids, token = [], None
    while True:
        r = yt.playlistItems().list(part="contentDetails", playlistId=uploads, maxResults=50, pageToken=token).execute()
        ids += [i["contentDetails"]["videoId"] for i in r.get("items", [])]
        token = r.get("nextPageToken")
        if not token or len(ids) >= 500:
            break
    linhas = []
    for i in range(0, len(ids), 50):
        for v in yt.videos().list(part="statistics,snippet,contentDetails,status", id=",".join(ids[i:i + 50])).execute().get("items", []):
            s = v.get("statistics", {})
            linhas.append((c["id"], v["id"], agora, v["snippet"]["title"], v["snippet"].get("publishedAt"),
                           _iso_dur(v["contentDetails"].get("duration")), v.get("status", {}).get("privacyStatus"),
                           int(s.get("viewCount", 0)), int(s.get("likeCount", 0)), int(s.get("commentCount", 0))))
    with banco.conexao() as con:
        con.execute("INSERT OR REPLACE INTO met_snapshot (canal_id,quando,inscritos,views,videos,titulo_canal) VALUES (?,?,?,?,?,?)",
                    (c["id"], agora, int(st.get("subscriberCount", 0)), int(st.get("viewCount", 0)),
                     int(st.get("videoCount", 0)), ch["snippet"]["title"]))
        con.executemany("INSERT OR REPLACE INTO met_video (canal_id,video_id,quando,titulo,publicado_em,duracao_s,privacidade,views,likes,comentarios) VALUES (?,?,?,?,?,?,?,?,?,?)", linhas)
        # guarda 1 registro por vídeo por hora nas últimas 48 h e 1 por dia antes disso (o banco não cresce sem fim)
        con.execute("DELETE FROM met_video WHERE canal_id=? AND quando < ? AND quando NOT IN ("   # B-13: guarda o 1º registro de cada dia
                    "SELECT MIN(quando) FROM met_video WHERE canal_id=? GROUP BY video_id, substr(quando,1,10))",
                    (c["id"], (datetime.now() - timedelta(days=2)).isoformat(timespec="seconds"), c["id"]))
    return f"{st.get('subscriberCount')} inscritos, {len(linhas)} vídeos"


def coletar_analytics(c: dict) -> str:
    from googleapiclient.discovery import build
    arq = pipeline.pasta_canal(c) / "config" / "token_analytics.json"
    if not arq.exists():
        raise RuntimeError("métricas detalhadas não autorizadas (rode estudio.py autorizar-metricas " + c["id"] + ")")
    ya = build("youtubeAnalytics", "v2", credentials=_cred(arq, ESC_ANALYTICS), cache_discovery=False)
    fim = date.today().isoformat()
    ini = (date.today() - timedelta(days=400)).isoformat()
    r = ya.reports().query(ids="channel==MINE", startDate=ini, endDate=fim, dimensions="day",
                           metrics="views,estimatedMinutesWatched,subscribersGained,subscribersLost,averageViewDuration,"
                                   "averageViewPercentage,likes,shares").execute()
    linhas = [(c["id"], d[0], int(d[1]), float(d[2]), int(d[3]), int(d[4]), float(d[5]), float(d[6]), int(d[7]), int(d[8]))
              for d in r.get("rows", [])]
    tipos = []
    try:  # separa Shorts x vídeos longos x lives (Shorts NÃO contam como horas do YPP)
        qt = ya.reports().query(ids="channel==MINE", startDate=ini, endDate=fim, dimensions="day,creatorContentType",
                                metrics="views,estimatedMinutesWatched").execute()
        tipos = [(c["id"], d[0], str(d[1]), int(d[2]), float(d[3])) for d in qt.get("rows", [])]
    except Exception:  # noqa: BLE001  sem o recorte por tipo a análise avisa que é estimativa
        pass
    agora = banco.agora()
    ini28 = (date.today() - timedelta(days=28)).isoformat()
    rec = []
    for tipo, dim, extra in (("trafego", "insightTrafficSourceType", {}), ("pais", "country", {"maxResults": 10, "sort": "-views"}),
                             ("aparelho", "deviceType", {}),
                             ("video", "video", {"maxResults": 25, "sort": "-estimatedMinutesWatched"})):
        try:
            q = ya.reports().query(ids="channel==MINE", startDate=ini28, endDate=fim, dimensions=dim,
                                   metrics="views,estimatedMinutesWatched", **extra).execute()
            rec += [(c["id"], tipo, str(x[0]), agora, int(x[1]), float(x[2])) for x in q.get("rows", [])]
        except Exception:  # noqa: BLE001  um recorte indisponível não derruba os outros
            pass
    van = {}   # métricas POR VÍDEO (Analytics): total e últimos 28 dias; o YouTube entrega no máx. 200 por consulta
    for periodo, de in (("total", "2015-01-01"), ("28d", ini28)):
        for ordem in ("-views", "-estimatedMinutesWatched"):
            try:
                q = ya.reports().query(ids="channel==MINE", startDate=de, endDate=fim, dimensions="video", sort=ordem, maxResults=200,
                                       metrics="views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,"
                                               "subscribersGained,likes,shares").execute()
                for x in q.get("rows", []):
                    van[(x[0], periodo)] = (c["id"], x[0], periodo, agora, int(x[1]), float(x[2]), float(x[3]), float(x[4]),
                                            int(x[5]), int(x[6]), int(x[7]))
            except Exception:  # noqa: BLE001  sem o recorte por vídeo o resto da coleta continua
                pass
    with banco.conexao() as con:
        if van:
            con.execute("DELETE FROM met_video_an WHERE canal_id=?", (c["id"],))
            con.executemany("INSERT OR REPLACE INTO met_video_an (canal_id,video_id,periodo,quando,views,minutos,dur_media_s,pct_assistido,inscritos,likes,compart) VALUES (?,?,?,?,?,?,?,?,?,?,?)", list(van.values()))
        con.executemany("INSERT OR REPLACE INTO met_dia (canal_id,dia,views,minutos,inscritos_ganhos,inscritos_perdidos,duracao_media_s,pct_assistido,likes,compartilhamentos) VALUES (?,?,?,?,?,?,?,?,?,?)", linhas)
        if tipos:
            con.execute("DELETE FROM met_dia_tipo WHERE canal_id=?", (c["id"],))
            con.executemany("INSERT OR REPLACE INTO met_dia_tipo (canal_id,dia,tipo,views,minutos) VALUES (?,?,?,?,?)", tipos)
        if rec:   # B-17: só substitui os recortes quando a coleta trouxe algum
            con.execute("DELETE FROM met_recorte WHERE canal_id=?", (c["id"],))
            con.executemany("INSERT OR REPLACE INTO met_recorte (canal_id,tipo,chave,quando,views,minutos) VALUES (?,?,?,?,?,?)", rec)
    return f"{len(linhas)} dias, {len(rec)} recortes, {len(tipos)} por tipo, {len(van)} por vídeo"


def coletar(canais: list[dict] | None = None, forcar_analytics: bool = False) -> list[dict]:
    iniciar()
    saida = []
    for c in canais or banco.listar_canais():
        res = {"canal": c["id"]}
        for tipo, fn in (("data", coletar_data), ("analytics", coletar_analytics)):
            if tipo == "analytics" and not forcar_analytics:
                ult = ultima_coleta(c["id"]).get("analytics")
                if ult and ult["ok"] and datetime.fromisoformat(ult["quando"]) > datetime.now() - timedelta(hours=INTERVALO_ANALYTICS_H):
                    res[tipo] = "em dia"
                    continue
            try:
                det = fn(c)
                _registrar_coleta(c["id"], tipo, True, det)
                res[tipo] = det
            except Exception as e:  # noqa: BLE001
                _registrar_coleta(c["id"], tipo, False, _msg_erro(e))
                res[tipo] = f"erro: {_msg_erro(e)}"
                if "HttpError" in type(e).__name__:
                    res[tipo + "_trace"] = traceback.format_exc(limit=2)[-400:]
        _batimento(c, res)
        saida.append(res)
    return saida


def _batimento(c: dict, res: dict) -> None:
    """Grava logs/batimentos/coletor.json no canal (aparece na Saúde e no Fluxo)."""
    pasta = pipeline.pasta_canal(c) / "logs" / "batimentos"
    if not pasta.exists():
        return
    erro_data = str(res.get("data", "")).startswith("erro")
    sem_token = "sem autorização" in str(res.get("data", ""))
    status = "alerta" if sem_token else ("erro" if erro_data else ("alerta" if str(res.get("analytics", "")).startswith("erro") else "ok"))
    dados = {"agente": "coletor", "status": status, "quando": banco.agora(),
             "resumo": f"Data: {res.get('data')} | Analytics: {res.get('analytics')}"[:400]}
    (pasta / "coletor.json").write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")


def autorizar_metricas(c: dict) -> str:
    """Fluxo OAuth no navegador do PC para o escopo de Analytics deste canal (feito pelo proprietário)."""
    from google_auth_oauthlib.flow import InstalledAppFlow
    pasta = pipeline.pasta_canal(c)
    segredo = pasta / "config" / "client_secret.json"
    if not segredo.exists():
        segredo = pipeline.RAIZ_PROJETO / "config" / "client_secret.json"
    flow = InstalledAppFlow.from_client_secrets_file(str(segredo), ESC_ANALYTICS)
    cred = flow.run_local_server(port=0, prompt="consent", access_type="offline",
                                 authorization_prompt_message="Abra este link para autorizar as métricas: {url}",
                                 success_message="Métricas autorizadas! Pode fechar esta aba.")
    from . import cofre_arquivo
    cofre_arquivo.gravar(pasta / "config" / "token_analytics.json", cred.to_json())
    return "ok"
