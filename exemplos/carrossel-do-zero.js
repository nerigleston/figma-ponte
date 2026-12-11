// Carrossel simples criado do zero, sem depender de nenhum frame existente.
// Rode com o plugin aberto em qualquer arquivo de design:  figma run -f exemplos/carrossel-do-zero.js
// Rodar de novo apaga os slides "exemplo-NN" e recria. Troque SLIDES, cores e fontes pelos seus.

const SLIDES = [
  { etiqueta: "PASSO A PASSO", titulo: "Seu título de capa em uma frase.", destaque: "em uma frase.", apoio: "Uma linha que promete o que a pessoa ganha arrastando." },
  { etiqueta: "PASSO 1", titulo: "Uma ideia por slide.", destaque: "Uma ideia", apoio: "O título precisa fazer sentido sozinho, sem depender do slide anterior." },
  { etiqueta: "SUA VEZ", titulo: "Termine pedindo uma ação específica.", destaque: "ação específica.", apoio: "Exemplo: comenta a palavra X, ou salva para usar depois." },
];
const COR = { fundo: "#0b3520", texto: "#ffffff", apoio: "#b9c6be", destaque: "#c45227" };
const PREFIXO = "exemplo", L = 1080, A = 1350, MARGEM = 90;

await figma.loadFontAsync({ family: "Inter", style: "Regular" });
await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });
await figma.loadFontAsync({ family: "Inter", style: "Bold" });

const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const solido = (h) => [{ type: "SOLID", color: rgb(h) }];
const pagina = figma.currentPage;

for (const n of pagina.children.filter((n) => n.name.startsWith(PREFIXO + "-"))) n.remove();
// põe os slides abaixo de tudo que já existe na página
const y0 = pagina.children.reduce((m, n) => Math.max(m, n.y + n.height), 0) + 200;

function texto(pai, s, x, y, { estilo = "Regular", tam = 34, cor = COR.texto, larg = L - 2 * MARGEM, direita = false } = {}) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: estilo };
  t.characters = s; t.fontSize = tam; t.fills = solido(cor);
  t.textAutoResize = "HEIGHT"; t.resize(larg, t.height);
  if (direita) t.textAlignHorizontal = "RIGHT";
  pai.appendChild(t); t.x = x; t.y = y;
  return t;
}

const criados = [];
for (let i = 0; i < SLIDES.length; i++) {
  const s = SLIDES[i], n = SLIDES.length;
  const f = figma.createFrame();
  f.name = PREFIXO + "-" + String(i + 1).padStart(2, "0");
  f.resize(L, A); f.x = i * (L + 100); f.y = y0; f.fills = solido(COR.fundo);
  pagina.appendChild(f);

  // barra de progresso
  const w = (L - 2 * MARGEM - (n - 1) * 8) / n;
  for (let j = 0; j < n; j++) {
    const r = figma.createRectangle(); r.resize(w, 6); r.fills = solido(j <= i ? COR.destaque : COR.texto);
    r.opacity = j <= i ? 1 : 0.25; f.appendChild(r); r.x = MARGEM + j * (w + 8); r.y = 70;
  }
  // etiqueta e contador (na capa, o aviso de arrastar)
  texto(f, s.etiqueta, MARGEM, 106, { estilo: "Semi Bold", tam: 22, cor: COR.apoio, larg: 500 });
  const cont = (i === 0 ? "ARRASTE →   " : "") + String(i + 1).padStart(2, "0") + "/" + String(n).padStart(2, "0");
  texto(f, cont, L - MARGEM - 400, 106, { estilo: "Semi Bold", tam: 22, cor: COR.apoio, larg: 400, direita: true });

  // título com um trecho em cor de destaque, e o apoio logo abaixo
  const t = texto(f, s.titulo, MARGEM, 420, { estilo: "Bold", tam: 88 });
  t.lineHeight = { unit: "PERCENT", value: 108 };
  const p = s.titulo.indexOf(s.destaque);
  if (p >= 0) t.setRangeFills(p, p + s.destaque.length, solido(COR.destaque));
  texto(f, s.apoio, MARGEM, t.y + t.height + 40, { tam: 36, cor: COR.apoio });

  criados.push(f);
}
figma.viewport.scrollAndZoomIntoView(criados);
return criados.map((c) => c.name);
