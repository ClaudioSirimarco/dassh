/* Roda a análise ORIGINAL do Estúdio (analise.py + metricas.py) no navegador, via Pyodide hospedado neste site.
   Os dados vêm do Supabase (nuvem-dados.js). Só é carregado no modo nuvem; o download (~13 MB) acontece uma vez e fica em cache. */
const ARQS = ["__init__.py", "analise.py", "metricas.py", "banco.py", "pipeline.py"];
const TABELAS = ["met_snapshot", "met_dia", "met_video", "met_recorte", "met_coleta", "met_dia_tipo", "met_video_an"];
let _py = null;

export async function iniciarPython(base = new URL("./py/", import.meta.url).href, buscar = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error("arquivo faltando: " + u); return r; }), indexDir = null) {
  if (_py) return _py;
  const pyBase = base + "pyodide/";
  const { loadPyodide } = await import(pyBase + "pyodide.mjs");
  const py = await loadPyodide({ indexURL: indexDir || pyBase });
  const lock = await (await buscar(pyBase + "pyodide-lock.json")).json();
  await py.loadPackage((indexDir || pyBase) + lock.packages.pyyaml.file_name);
  py.FS.mkdirTree("/work/estudio_nuvem");
  for (const a of ARQS) py.FS.writeFile("/work/estudio_nuvem/" + a, await (await buscar(base + "estudio_nuvem/" + a)).text());
  py.FS.writeFile("/work/regras_youtube.yaml", await (await buscar(base + "regras_youtube.yaml")).text());
  py.FS.writeFile("/work/runner.py", await (await buscar(base + "runner.py")).text());
  py.runPython("import sys; sys.path.insert(0, '/work'); import runner");
  return (_py = py);
}

/** tabelas: {met_dia: [...], ...} (linhas do Supabase); canais: lista de canais; alvo: id | "todos" | "multi:a,b" */
export async function analisar(tabelas, canais, alvo, py = _py) {
  if (!py) py = await iniciarPython();
  const r = py.globals.get("runner").rodar(JSON.stringify(tabelas), JSON.stringify(canais), alvo);
  return JSON.parse(r);
}

/** Busca as tabelas met_* de um canal (ou de todos) no Supabase com o módulo de dados. */
export async function lerMetricas(lerTabela, cid) {
  const f = cid === "todos" || cid.startsWith("multi:") ? {} : { canal_id: "eq." + cid };
  const saida = {};
  await Promise.all(TABELAS.map(async (t) => { saida[t] = await lerTabela(t, f); }));
  return saida;
}
