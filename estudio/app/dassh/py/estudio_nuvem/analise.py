"""Motor de análise do Estúdio: AGORA (tempo real), PASSADO (o que funcionou), FUTURO (projeções) e MONETIZAÇÃO.

Tudo é calculado a partir das métricas coletadas + metadados dos pacotes (tema, nicho, duração, frequência).
Projeções são tendências lineares dos últimos 28 dias (com faixa pessimista/otimista): servem para orientar, não prometer.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from statistics import median

import yaml

from . import banco, metricas, pipeline

DIAS_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]
AMOSTRA_MINIMA_DESEMPENHO = 3
IDADE_MAXIMA_METRICA_HORAS = 48


def regras() -> dict:
    """Regras públicas do YouTube: a cópia do Analista (dados/) tem prioridade sobre a que vem com o Estúdio."""
    for arq in (banco.DADOS / "regras_youtube.yaml", banco.RAIZ_ESTUDIO / "regras_youtube.yaml"):
        if arq.exists():
            try:
                r = yaml.safe_load(arq.read_text(encoding="utf-8")) or {}
                r["_arquivo"] = arq.name if arq.parent == banco.DADOS else "padrão"
                return r
            except yaml.YAMLError:
                continue
    return {}


def _regressao(ys: list[float]) -> tuple[float, float]:
    """Inclinação e intercepto (mínimos quadrados) de uma série diária."""
    n = len(ys)
    if n < 2:
        return 0.0, (ys[0] if ys else 0.0)
    xs = range(n)
    mx, my = (n - 1) / 2, sum(ys) / n
    den = sum((x - mx) ** 2 for x in xs) or 1
    a = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / den
    return a, my - a * mx


def _pacotes_publicados(c: dict) -> dict[str, dict]:
    """video_id -> metadados resumidos do pacote (tema, nicho, horas, freq, layout da thumb escolhida)."""
    saida = {}
    for r in pipeline.pacotes(c, "publicado"):
        vid = (r.get("youtube") or {}).get("id")
        if vid:
            saida[vid] = {"pacote": r["pacote"], "tema": r.get("tema"), "nicho": r.get("nicho"),
                          "horas": r.get("horas"), "frequencia_hz": r.get("frequencia_hz"),
                          "thumb": (r.get("aprovacao") or {}).get("thumb")}
    return saida


def _var(atual: float | None, anterior: float | None) -> float | None:
    if atual is None or not anterior:
        return None
    return round((atual - anterior) / anterior * 100, 1)


def _desempenho_recente(videos: list[dict], pacotes: dict[str, dict], agora: datetime) -> dict[str, list[dict]]:
    """Compara medianas de views/dia recentes; omite amostras pequenas ou métricas desatualizadas."""
    grupos = defaultdict(lambda: defaultdict(list))

    def data_local(valor: str) -> datetime:
        data = datetime.fromisoformat(str(valor).replace("Z", "+00:00"))
        return data.astimezone().replace(tzinfo=None) if data.tzinfo else data

    agora = data_local(agora.isoformat())
    for video in videos:
        meta = pacotes.get(video.get("video_id"))
        if not meta or not video.get("publicado_em") or not video.get("quando") or video.get("v7d") is None:
            continue
        try:
            publicado = data_local(video["publicado_em"])
            coletado = data_local(video["quando"])
            views_7d = float(video["v7d"])
        except (TypeError, ValueError):
            continue
        idade = (agora - publicado).total_seconds() / 86400
        idade_coleta = (agora - coletado).total_seconds() / 3600
        if idade < 3 or idade_coleta > IDADE_MAXIMA_METRICA_HORAS or views_7d < 0:
            continue
        views_dia = views_7d / min(7, idade)
        for chave in ("tema", "nicho", "frequencia_hz", "thumb"):
            if meta.get(chave):
                grupos[chave][str(meta[chave])].append(views_dia)
        dia_semana = DIAS_SEMANA[publicado.weekday()]
        grupos["dia_semana"][dia_semana].append(views_dia)

    return {
        chave: sorted(
            [
                {"valor": valor, "videos": len(amostras), "views_dia": round(median(amostras), 1)}
                for valor, amostras in valores.items()
                if len(amostras) >= AMOSTRA_MINIMA_DESEMPENHO
            ],
            key=lambda item: item["views_dia"],
            reverse=True,
        )
        for chave, valores in grupos.items()
    }


def analisar_canal(c: dict) -> dict:
    hoje = date.today()
    cid = c["id"]
    snap = metricas.ultimo_snapshot(cid)
    coleta = metricas.ultima_coleta(cid)
    snaps48 = metricas.snapshots(cid, (datetime.now() - timedelta(hours=48)).isoformat(timespec="seconds"))
    snaps90 = metricas.snapshots(cid, (datetime.now() - timedelta(days=90)).isoformat(timespec="seconds"))
    serie = metricas.dias(cid, (hoje - timedelta(days=400)).isoformat())
    videos = metricas.desempenho(cid)
    for video in videos:
        video["views_24h"] = video.get("v24h")
    pac = _pacotes_publicados(c)
    tem_dados = bool(snap or serie)

    # ---------------- AGORA
    def delta(campo: str, horas: int) -> int | None:
        if not snap or not snaps90:
            return None
        alvo = (datetime.now() - timedelta(hours=horas)).isoformat(timespec="seconds")
        antes = [s for s in snaps90 if s["quando"] <= alvo]
        return snap[campo] - antes[-1][campo] if antes else None
    velocidade = None
    if len(snaps48) >= 2:
        a, b = snaps48[0], snaps48[-1]
        h = (datetime.fromisoformat(b["quando"]) - datetime.fromisoformat(a["quando"])).total_seconds() / 3600
        velocidade = round((b["views"] - a["views"]) / h, 1) if h > 0.4 else None
    publicos = [v for v in videos if v.get("privacidade") == "public"]
    em_alta = sorted([v for v in publicos if v.get("views_24h") is not None], key=lambda v: v["views_24h"], reverse=True)[:5]
    agora = {
        "inscritos": snap["inscritos"] if snap else None, "views_total": snap["views"] if snap else None,
        "videos": snap["videos"] if snap else None, "atualizado": snap["quando"] if snap else None,
        "inscritos_24h": delta("inscritos", 24), "views_24h": delta("views", 24),
        "inscritos_7d": delta("inscritos", 24 * 7), "views_7d": delta("views", 24 * 7),
        "views_por_hora": velocidade, "em_alta": em_alta,
        "serie_48h": [{"t": s["quando"], "views": s["views"], "inscritos": s["inscritos"]} for s in snaps48],
        "agendados": sum(1 for v in videos if v.get("privacidade") == "private"),
    }

    # ---------------- PASSADO
    por_dia = {d["dia"]: d for d in serie}
    def soma(campo: str, ini: date, fim: date) -> float | None:
        vals = [por_dia[k][campo] for k in por_dia if ini.isoformat() <= k < fim.isoformat()]
        return sum(vals) if vals else None
    p_ini, p_ant = hoje - timedelta(days=28), hoje - timedelta(days=56)
    views28, views_ant = soma("views", p_ini, hoje), soma("views", p_ant, p_ini)
    horas28 = (soma("minutos", p_ini, hoje) or 0) / 60 if serie else None
    horas_ant = (soma("minutos", p_ant, p_ini) or 0) / 60 if serie else None
    liq28 = ((soma("inscritos_ganhos", p_ini, hoje) or 0) - (soma("inscritos_perdidos", p_ini, hoje) or 0)) if serie else None
    liq_ant = ((soma("inscritos_ganhos", p_ant, p_ini) or 0) - (soma("inscritos_perdidos", p_ant, p_ini) or 0)) if serie else None
    ult90 = [d for d in serie if d["dia"] >= (hoje - timedelta(days=90)).isoformat()]
    retencao = round(sum(d["pct_assistido"] or 0 for d in ult90[-28:]) / max(1, len(ult90[-28:])), 1) if ult90 else None
    dur_media = round(sum(d["duracao_media_s"] or 0 for d in ult90[-28:]) / max(1, len(ult90[-28:]))) if ult90 else None
    desempenho = _desempenho_recente(publicos, pac, datetime.now())
    passado = {
        "serie": [{"dia": d["dia"], "views": d["views"], "horas": round((d["minutos"] or 0) / 60, 1),
                   "inscritos": (d["inscritos_ganhos"] or 0) - (d["inscritos_perdidos"] or 0)} for d in ult90],
        "views_28d": views28, "views_28d_var": _var(views28, views_ant),
        "horas_28d": round(horas28, 1) if horas28 is not None else None, "horas_28d_var": _var(horas28, horas_ant),
        "inscritos_28d": liq28, "inscritos_28d_var": _var(liq28, liq_ant),
        "retencao_pct": retencao, "duracao_media_s": dur_media,
        "top_videos": sorted(publicos, key=lambda v: v["views"] or 0, reverse=True)[:8],
        "trafego": metricas.recortes(cid, "trafego"), "paises": metricas.recortes(cid, "pais"),
        "aparelhos": metricas.recortes(cid, "aparelho"), "desempenho": desempenho,
    }

    # ---------------- FUTURO (tendência dos últimos 28 dias)
    ult28 = [d for d in serie if d["dia"] >= p_ini.isoformat()]
    a_h, b_h = _regressao([(d["minutos"] or 0) / 60 for d in ult28])
    a_s, b_s = _regressao([(d["inscritos_ganhos"] or 0) - (d["inscritos_perdidos"] or 0) for d in ult28])
    taxa_h = max(0.0, b_h + a_h * (len(ult28) - 1)) if ult28 else None      # horas/dia hoje, pela tendência
    taxa_s = max(0.0, b_s + a_s * (len(ult28) - 1)) if ult28 else None      # inscritos/dia hoje
    if taxa_h is not None and ult28:
        taxa_h = round((taxa_h + sum((d["minutos"] or 0) / 60 for d in ult28) / len(ult28)) / 2, 2)  # suaviza com a média
    if taxa_s is not None and ult28:
        taxa_s = round((taxa_s + sum((d["inscritos_ganhos"] or 0) - (d["inscritos_perdidos"] or 0) for d in ult28) / len(ult28)) / 2, 2)
    horas_12m = (metricas.soma_minutos(cid, (hoje - timedelta(days=365)).isoformat()) or 0) / 60 if serie else None
    # Horas do YPP = só vídeos longos e lives. Shorts NÃO entram (têm a regra própria de 10 mil views em 90 dias).
    por_tipo = bool(serie) and metricas.tem_tipos(cid)
    shorts_90d = None
    if por_tipo:
        horas_12m = (metricas.minutos_qualificados(cid, (hoje - timedelta(days=365)).isoformat()) or 0) / 60
        shorts_90d = metricas.views_shorts(cid, (hoje - timedelta(days=90)).isoformat())
        tot28 = sum((d["minutos"] or 0) for d in ult28) or 0
        q28 = metricas.minutos_qualificados(cid, p_ini.isoformat()) or 0
        if taxa_h is not None and tot28 > 0:
            taxa_h = round(taxa_h * min(1.0, q28 / tot28), 2)
    inscritos = agora["inscritos"]
    if inscritos is None and c.get("metricas_db"):
        m = pipeline.metricas(c)
        if m:
            inscritos = m["ultimo"].get("inscritos")
            horas_12m = horas_12m if horas_12m is not None else m["ultimo"].get("horas_assistidas")

    def projetar(dias_: int, fator: float) -> dict:
        return {"inscritos": round((inscritos or 0) + (taxa_s or 0) * fator * dias_) if inscritos is not None else None,
                "horas_12m": round((horas_12m or 0) + (taxa_h or 0) * fator * dias_) if horas_12m is not None else None,
                "views_mes": round((views28 or 0) / 28 * 30 * fator) if views28 is not None else None}
    futuro = {
        "taxa_horas_dia": taxa_h, "taxa_inscritos_dia": taxa_s, "horas_12m": round(horas_12m, 1) if horas_12m is not None else None,
        "cenarios": {nome: {str(d): projetar(d, f) for d in (30, 90, 180, 365)}
                     for nome, f in (("pessimista", 0.6), ("base", 1.0), ("otimista", 1.6))},
        "metodo": "tendência linear dos últimos 28 dias (suavizada com a média); pessimista = 60%, otimista = 160%",
    }

    # ---------------- MONETIZAÇÃO
    R = regras()
    uploads90 = sum(1 for v in publicos if v.get("publicado_em") and v["publicado_em"][:10] >= (hoje - timedelta(days=90)).isoformat())
    def fmt_n(v):
        return "?" if v is None else f"{round(v):,}".replace(",", ".")
    tipos_dia = metricas.dias_tipo(cid, (hoje - timedelta(days=400)).isoformat()) if por_tipo else []
    sh_dia = {d["dia"]: (d["views"] or 0) for d in tipos_dia if str(d["tipo"]).lower() == "shorts"}
    ql_dia: dict = defaultdict(float)
    for d in tipos_dia:
        if str(d["tipo"]).lower() in ("videoondemand", "livestream"):
            ql_dia[d["dia"]] += (d["minutos"] or 0) / 60
    sh28 = sum(v for k, v in sh_dia.items() if k >= p_ini.isoformat()) / 28 if por_tipo else None
    niveis = []
    for nv in R.get("ypp", []):
        if nv.get("valido_ate") and hoje.isoformat() > nv["valido_ate"]:
            continue
        req = nv["requisitos"]
        itens = [{"nome": "Inscritos", "atual": inscritos, "meta": req["inscritos"]},
                 {"nome": "Horas assistidas (12 meses)", "atual": round(horas_12m) if horas_12m is not None else None, "meta": req["horas_12m"],
                  "alternativa": (f"ou {req['shorts_views_90d']:,} views de Shorts em 90 dias (você tem {shorts_90d:,})" if por_tipo
                                  else f"ou {req['shorts_views_90d']:,} views de Shorts em 90 dias").replace(",", "."),
                  "estimado": not por_tipo}]
        if req.get("uploads_publicos_90d"):
            itens.append({"nome": "Vídeos públicos (90 dias)", "atual": uploads90, "meta": req["uploads_publicos_90d"]})
        for it in itens:
            it["pct"] = min(100, round(it["atual"] / it["meta"] * 100, 1)) if it["atual"] is not None else None
            it["ok"] = it["atual"] is not None and it["atual"] >= it["meta"]
        if not por_tipo:
            itens[1]["ok"] = False      # sem separar Shorts de vídeos longos, não dá para afirmar que as horas foram atingidas
        # ---- ritmo e previsão de cada requisito (o que falta, quando chega, quanto precisa por dia)
        def _eta(faltam, taxa):
            if faltam <= 0:
                return 0
            return faltam / taxa if taxa and taxa > 0 else None
        i_ins, i_h = itens[0], itens[1]
        i_up = itens[2] if len(itens) > 2 else None
        i_ins.update({"id": "inscritos", "unidade": "inscritos", "taxa": taxa_s, "taxa_unid": "por dia"})
        i_h.update({"id": "horas", "unidade": "horas", "taxa": taxa_h, "taxa_unid": "h por dia"})
        i_sh = {"id": "shorts", "nome": "Views de Shorts (90 dias)", "atual": shorts_90d if por_tipo else None, "meta": req["shorts_views_90d"],
                "unidade": "views", "taxa": round(sh28, 1) if por_tipo else None, "taxa_unid": "views por dia", "estimado": not por_tipo}
        i_sh["pct"] = min(100, round(i_sh["atual"] / i_sh["meta"] * 100, 1)) if i_sh["atual"] is not None else None
        i_sh["ok"] = bool(i_sh["atual"] is not None and i_sh["atual"] >= i_sh["meta"])
        for it in (i_ins, i_h, i_sh):
            a_ = it["atual"]
            it["faltam"] = max(0, it["meta"] - a_) if a_ is not None else None
        i_ins["eta_dias"] = _eta(i_ins["faltam"], taxa_s) if i_ins["faltam"] is not None else None
        i_h["eta_dias"] = _eta(i_h["faltam"], taxa_h) if i_h["faltam"] is not None else None
        # Shorts: janela móvel de 90 dias; o total sobe pelo ritmo diário menos o que sai da janela
        if i_sh["atual"] is not None:
            liquido = (sh28 or 0) - i_sh["atual"] / 90
            i_sh["eta_dias"] = 0 if i_sh["ok"] else ((i_sh["faltam"] / liquido) if liquido > 0 else None)
            i_sh["precisa_por_dia"] = round(req["shorts_views_90d"] / 90)
        else:
            i_sh["eta_dias"] = None
        # a barra e o "atingido" do requisito "horas OU Shorts" usam o melhor dos dois caminhos
        ou_ok = i_h["ok"] or i_sh["ok"]
        caminhos = [x for x in (i_h, i_sh) if x["eta_dias"] is not None]
        melhor = min(caminhos, key=lambda x: x["eta_dias"]) if caminhos else None
        requisitos = [{"tipo": "item", "item": i_ins}]
        if i_up:
            requisitos.append({"tipo": "item", "item": i_up})
        requisitos.append({"tipo": "ou", "opcoes": [i_h, i_sh], "ok": ou_ok, "melhor": melhor["id"] if melhor else None})
        itens_ok = i_ins["ok"] and ou_ok and (i_up["ok"] if i_up else True)
        quando = None
        if not itens_ok and i_ins["eta_dias"] is not None and melhor is not None:
            d = max(i_ins["eta_dias"], melhor["eta_dias"])
            quando = (hoje + timedelta(days=round(d))).isoformat() if d < 3650 else None
        faltando = []
        if not i_ins["ok"] and i_ins["faltam"] is not None:
            faltando.append(f"{fmt_n(i_ins['faltam'])} inscritos")
        if i_up and not i_up["ok"]:
            faltando.append(f"{i_up['meta'] - i_up['atual']} vídeo(s) público(s) nos últimos 90 dias")
        if not ou_ok and not por_tipo:
            faltando.append("aguardando a coleta separada por tipo de conteúdo (Shorts x vídeos longos)")
        elif not ou_ok:
            faltando.append(f"{fmt_n(i_h['faltam'])} horas de vídeos longos (ou {fmt_n(i_sh['faltam'])} views de Shorts)" if i_sh["faltam"] is not None
                            else f"{fmt_n(i_h['faltam'])} horas de vídeos longos")
        obs = nv.get("observacao")
        if quando and nv.get("valido_ate") and quando > nv["valido_ate"] and not itens_ok:
            obs = f"No ritmo atual não chega antes de {nv['valido_ate'][8:10]}/{nv['valido_ate'][5:7]}/{nv['valido_ate'][:4]}, quando a regra muda."
            quando = None
        niveis.append({"id": nv["id"], "nome": nv["nome"], "libera": nv.get("libera", []), "itens": itens,
                       "atingido": bool(itens_ok), "previsao": quando, "requisitos": requisitos,
                       "faltando": faltando, "melhor_caminho": melhor["id"] if melhor else None,
                       "valido_desde": nv.get("valido_desde"), "valido_ate": nv.get("valido_ate"), "observacao": obs})
    rpm = (R.get("rpm_usd") or {}).get(c.get("nicho_rpm") or ("musica_relaxante" if cid == "breatheospirit" else "natureza_relaxante"),
                                         (R.get("rpm_usd") or {}).get("padrao", {"min": 0.5, "max": 2.0}))
    cambio = R.get("cambio_brl_usd", 5.4)
    vm = futuro["cenarios"]["base"]["30"]["views_mes"]
    receita = None
    if vm is not None:
        receita = {"views_mes": vm, "rpm_usd": rpm, "cambio": cambio,
                   "mes_brl_min": round(vm / 1000 * rpm["min"] * cambio, 2), "mes_brl_max": round(vm / 1000 * rpm["max"] * cambio, 2),
                   "observacao": "Só depois de entrar no YPP completo. Faixa de RPM pública aproximada do nicho."}
    graficos = None
    if serie:
        liq = {d["dia"]: (d["inscritos_ganhos"] or 0) - (d["inscritos_perdidos"] or 0) for d in serie}
        rot, ins_s, hrs_s, sh_s = [], [], [], []
        for k in range(89, -1, -1):
            fim = hoje - timedelta(days=k)
            fi = fim.isoformat()
            rot.append(fi)
            if inscritos is not None:
                ins_s.append(inscritos - sum(v for dd, v in liq.items() if dd > fi))
            if por_tipo:
                hrs_s.append(round(sum(v for dd, v in ql_dia.items() if (fim - timedelta(days=365)).isoformat() < dd <= fi), 1))
                sh_s.append(sum(v for dd, v in sh_dia.items() if (fim - timedelta(days=90)).isoformat() < dd <= fi))
        semanas = []
        if por_tipo:
            for w in range(25, -1, -1):
                ini_w, fim_w = hoje - timedelta(days=7 * w + 6), hoje - timedelta(days=7 * w)
                semanas.append({"ini": ini_w.isoformat(),
                                "horas": round(sum(v for dd, v in ql_dia.items() if ini_w.isoformat() <= dd <= fim_w.isoformat()), 1),
                                "shorts_horas": round(sum((d["minutos"] or 0) for d in tipos_dia if str(d["tipo"]).lower() == "shorts"
                                                          and ini_w.isoformat() <= d["dia"] <= fim_w.isoformat()) / 60, 1)})
        graficos = {"dias": rot, "inscritos": ins_s, "horas_12m": hrs_s, "shorts_90d": sh_s, "semanas": semanas}
    monetizacao = {"niveis": niveis, "graficos": graficos, "por_tipo": por_tipo, "requisitos_gerais": R.get("requisitos_gerais", []), "receita_estimada": receita,
                   "outros_caminhos": R.get("outros_caminhos", []), "riscos": R.get("riscos_politica", []),
                   "aviso": ("Estimativa a partir da API do YouTube. Só o YouTube Studio confirma se o canal atingiu os requisitos."
                             + ("" if por_tipo else " Atenção: ainda sem a separação por tipo de conteúdo; as horas podem incluir Shorts e por isso não são dadas como atingidas.")),
                   "regras_verificadas_em": R.get("verificado_em"), "regras_fonte": R.get("_arquivo"), "fontes": R.get("fontes", [])}

    return {"canal": cid, "tem_dados": tem_dados, "coleta": coleta, "agora": agora, "passado": passado, "futuro": futuro,
            "monetizacao": monetizacao, "recomendacoes": recomendacoes(c, agora, passado, futuro, monetizacao, uploads90)}


def recomendacoes(c, agora, passado, futuro, mon, uploads90) -> list[dict]:
    rec = []
    if not agora["atualizado"]:
        rec.append({"nivel": "info", "texto": "Ainda não há métricas coletadas deste canal. Autorize o YouTube e as métricas para começar."})
        return rec
    if uploads90 < 3:
        rec.append({"nivel": "alerta", "texto": f"Só {uploads90} vídeo(s) público(s) em 90 dias: o nível de entrada do Programa de Parceiros do YouTube (YPP) pede 3. Publique com regularidade."})
    # Canal de Shorts (ex.: Soso) x canal de vídeos longos (ex.: Refúgio): as dicas mudam por completo
    sh = next((o for nv in mon.get("niveis", []) for r in (nv.get("requisitos") or []) if r.get("tipo") == "ou"
               for o in r["opcoes"] if o.get("id") == "shorts" and o.get("atual") is not None), None)
    horas = futuro.get("horas_12m") or 0
    de_shorts = bool(sh and sh["atual"] >= 300_000 and horas < 1000)
    d = passado.get("desempenho", {})
    for chave, rotulo in (("tema", "tema"), ("nicho", "cenário"), ("frequencia_hz", "frequência"), ("dia_semana", "dia de publicação")):
        g = d.get(chave) or []
        if len(g) >= 2 and g[0]["views_dia"] > 1.5 * max(0.1, g[-1]["views_dia"]):
            rec.append({"nivel": "ideia", "texto": f"Sinal recente em {rotulo}: {g[0]['valor']} teve mediana de {g[0]['views_dia']} views/dia "
                                                   f"(n={g[0]['videos']}), {g[0]['views_dia'] / max(0.1, g[-1]['views_dia']):.1f}x "
                                                   f"a menor mediana ({g[-1]['valor']}, n={g[-1]['videos']}). Valide em novos vídeos antes de escalar."})
    if not de_shorts and passado.get("retencao_pct") is not None and passado["retencao_pct"] < 10:
        rec.append({"nivel": "ideia", "texto": f"Retenção média de {passado['retencao_pct']}%: normal em vídeos de horas, mas as primeiras 30 s contam. "
                                               "Comece com a cena mais bonita e sem fade longo."})
    tr = passado.get("trafego") or []
    if tr:
        top = tr[0]["chave"]
        nome_top = {"YT_SEARCH": "busca do YouTube", "SUGGESTED": "vídeos sugeridos", "BROWSE": "página inicial", "PLAYLIST": "playlists",
                    "EXT_URL": "links externos"}.get(top, top)
        dica = {"YT_SEARCH": "a busca traz mais gente: capriche nas palavras que o seu público digita no título",
                "SUGGESTED": "os sugeridos lideram: thumbs parecidas com os vídeos que já vão bem ajudam",
                "BROWSE": "a página inicial lidera: CTR da thumb é o que mais pesa agora",
                "PLAYLIST": "playlists lideram: crie mais playlists por tema",
                "EXT_URL": "links externos lideram: divulgar fora do YouTube está funcionando"}.get(top)
        if dica:
            rec.append({"nivel": "ideia", "texto": f"Origem principal do tráfego: {nome_top} — {dica}."})
    for nv in mon["niveis"]:
        if not nv["atingido"] and nv["previsao"]:
            rec.append({"nivel": "info", "texto": f"No ritmo atual, {nv['nome']} em ~{nv['previsao'][8:10]}/{nv['previsao'][5:7]}/{nv['previsao'][:4]}."})
            break
    completo = next((o for nv in mon.get("niveis", []) if not nv["atingido"] for r in (nv.get("requisitos") or []) if r.get("tipo") == "ou"
                     for o in r["opcoes"] if o.get("id") == "shorts" and o.get("faltam")), None)
    if de_shorts and completo:
        por_dia = completo.get("precisa_por_dia") or 0
        ritmo = completo.get("taxa") or 0
        rec.append({"nivel": "ideia", "texto": f"Seu canal cresce por Shorts: faltam {completo['faltam']:,} views de Shorts em 90 dias para os anúncios. "
                                               f"Isso pede ~{por_dia:,} views por dia; hoje são ~{round(ritmo):,}. Publicar 2 a 3 Shorts por dia nos horários "
                                               "que mais rendem e repetir os formatos campeões é o caminho mais curto.".replace(",", ".")})
        rec.append({"nivel": "ideia", "texto": "Um vídeo longo por semana (compilação dos melhores Shorts, 8 a 12 min) soma horas assistidas sem custo extra de produção."})
    elif not de_shorts and futuro.get("taxa_horas_dia") is not None and futuro["taxa_horas_dia"] < 5:
        rec.append({"nivel": "ideia", "texto": "Menos de 5 horas assistidas por dia: vídeos mais longos (3–8 h) e playlists aceleram as horas assistidas que contam para o Programa de Parceiros (YPP)."})
    return rec


# ------------------------------------------------------------------ agregado (Todos)
def _pct_nivel(n: dict) -> float:
    """Progresso do nível = o requisito mais atrasado (em 'horas OU Shorts' vale o caminho mais adiantado)."""
    ps = []
    for r in n.get("requisitos") or []:
        if r["tipo"] == "item":
            ps.append(r["item"].get("pct") or 0)
        else:
            ps.append(max((o.get("pct") or 0) for o in r["opcoes"]))
    return round(min(ps), 1) if ps else 0.0


def analisar_todos(canais: list[dict]) -> dict:
    por = [analisar_canal(c) for c in canais]
    serie = defaultdict(lambda: {"views": 0, "horas": 0.0, "inscritos": 0, "por_canal": {}})
    for a in por:
        for d in a["passado"]["serie"]:
            s = serie[d["dia"]]
            s["views"] += d["views"] or 0
            s["horas"] += d["horas"] or 0
            s["inscritos"] += d["inscritos"] or 0
            s["por_canal"][a["canal"]] = d["views"] or 0
    soma = lambda f: sum(x for x in (f(a) for a in por) if x is not None) if any(f(a) is not None for a in por) else None  # noqa: E731
    comparativo = [{"canal": a["canal"], "inscritos": a["agora"]["inscritos"], "views_24h": a["agora"]["views_24h"],
                    "views_28d": a["passado"]["views_28d"], "views_28d_var": a["passado"]["views_28d_var"],
                    "horas_12m": a["futuro"]["horas_12m"], "retencao_pct": a["passado"]["retencao_pct"],
                    "taxa_inscritos_dia": a["futuro"]["taxa_inscritos_dia"], "atualizado": a["agora"]["atualizado"],
                    "proximo_nivel": next(({"nome": n["nome"], "previsao": n["previsao"], "pct": _pct_nivel(n),
                                            "faltando": n.get("faltando") or []} for n in a["monetizacao"]["niveis"]
                                           if not n["atingido"]), None),
                    "niveis": [{"id": n["id"], "nome": n["nome"], "atingido": n["atingido"], "pct": _pct_nivel(n),
                                "previsao": n["previsao"], "faltando": n.get("faltando") or [],
                                "futuro": bool(n.get("valido_desde") and n["valido_desde"] > date.today().isoformat())}
                               for n in a["monetizacao"]["niveis"]],
                    "por_tipo": a["monetizacao"].get("por_tipo")} for a in por]
    return {
        "canal": "todos", "tem_dados": any(a["tem_dados"] for a in por),
        "agora": {"inscritos": soma(lambda a: a["agora"]["inscritos"]), "views_total": soma(lambda a: a["agora"]["views_total"]),
                  "views_24h": soma(lambda a: a["agora"]["views_24h"]), "inscritos_24h": soma(lambda a: a["agora"]["inscritos_24h"]),
                  "views_por_hora": soma(lambda a: a["agora"]["views_por_hora"]),
                  "atualizado": max((a["agora"]["atualizado"] for a in por if a["agora"]["atualizado"]), default=None),
                  "em_alta": sorted([{**v, "canal": a["canal"]} for a in por for v in a["agora"]["em_alta"]],
                                    key=lambda v: v["views_24h"] or 0, reverse=True)[:6]},
        "passado": {"serie": [{"dia": k, **v} for k, v in sorted(serie.items())][-90:],
                    "views_28d": soma(lambda a: a["passado"]["views_28d"]), "horas_28d": soma(lambda a: a["passado"]["horas_28d"]),
                    "inscritos_28d": soma(lambda a: a["passado"]["inscritos_28d"])},
        "futuro": {"taxa_horas_dia": soma(lambda a: a["futuro"]["taxa_horas_dia"]),
                   "taxa_inscritos_dia": soma(lambda a: a["futuro"]["taxa_inscritos_dia"])},
        "receita_estimada": {"mes_brl_min": soma(lambda a: (a["monetizacao"]["receita_estimada"] or {}).get("mes_brl_min")),
                             "mes_brl_max": soma(lambda a: (a["monetizacao"]["receita_estimada"] or {}).get("mes_brl_max"))},
        "comparativo": comparativo,
        "recomendacoes": [{**r, "canal": a["canal"]} for a in por for r in a["recomendacoes"]][:12],
        "regras_verificadas_em": regras().get("verificado_em"),
    }


def estudos(cid: str, limite: int = 6) -> list[dict]:
    """Estudos semanais do agente Analista (dados/estudos/*.md), mais recentes primeiro."""
    pasta = banco.DADOS / "estudos"
    if not pasta.exists():
        return []
    saida = []
    for f in sorted(pasta.glob("*.md"), reverse=True)[:limite * 3]:
        txt = f.read_text(encoding="utf-8", errors="replace")
        if cid != "todos" and f"canal: {cid}" not in txt[:300] and "canal: todos" not in txt[:300]:
            continue
        saida.append({"arquivo": f.name, "data": f.stem[:8], "texto": txt[:12000]})
        if len(saida) >= limite:
            break
    return saida
