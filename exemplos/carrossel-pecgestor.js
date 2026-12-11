// Monta um carrossel no padrão PecGestor a partir de SPEC (definido antes deste código).
// SPEC = { prefixo, tema, y, slides: [ {tipo:"capa"|"creme"|"verde"|"cta", ...} ] }
// Bases no arquivo Pecgestor, página Posts: arroba-01 (capa com foto), arroba-02 (creme), arroba-05 (verde), arroba-09 (CTA).

for (const fn of [
  { family: "Inter", style: "Regular" }, { family: "Inter", style: "Medium" }, { family: "Inter", style: "Semi Bold" },
  { family: "Inter", style: "Bold" }, { family: "Archivo", style: "Bold" },
]) await figma.loadFontAsync(fn);

const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const solido = (h) => [{ type: "SOLID", color: rgb(h) }];
const C = { laranja: "#c45227", verde: "#0b3520", creme: "#faf8f4", tituloCreme: "#14201a", apoioCreme: "#4b5563", apoioVerde: "#b9c6be", cinza: "#6b7280", linha: "#e5e7eb", valor: "#1f2937" };
const pagina = figma.currentPage;
const base = (nome) => pagina.children.find((n) => n.name === nome);
const BASES = { capa: base("arroba-01"), creme: base("arroba-02"), verde: base("arroba-05"), cta: base("arroba-09") };

// apaga versão anterior deste carrossel
for (const n of pagina.children.filter((n) => n.name.startsWith(SPEC.prefixo + "-"))) n.remove();

const N = SPEC.slides.length;
const avisos = [];

function texto(s, { fam = "Inter", peso = "Regular", tam = 34, cor = "#ffffff", lh = null, ls = 0, larg = 900 } = {}) {
  const t = figma.createText();
  t.fontName = { family: fam, style: peso }; t.characters = s; t.fontSize = tam; t.fills = solido(cor);
  if (lh) t.lineHeight = { unit: "PERCENT", value: lh };
  t.letterSpacing = { unit: "PERCENT", value: ls };
  t.textAutoResize = "HEIGHT"; t.resize(larg, t.height);
  return t;
}
function destacar(t, trecho, cor = C.laranja) {
  if (!trecho) return;
  const i = t.characters.indexOf(trecho);
  if (i < 0) { avisos.push("trecho não encontrado: " + trecho); return; }
  t.setRangeFills(i, i + trecho.length, solido(cor));
}
function af(nome, dir, gap = 0) {
  const f = figma.createFrame(); f.name = nome; f.layoutMode = dir; f.itemSpacing = gap; f.fills = [];
  f.primaryAxisSizingMode = "AUTO"; f.counterAxisSizingMode = "AUTO"; return f;
}
function pilula(s, cheia) {
  const p = af("pill", "HORIZONTAL");
  p.paddingTop = p.paddingBottom = 10; p.paddingLeft = p.paddingRight = 24; p.cornerRadius = 999;
  if (cheia) p.fills = solido(C.laranja); else { p.strokes = solido(C.laranja); p.strokeWeight = 2; }
  const t = figma.createText(); t.fontName = { family: "Inter", style: "Semi Bold" }; t.characters = s; t.fontSize = 26;
  t.fills = solido(cheia ? "#ffffff" : C.laranja); p.appendChild(t); return p;
}
function cartao(c) {
  const k = af("cartão", "VERTICAL", 22);
  k.fills = solido("#ffffff"); k.cornerRadius = 8;
  k.paddingTop = k.paddingBottom = 44; k.paddingLeft = k.paddingRight = 48;
  k.effects = [{ type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.08 }, offset: { x: 0, y: 6 }, radius: 18, spread: 0, visible: true, blendMode: "NORMAL" }];
  if (c.rotulo) k.appendChild(texto(c.rotulo, { peso: "Semi Bold", tam: 26, cor: C.cinza, ls: 4, larg: 804 }));
  for (const lin of c.linhas) {
    if (lin === "---") { const r = figma.createRectangle(); r.resize(804, 2); r.fills = solido(C.linha); k.appendChild(r); continue; }
    const [rot, val, extra, forte] = lin;
    const l = af("linha", "HORIZONTAL", 16); l.counterAxisAlignItems = "CENTER";
    const a = figma.createText(); a.fontName = { family: "Inter", style: "Regular" }; a.characters = rot; a.fontSize = 36; a.fills = solido("#4b5563");
    const v = figma.createText(); v.fontName = { family: "Inter", style: forte ? "Bold" : "Semi Bold" }; v.characters = val; v.fontSize = forte ? 44 : 36; v.fills = solido(forte ? "#111827" : C.valor);
    l.appendChild(a); l.appendChild(v);
    if (extra) {
      const e = figma.createText(); e.fontName = { family: "Inter", style: "Semi Bold" }; e.characters = extra; e.fontSize = 30;
      e.fills = solido(extra.trim().startsWith("−") || extra.trim().startsWith("-") ? "#b42318" : "#15803d"); l.appendChild(e);
    }
    k.appendChild(l); l.layoutSizingHorizontal = "FILL"; a.layoutGrow = 1;
  }
  if (c.fonte) k.appendChild(texto(c.fonte, { tam: 28, cor: C.cinza, larg: 804, lh: 140 }));
  return k;
}
function barra(f, i, tipo) {
  const rs = f.children.filter((c) => c.type === "RECTANGLE" && Math.round(c.height) === 6);
  const feito = rs.find((r) => JSON.stringify(r.fills) === JSON.stringify(solido(C.laranja)) || (r.fills[0] && r.fills[0].color && Math.round(r.fills[0].color.r * 255) === 196));
  const futuro = rs.find((r) => r !== feito && !(r.fills[0] && r.fills[0].color && Math.round(r.fills[0].color.r * 255) === 196));
  const protoFeito = { fills: feito.fills, opacity: feito.opacity };
  const protoFuturo = futuro ? { fills: futuro.fills, opacity: futuro.opacity } : { fills: solido(tipo === "creme" ? C.linha : "#ffffff"), opacity: 0.25 };
  for (const r of rs) r.remove();
  const w = (900 - (N - 1) * 8) / N;
  for (let j = 0; j < N; j++) {
    const r = figma.createRectangle(); r.name = "progresso"; r.resize(w, 6); r.x = 90 + j * (w + 8); r.y = 70;
    const p = j <= i ? protoFeito : protoFuturo; r.fills = p.fills; r.opacity = p.opacity;
    f.insertChild(1, r);
  }
}

