"""Execute com Python 3 na raiz do site. Não requer servidor."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree

DOMINIO = "https://dassh.com.br/"
AREAS = {"code", "talent", "estudio", "loja", "gestao"}
DOCUMENTOS = {"termos", "privacidade", "ia", "cookies", "cancelamento", "creditos"}
erros = []


class Auditoria(HTMLParser):
    def __init__(self, arquivo):
        super().__init__()
        self.arquivo = arquivo
        self.rodape = False
        self.destinos = set()

    def handle_endtag(self, tag):
        if tag == "footer":
            self.rodape = False

    def handle_starttag(self, tag, attrs):
        if tag == "footer":
            self.rodape = True
        href = dict(attrs).get("href")
        if tag != "a" or not href:
            return
        url = urlsplit(urljoin(DOMINIO + self.arquivo.as_posix(), href))
        if url.hostname != "dassh.com.br":
            return
        alvo = Path(unquote(url.path.lstrip("/")))
        if alvo.is_dir():
            alvo /= "index.html"
        if not alvo.is_file():
            erros.append(f"{self.arquivo} → {href}")
        if self.rodape:
            self.destinos.add(url.path)


mapa = {e.text for e in ElementTree.parse("sitemap.xml").findall(".//{*}loc")}
for arquivo in Path(".").rglob("*.html"):
    html = arquivo.read_text("utf8")
    pagina = Auditoria(arquivo)
    pagina.feed(html)
    area = arquivo.parts[0]
    if area in {"breathe", "stoic"}:
        area = "loja"
    prefixo = f"/{area}/" if area in AREAS else "/"
    for destino in pagina.destinos:
        if destino.strip("/").split("/")[-1] in DOCUMENTOS and not destino.startswith(prefixo):
            erros.append(f"Rodapé de {arquivo} → {destino}")
        if prefixo == "/" and destino.split("/")[1] in AREAS and destino.strip("/").split("/")[-1] in DOCUMENTOS | {"fornecedor"}:
            erros.append(f"Rodapé institucional de {arquivo} → {destino}")
    if "/raiz/documentos.css" in html and arquivo.name == "index.html":
        endereco = DOMINIO + arquivo.parent.as_posix() + "/"
        if (endereco in mapa) != (area != "gestao"):
            erros.append(f"Revisar sitemap para {endereco}")

for area, arquivos in {
    "estudio": ["app/dassh/app.js"],
    "talent": ["app/app.js", "app/cuidar.js", "app/mesa.js"],
    "gestao": ["backoffice/porta.js", "backoffice/backoffice.js", "estudio/gestao.js"],
}.items():
    for nome in arquivos:
        arquivo = Path(area, nome)
        texto = arquivo.read_text("utf8")
        for tipo in ("termos", "privacidade"):
            if f"/{area}/{tipo}/" not in texto or f"/code/{tipo}/" in texto:
                erros.append(f"Revisar {tipo} em {arquivo}")

if erros:
    raise SystemExit("\n".join(erros))
print("Destinos internos, rodapés, documentos no sitemap e links dos aplicativos conferidos.")
