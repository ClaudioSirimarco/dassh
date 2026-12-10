"""Executa a análise original do Estúdio sobre os dados vindos do Supabase (SQLite em memória)."""
import json
import sys
from pathlib import Path

sys.path.insert(0, "/work")
from estudio_nuvem import analise, banco, metricas  # noqa: E402

TABELAS = ["met_snapshot", "met_dia", "met_video", "met_recorte", "met_coleta", "met_dia_tipo", "met_video_an"]


def rodar(dados_json: str, canais_json: str, alvo: str) -> str:
    dados, canais = json.loads(dados_json), json.loads(canais_json)
    con = banco.abrir()
    metricas.iniciar()
    for t in TABELAS:
        linhas = dados.get(t) or []
        if linhas:
            cols = [r[1] for r in con.execute(f"PRAGMA table_info({t})")]
            con.executemany(f"INSERT OR REPLACE INTO {t}({','.join(cols)}) VALUES({','.join('?' * len(cols))})",
                            [tuple(l.get(c) for c in cols) for l in linhas])
    if alvo == "todos" or alvo.startswith("multi:"):
        escolhidos = canais if alvo == "todos" else [c for c in canais if c["id"] in alvo[6:].split(",")]
        r = analise.analisar_todos(escolhidos)
    else:
        c = next((x for x in canais if x["id"] == alvo), {"id": alvo, "nome": alvo})
        r = analise.analisar_canal(c)
    return json.dumps(r, default=str, ensure_ascii=False)
