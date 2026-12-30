# DASSH

O domínio [dassh.com.br](https://dassh.com.br/) reúne os produtos da DASSH. O Estúdio fica em `/estudio/`, o Talent em `/talent/` e o Code em `/code/`. O portal e a loja usam a raiz do repositório.

## DASSH Code

| Finalidade | Destino |
| --- | --- |
| Apresentação e demonstração | [Página de vendas](https://dassh.com.br/code/) |
| Terminal | [Aplicativo web](https://dassh.com.br/code/app/) |
| Convite de sessão | [Ao vivo](https://dassh.com.br/code/app/ao-vivo/) |
| Pareamento móvel | [Conectar](https://dassh.com.br/code/app/conectar.html) |
| Instalação | [Downloads](https://dassh.com.br/code/app/baixar/) e [Conector](https://dassh.com.br/code/app/agente/) |
| Suporte | [Documentação](https://dassh.com.br/code/docs/) e [Status](https://dassh.com.br/code/status/) |

O código de um convite fica no fragmento da URL, depois de `#`. A página lê o código, apaga o fragmento do histórico e aguarda o pedido de entrada. O anfitrião aprova cada participante. Para usar um convite antigo, abra o Ao vivo e digite o código.

Mantenha os arquivos do produto em `code/` e os da aplicação em `code/app/`. Ao gerar a interface pelo repositório privado, preserve as alterações da versão publicada e verifique a integridade dos módulos da página ao vivo. Os binários ficam nas [Releases do Conector](https://github.com/ClaudioSirimarco/dassh-code-download/releases). As páginas legais em `code/` são rascunhos. O endereço histórico `/privacidade/#estudio` mantém um link para o aviso do Estúdio em `/estudio/privacidade/`.

Para testar localmente, sirva a raiz do repositório com `python -m http.server 8000` e abra [a vitrine](http://localhost:8000/code/).

## Documentos da DASSH

A raiz reúne identificação, atendimento e documentos institucionais. A página de cada assunto aponta para os avisos específicos dos produtos. Mantenha os textos de cada produto na pasta dele, inclusive os links de entrada dos aplicativos. Os dados da empresa e o canal de atendimento ficam em `/fornecedor/` e `/contato/`. A área do Code mantém a ficha do produto.

Use `raiz/documentos.css` nas páginas institucionais e nos documentos do Estúdio, Talent, Gestão e Loja. A classe no body seleciona a paleta. Preserve as URLs dos produtos e o aviso de revisão enquanto as minutas não forem aprovadas. Os documentos de Gestão são públicos, com noindex e fora do sitemap.

Execute `python testes/documentos.py` na raiz para verificar os destinos internos e a separação entre os produtos.