const criados = [];
for (let i = 0; i < N; i++) {
  const s = SPEC.slides[i];
  const f = BASES[s.tipo].clone();
  pagina.appendChild(f);
  f.name = SPEC.prefixo + "-" + String(i + 1).padStart(2, "0");
  f.x = i * 1180; f.y = SPEC.y;
  const escuro = s.tipo !== "creme";

  // cabeçalho, contador e progresso
  const textos = f.children.filter((c) => c.type === "TEXT");
  const cab = textos.find((t) => t.characters.startsWith("PECGESTOR"));
  const cont = textos.find((t) => /^\d\d\/\d\d$/.test(t.characters));
  cab.characters = "PECGESTOR · " + SPEC.tema;
  cont.characters = (i === 0 ? "ARRASTE →   " : "") + String(i + 1).padStart(2, "0") + "/" + String(N).padStart(2, "0");
  barra(f, i, s.tipo);

  // remove conteúdo da base (mantém foto, overlay, logo, site, cabeçalho, contador, progresso)
  const manter = (c) => ["FOTO", "overlay", "logo", "progresso"].includes(c.name) || c === cab || c === cont || (c.type === "TEXT" && c.characters === "pecgestor.com.br") || (c.type === "RECTANGLE" && c.y === 0 && c.width === 1080);
  for (const c of [...f.children]) if (!manter(c)) c.remove();

  if (s.tipo === "capa") {
    // Capa chamativa: foto própria (FOTO_B64), degradê forte, número gigante e título.
    const foto = f.children.find((c) => c.name === "FOTO"), ov = f.children.find((c) => c.name === "overlay");
    if (typeof FOTO_B64 !== "undefined" && FOTO_B64) {
      foto.fills = [{ type: "IMAGE", imageHash: figma.createImage(figma.base64Decode(FOTO_B64)).hash, scaleMode: "FILL" }];
      const hFoto = s.fotoModo === "topo" ? 760 : 1350;
      foto.resize(1080, hFoto); foto.y = 0; ov.resize(1080, hFoto); ov.y = 0;
      const v = rgb(C.verde), k = s.fotoModo === "topo" ? 1 : 760 / 1350;
      // escuro no topo (cabeçalho legível), foto aberta no meio, verde sólido onde entra o texto
      ov.fills = [{ type: "GRADIENT_LINEAR", gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [
        { position: 0, color: { ...v, a: 0.95 } }, { position: 0.13 * k, color: { ...v, a: 0.7 } }, { position: 0.27 * k, color: { ...v, a: 0.12 } },
        { position: 0.6 * k, color: { ...v, a: 0.25 } }, { position: 0.92 * k, color: { ...v, a: 0.96 } },
        { position: 1, color: { ...v, a: s.fotoModo === "topo" ? 1 : 0.97 } }] }];
    }
    const bloco = af("conteúdo", "VERTICAL", 20);
    bloco.appendChild(pilula(s.pill, true));
    if (s.numero) {
      const n = figma.createText(); n.name = "número"; n.fontName = { family: "Archivo", style: "Bold" };
      n.characters = s.numero; n.fills = solido("#ffffff"); n.letterSpacing = { unit: "PERCENT", value: -3 };
      n.lineHeight = { unit: "PERCENT", value: 100 };
      let tam = 210; n.fontSize = tam;
      while (n.width > 900 && tam > 90) { tam -= 4; n.fontSize = tam; }
      bloco.appendChild(n);
    }
    const t = texto(s.titulo, { fam: "Archivo", peso: "Bold", tam: s.numero ? 72 : 96, cor: "#ffffff", lh: 106 });
    destacar(t, s.destaque); bloco.appendChild(t);
    f.appendChild(bloco); bloco.x = 90; bloco.y = 1150 - bloco.height;
  } else {
    const bloco = af("conteúdo", "VERTICAL", s.gap || 36);
    if (s.pill) bloco.appendChild(pilula(s.pill, false));
    if (s.numero) {
      const n = texto(s.numero, { fam: "Archivo", peso: "Bold", tam: s.tamNumero || 150, cor: C.laranja, lh: 100, ls: -2 });
      bloco.appendChild(n);
    }
    if (s.titulo) {
      const t = texto(s.titulo, { fam: "Archivo", peso: "Bold", tam: s.tamTitulo || (s.tipo === "cta" ? 92 : 64), cor: escuro ? "#ffffff" : C.tituloCreme, lh: 108 });
      destacar(t, s.destaque); bloco.appendChild(t);
    }
    if (s.apoio) bloco.appendChild(texto(s.apoio, { tam: s.tipo === "cta" ? 40 : 34, cor: s.tipo === "cta" ? "#ffffff" : (escuro ? C.apoioVerde : C.apoioCreme), lh: 145 }));
    if (s.nota) bloco.appendChild(texto(s.nota, { tam: 30, cor: C.apoioVerde, lh: 145 }));
    if (s.cartao) bloco.appendChild(cartao(s.cartao));
    if (s.botao) {
      const b = af("btn", "HORIZONTAL"); b.fills = solido(C.laranja); b.cornerRadius = 4;
      b.paddingTop = b.paddingBottom = 22; b.paddingLeft = b.paddingRight = 36;
      const bt = figma.createText(); bt.fontName = { family: "Inter", style: "Semi Bold" }; bt.characters = s.botao; bt.fontSize = 30; bt.fills = solido("#ffffff");
      b.appendChild(bt); bloco.appendChild(b);
    }
    f.appendChild(bloco); bloco.x = 90; bloco.y = s.topo || 190;
    // pouco conteúdo: centraliza na vertical entre o cabeçalho (190) e o limite acima do logo (1150)
    if (!s.topo && bloco.y + bloco.height < 1080) bloco.y = Math.round(190 + (1150 - 190 - bloco.height) / 2);
    if (s.topo && bloco.y + bloco.height < 1080) bloco.y = Math.round(190 + (1150 - 190 - bloco.height) / 2);
    const fim = bloco.y + bloco.height;
    if (fim > 1150) avisos.push(f.name + ": conteúdo termina em " + Math.round(fim) + " (limite 1150)");
    if (fim < 1000 && bloco.y <= 190) avisos.push(f.name + ": sobra espaço, termina em " + Math.round(fim));
  }
  criados.push(f);
}
figma.viewport.scrollAndZoomIntoView(criados);
return { criados: criados.map((c) => c.name), avisos };
