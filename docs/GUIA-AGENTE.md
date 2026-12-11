# Guia para o agente: Figma pelo terminal (figma-ponte)

Vale para qualquer agente: Claude Code, Codex, Cursor ou outro. Há dois jeitos de usar a ponte, e as regras abaixo valem para os dois:

- **Ferramentas MCP** (`figma_status`, `figma_run`, `figma_ver`, `figma_rest`), depois de `figma instalar`. É o caminho mais simples: `figma_ver` devolve a imagem do quadro direto para o agente olhar.
- **Comando `figma` no terminal**, para agentes que rodam shell. Rodar `figma` sem argumentos mostra a ajuda.

Ajuste os caminhos se o repositório não estiver em `~/figma-ponte`.

| MCP | Terminal |
|---|---|
| `figma_status` | `figma status` |
| `figma_run` com `codigo` e `arquivo` | `FIGMA_ARQUIVO=Nome figma run -f script.js` |
| `figma_ver` com `no` | `exportAsync` + `base64Encode` num `figma run`, decodificado em disco |
| `figma_rest` com `args` | `figma eu`, `figma arquivo <url>`, `figma exportar ...` |

## Duas vias

**1. Canvas (criar e editar): plugin "Ponte Terminal" + servidor local**
- `figma status` mostra `{conectado, arquivo, pagina}`. `figma run '<js>'`, `figma run -f arq.js` ou stdin executa JS da Plugin API dentro do arquivo aberto. Use `return` para devolver valor e `log()` para imprimir. Nós voltam como `{id, name, type}`.
- O servidor sobe sozinho em segundo plano no primeiro `figma status` ou `figma run` (log em `$TMPDIR/figma-ponte.log`). `figma parar` derruba.
- Precisa do Figma desktop com o arquivo aberto e a janelinha do plugin aberta: Plugins → Development → Ponte Terminal, ou `⌥⌘P`. O plugin fecha ao trocar de arquivo. Se `conectado:false`, peça ao usuário para abrir.
- O plugin age como a conta logada no app, não pelo token.
- `documentAccess: dynamic-page`: use APIs assíncronas (`getNodeByIdAsync`, `figma.loadAllPagesAsync()`, `setCurrentPageAsync`). Carregue a fonte antes de editar texto: `await figma.loadFontAsync(t.fontName)`.
- Ver o resultado: pelo MCP, `figma_ver` com o ID ou o nome do quadro. Pelo terminal, `n.exportAsync({format:"PNG", constraint:{type:"SCALE", value:0.4}})` + `figma.base64Encode(bytes)`. Decodifique com python num diretório temporário e abra a imagem. Funciona sem token.

**2. Conta (ler, exportar, comentar): API REST**
- Token em `~/.config/figma/env` (`FIGMA_TOKEN`; outras contas em `FIGMA_TOKEN_<NOME>`, usadas com `--conta <nome>`). Nunca mostre o token.
- Comandos: `eu`, `pastas [time]`, `subpastas <id>`, `arquivos <pasta>`, `arquivo <url|chave>`, `nos`, `exportar <url> [ids] [png|svg|jpg|pdf] [escala] [pasta]`, `comentarios`, `comentar`, `versoes`, `abrir <url>`, `api <caminho>`. `--json` devolve a resposta crua.
- A API não lista times nem busca arquivo por nome: precisa do link do arquivo ou da URL do time. Não cria nem edita nada no canvas.

## Como trabalhar numa arte

1. Antes de montar, mostre os tópicos dos slides em texto e espere o ajuste do usuário.
2. Inspecione um frame existente para copiar o padrão (posições, fontes, cores) antes de criar: leia `children` com `x`, `y`, `fontName`, `fontSize`, `fills`.
3. Prefira `clone()` de um slide modelo e troque só o conteúdo. Ponha o novo abaixo do último da página, sem mexer no que existe.
4. Faça o script idempotente: apague pelos nomes os nós da rodada anterior antes de recriar. O script não é atômico; um erro no meio deixa metade aplicada.
5. Exporte PNG e olhe cada slide antes de dizer que terminou. Para muitos slides, monte uma folha de contato.
6. Passe pelo checklist de `checklist-design-instagram.md` e diga o que ajustou.
7. Não repita a mesma foto em posts diferentes. Se faltar imagem, peça ao usuário.

## Tropeços que já custaram tempo

- Alinhar à direita dentro de auto layout: linha horizontal com `primaryAxisAlignItems = "MAX"` e `layoutSizingHorizontal = "FILL"` **depois** do `appendChild`. `layoutAlign = "STRETCH"` sozinho não alarga um frame que abraça o conteúdo.
- Botão ou ícone de tamanho fixo dentro de auto layout: `layoutSizingHorizontal = "FIXED"` e `layoutSizingVertical = "FIXED"`, depois `resize(w, h)`. Sem isso ele é esmagado.
- Empurrar algo para o fim de uma linha: um frame vazio com `layoutGrow = 1`, ou `layoutGrow = 1` no texto da esquerda.
- Elemento posicionado à mão (linha de timeline, seta) desalinha quando você muda fonte ou espaçamento. Recalcule a posição por `absoluteBoundingBox` depois de qualquer mudança de layout.
- Texto com largura fixa: `textAutoResize = "HEIGHT"` e depois `resize(largura, t.height)`. Confira se a largura ficou, porque às vezes não persiste na primeira vez.
- Destaque de cor num trecho do título: `t.setRangeFills(inicio, fim, fills)`.
- Imagem: `figma.createImage(figma.base64Decode(b64)).hash` e use em `fills` com `type: "IMAGE"`. SVG: `figma.createNodeFromSvg(svg)`.
- Ao gerar JS por heredoc de shell sem aspas, `\n` vira quebra de linha real e quebra a string. Use heredoc com aspas (`<<'EOF'`) ou monte o texto com `["a","b"].join(String.fromCharCode(10))`.
- Texto dentro de "tela desenhada" com no mínimo 28 px. Menos que isso some no feed.
- Foto com menos de 1080 px de largura não aguenta a capa inteira. Use só numa faixa no topo, com degradê para a cor de fundo.
- Capa precisa chamar atenção: um número ou promessa bem grande, título curto com destaque de cor e aviso de arrastar.
- Tela de aplicativo: desenhe com frames e auto layout em vez de colar print.
