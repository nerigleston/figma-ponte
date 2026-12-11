# figma-ponte

Controla o Figma pelo terminal, sem o MCP oficial do Figma. Serve para você ou um agente (Claude Code, Codex, Cursor) criar e editar artes no arquivo aberto, exportar PNG e ler a conta pela API REST. Os agentes usam um servidor MCP próprio, que vem junto.

Foi com isso que montei carrosséis de Instagram inteiros pelo terminal: o agente escreve um script, roda, exporta o PNG, olha o resultado e corrige.

## Como funciona

São duas vias independentes:

| Via | Para quê | Precisa de |
|---|---|---|
| Plugin "Ponte Terminal" + servidor local | Criar e editar no canvas, exportar o que está na tela | Figma desktop com o arquivo e o plugin abertos |
| API REST | Listar pastas e arquivos, exportar, comentar, ver versões | Token pessoal do Figma |

```
terminal (figma run) ─┐
                      ├─POST /run─▶ servidor.ts (127.0.0.1:3055) ──WebSocket──▶ plugin no Figma ──▶ Plugin API
agente (mcp.ts) ──────┘
```

O comando `figma run` manda um trecho de JavaScript para o servidor local. O plugin, aberto dentro do arquivo, recebe o código, executa com acesso à [Plugin API](https://www.figma.com/plugin-docs/api/api-reference/) e devolve o resultado em JSON. O servidor só escuta em `127.0.0.1`.

## Instalação

Testado no macOS. Precisa do [Bun](https://bun.sh) e do Figma desktop (plugin de desenvolvimento não roda no navegador).

```bash
# 1. Bun
curl -fsSL https://bun.sh/install | bash

# 2. Este repositório
git clone https://github.com/nerigleston/figma-ponte.git ~/figma-ponte

# 3. Comando `figma` no PATH
mkdir -p ~/.local/bin
ln -sf ~/figma-ponte/figma ~/.local/bin/figma
figma            # mostra a ajuda
```

Se `figma` não for encontrado, coloque `~/.local/bin` no PATH (`export PATH="$HOME/.local/bin:$PATH"` no `~/.zshrc`).

O projeto não tem dependências: não há `package.json` nem `node_modules`.

### Importar o plugin (uma vez só)

1. Abra o Figma desktop e entre em qualquer arquivo de design.
2. Menu **Plugins → Development → Import plugin from manifest…**
3. Escolha `~/figma-ponte/plugin/manifest.json` (no Finder, `⌘⇧G` deixa colar o caminho).

Depois disso o plugin aparece em **Plugins → Development → Ponte Terminal** em todos os arquivos.

### Conectar

1. Abra o arquivo que você quer editar.
2. Rode o plugin: **Plugins → Development → Ponte Terminal**. Fica uma janelinha aberta; deixe ela lá.
3. No terminal:

```bash
figma status
# {"conectado":true,"arquivo":"Meu arquivo","editor":"figma","pagina":"Page 1"}
```

O servidor sobe sozinho em segundo plano na primeira chamada. `figma parar` derruba.

Coisas que confundem no começo:

- O plugin fecha quando você troca de arquivo. Reabra com `⌥⌘P` (rodar o último plugin).
- O plugin age como a conta logada no app. Para editar arquivo de outra conta, troque a conta no próprio Figma.
- `conectado:false` quase sempre é a janelinha do plugin fechada.

### Token da API REST (opcional)

Só para os comandos de conta (`eu`, `pastas`, `arquivo`, `exportar`, `comentar`…).

1. No Figma: **Settings → Security → Personal access tokens → Generate new token**. Marque leitura de conteúdo de arquivo e, se for comentar, escrita de comentários.
2. No terminal:

```bash
figma token     # pede o token sem mostrar na tela e grava em ~/.config/figma/env (chmod 600)
figma eu        # confere
```

Mais de uma conta: acrescente no mesmo arquivo uma linha `FIGMA_TOKEN_TRABALHO=figd_...` e use `--conta trabalho` nos comandos. O token nunca vai para o repositório.

## Uso

### Canvas

```bash
# o que está selecionado
figma run 'return figma.currentPage.selection'

# criar um retângulo
figma run 'const r = figma.createRectangle(); r.resize(200, 100); return r'

# script em arquivo
figma run -f exemplos/carrossel-do-zero.js
```

Regras do código que você manda:

- Ele roda dentro de uma função `async`: pode usar `await` direto.
- `return` devolve o valor para o terminal. Nós do Figma voltam como `{id, name, type}`.
- `log(...)` imprime no campo `logs` da resposta.
- O manifesto usa `documentAccess: dynamic-page`, então use as versões assíncronas: `getNodeByIdAsync`, `loadAllPagesAsync`, `setCurrentPageAsync`.
- Antes de mexer em texto, carregue a fonte: `await figma.loadFontAsync({ family: "Inter", style: "Bold" })`.
- O script não é atômico. Se der erro no meio, o que já foi criado fica. Por isso os exemplos apagam os nós antigos pelo nome antes de recriar.

Ver o resultado sem sair do terminal:

```bash
figma run 'const n = figma.currentPage.selection[0];
return figma.base64Encode(await n.exportAsync({ format: "PNG", constraint: { type: "SCALE", value: 0.5 } }))' \
  | python3 -c "import json,sys,base64; open('previa.png','wb').write(base64.b64decode(json.load(sys.stdin)['result']))"
```

### Conta (API REST)

```bash
figma eu
figma pastas <id ou URL do time>
figma arquivos <id da pasta>
figma arquivo <url do arquivo>              # páginas e frames com IDs
figma exportar <url> [ids] png 2 ./saida    # formato, escala e pasta
figma comentarios <url>
figma comentar <url> "texto"
figma versoes <url>
figma api /v1/files/CHAVE/components        # chamada crua
```

A API não lista seus times nem busca arquivo por nome: você precisa do link do arquivo ou da URL do time. Ela também não cria nem edita nada no canvas; para isso existe o plugin.

## Fazer um carrossel de Instagram

O fluxo que usei, do começo ao fim:

1. **Roteiro antes da arte.** Liste os slides em texto (capa, miolo, fechamento) e ajuste ali. Mexer em texto é mais barato que mexer em layout.
2. **Slides em 1080×1350**, com margem de 90 px e texto essencial com 28 px ou mais.
3. **Montar por script.** Há três exemplos em `exemplos/`:
   - `carrossel-do-zero.js`: cria tudo do zero em qualquer arquivo. Comece por ele.
   - `carrossel-muse.js`: clona um slide modelo do arquivo e desenha "telas de aplicativo" com auto layout (balões de conversa, cartões, botões).
   - `carrossel-pecgestor.js` + `spec-exemplo.js`: montador guiado por dados. Você descreve os slides num objeto `SPEC` e ele clona quatro frames base (capa com foto, fundo claro, fundo escuro, fechamento), troca os textos, monta os cartões de dados e a barra de progresso.
4. **Exportar e olhar.** Depois de cada rodada, exporte os PNGs e confira um por um. É assim que aparecem texto cortado, sobra de espaço e desalinhamento.
5. **Passar pelo checklist** de `docs/checklist-design-instagram.md`.
6. **Exportar em tamanho cheio** e escrever a legenda.

Os exemplos `carrossel-muse.js` e `carrossel-pecgestor.js` dependem de frames que existem nos meus arquivos (IDs e nomes fixos no topo do script). Eles estão aqui como referência de técnica: troque o frame modelo pelos seus. Não testei o `carrossel-do-zero.js` nem o `spec-exemplo.js` dentro do Figma depois de escrever; os outros dois foram usados para valer.

Foto na capa pelo terminal:

```bash
{ printf 'const FOTO_B64 = "%s";\n' "$(base64 -i capa.jpg | tr -d '\n')"; cat meu-script.js; } > /tmp/run.js
figma run -f /tmp/run.js
# dentro do script:
#   const hash = figma.createImage(figma.base64Decode(FOTO_B64)).hash;
#   no.fills = [{ type: "IMAGE", imageHash: hash, scaleMode: "FILL" }];
```

Tirar o fundo liso de um mascote ou logo:

```bash
uv run --with pillow python scripts/sem_fundo.py entrada.png saida.png
```

## Usar com agentes (Claude Code, Codex, Cursor)

O `mcp.ts` é um servidor MCP (stdio, sem dependências) com quatro ferramentas:

| Ferramenta | O que faz |
|---|---|
| `figma_status` | Diz se o plugin está conectado, o arquivo e a página. Sobe o servidor local se precisar. |
| `figma_run` | Executa JavaScript da Plugin API no arquivo aberto (`codigo`; `arquivo` opcional quando há plugin aberto em mais de um). |
| `figma_ver` | Exporta um nó como PNG e devolve a imagem para o agente olhar (`no` = ID ou nome; vazio = seleção). `salvar` grava em disco também. |
| `figma_rest` | Roda os comandos da API REST (`args`, por exemplo `["arquivo", "<url>"]`). |

O servidor também manda ao agente, na conexão, as regras básicas (abrir o plugin, APIs assíncronas, conferir a imagem).

### Registrar

```bash
figma instalar            # Claude Code, Codex e Cursor, os que estiverem instalados
figma instalar codex      # só um
figma desinstalar cursor
```

O que ele faz em cada um (dá para fazer à mão também):

- **Claude Code:** `claude mcp add -s user figma-ponte -- <bun> ~/figma-ponte/mcp.ts`.
- **Codex:** `codex mcp add figma-ponte -- <bun> ~/figma-ponte/mcp.ts` e `tool_timeout_sec = 300` na seção `[mcp_servers.figma-ponte]` do `~/.codex/config.toml`, porque scripts grandes passam do limite padrão.
- **Cursor:** a entrada `figma-ponte` em `~/.cursor/mcp.json`. Reabra o Cursor depois.

O caminho do Bun vai absoluto, porque apps de interface como o Cursor não leem o PATH do shell.

### Instruções para o agente

- `AGENTS.md`: lido pelo Codex e pelo Cursor. O `CLAUDE.md` só importa esse arquivo, para o Claude Code ler o mesmo.
- `.cursor/rules/figma-ponte.mdc`: regra do Cursor com o resumo das ferramentas.
- `docs/GUIA-AGENTE.md`: o guia completo, com os tropeços de auto layout. Copie para o `AGENTS.md` ou `CLAUDE.md` de outro projeto onde for criar artes. Copie também `docs/checklist-design-instagram.md` se quiser que o agente revise as artes antes de entregar.

Agentes que rodam shell também podem usar o comando `figma` direto, sem MCP.

Um pedido que funciona bem: "Abra o `figma status`, veja os frames da página, me mostre os tópicos do carrossel sobre X e, quando eu aprovar, monte no Figma seguindo o padrão do frame Y. Exporte e confira cada slide."

## Estrutura

```
figma            CLI em bash (ponto de entrada)
servidor.ts      servidor local: POST /run, GET /status, WebSocket /ws
mcp.ts           servidor MCP (stdio) para Claude Code, Codex e Cursor
AGENTS.md        instruções para agentes (CLAUDE.md importa este)
.cursor/rules/   regra do Cursor
rest.ts          comandos da API REST
plugin/          plugin de desenvolvimento (manifest.json, code.js, ui.html)
exemplos/        scripts de carrossel
scripts/         utilitários de imagem
docs/            guia para agentes (GUIA-AGENTE.md) e checklist de design
```

## Segurança

- O plugin executa qualquer JavaScript que chegar pelo servidor local, venha do terminal ou de um agente pelo MCP. Nos agentes, deixe a aprovação de `figma_run` ligada se quiser revisar o código antes. O servidor escuta só em `127.0.0.1`, mas qualquer programa na sua máquina consegue chamar a porta 3055 enquanto ele estiver no ar. Feche o plugin ou rode `figma parar` quando não estiver usando.
- O token fica em `~/.config/figma/env`, fora do repositório. Não cole o token em chat, script ou commit.

## Licença

MIT.
