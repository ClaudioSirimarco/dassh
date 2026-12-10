"""Substituto de estudio.nucleo.banco para o navegador: o banco é um SQLite em memória carregado do Supabase."""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DADOS = Path("/work")
RAIZ_ESTUDIO = Path("/work")
_con = None


def abrir():
    global _con
    _con = sqlite3.connect(":memory:", check_same_thread=False)
    _con.row_factory = sqlite3.Row
    return _con


@contextmanager
def conexao():
    yield _con
