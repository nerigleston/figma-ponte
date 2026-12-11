const MODELO = await figma.getNodeByIdAsync("193:2");
const X0 = 5455, Y0 = 33100, PASSO = 1180;

for (const f of [
  { family: "Inter", style: "Regular" }, { family: "Inter", style: "Bold" },
  { family: "Martian Mono", style: "Regular" }, { family: "Familjen Grotesk", style: "Bold" },
]) await figma.loadFontAsync(f);

const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const solido = (h) => [{ type: "SOLID", color: rgb(h) }];

const SLIDES = [
  { k: "PASSO A PASSO", t: "Seu sistema dentro do WhatsApp, em 4 passos.", a: "Com o Muse, quem já vive no WhatsApp consulta o sistema sem abrir outra tela." },
  { k: "O GARGALO", t: "O pedido chega no WhatsApp e alguém copia para o sistema.", a: "Retrabalho, erro de digitação e cliente esperando enquanto a informação muda de tela." },
  { k: "PASSO 1", t: "Baixe o Muse e crie sua conta.", a: "Está na App Store e no Google Play.", tela: "lojas" },
  { k: "PASSO 2", t: "Peça no chat: “quero o Muse no WhatsApp”.", a: "Ele manda o link Conectar WhatsApp. Confirme, e o status muda para Conectado.", tela: "muse" },
  { k: "PASSO 3", t: "No WhatsApp, mande o link do MCP do seu sistema.", a: "O Muse pergunta qual MCP você quer integrar. Cole a URL que o seu sistema fornece.", tela: "mcp" },
  { k: "PASSO 4", t: "Entre com o login e a senha do sistema.", a: "O Muse usa o seu usuário e as permissões dele. Dá para desconectar quando quiser.", tela: "login" },
  { k: "O QUE MUDA", t: "Você pergunta no WhatsApp e a resposta sai do banco.", a: "“Quantos cadastros entraram hoje?” O Muse consulta o Supabase e responde com o número, sem você abrir o painel.", tela: "resultado" },
  { k: "SUA VEZ", t: "Seu sistema já tem MCP?", a: "Comenta “MUSE” que eu te mostro como ligar o seu." },
];

// ---------- peças da tela ----------
function texto(s, { tam = 30, cor = "#EBEBE1", peso = "Regular", larg = null, fam = "Inter" } = {}) {
  const t = figma.createText();
  t.fontName = { family: fam, style: peso };
  t.characters = s; t.fontSize = tam; t.fills = solido(cor);
  if (larg) { t.textAutoResize = "HEIGHT"; t.resize(larg, t.height); } else t.textAutoResize = "WIDTH_AND_HEIGHT";
  return t;
}
function af(nome, dir = "VERTICAL", { gap = 0, pad = 0, fill = null, raio = 0 } = {}) {
  const f = figma.createFrame();
  f.name = nome; f.layoutMode = dir; f.itemSpacing = gap;
  f.paddingTop = f.paddingBottom = f.paddingLeft = f.paddingRight = pad;
  f.primaryAxisSizingMode = "AUTO"; f.counterAxisSizingMode = "AUTO";
  f.fills = fill ? solido(fill) : []; f.cornerRadius = raio;
  return f;
}
function balao(s, { lado = "esq", fill = "#2A2A2A", cor = "#EBEBE1", larg = null, extra = null }) {
  const linha = af("linha-" + lado, "HORIZONTAL");
  linha.primaryAxisAlignItems = lado === "dir" ? "MAX" : "MIN";
  const b = af("balão", "VERTICAL", { gap: 10, fill, raio: 26 });
  b.paddingTop = b.paddingBottom = 16; b.paddingLeft = b.paddingRight = 24;
  b.appendChild(texto(s, { cor, larg }));
  if (extra) b.appendChild(extra);
  linha.appendChild(b);
  return linha;
}
function avatar(nomeApp, sub) {
  const linha = af("cabeçalho", "HORIZONTAL", { gap: 16 });
  linha.counterAxisAlignItems = "CENTER";
  const c = figma.createEllipse(); c.resize(60, 60); c.fills = solido("#EDE3D6"); c.name = "avatar";
  linha.appendChild(c);
  const col = af("nome", "VERTICAL", { gap: 2 });
  col.appendChild(texto(nomeApp, { tam: 28, peso: "Bold" }));
  if (sub) col.appendChild(texto(sub, { tam: 20, cor: "#8A8A84" }));
  linha.appendChild(col);
  return linha;
}
function pilula(s, { fill = "#2A2A2A", cor = "#EBEBE1", ponto = null, peso = "Regular", tam = 26 } = {}) {
  const p = af("pílula", "HORIZONTAL", { gap: 12, fill, raio: 999 });
  p.counterAxisAlignItems = "CENTER";
  p.paddingTop = p.paddingBottom = 16; p.paddingLeft = p.paddingRight = 28;
  if (ponto) { const d = figma.createEllipse(); d.resize(14, 14); d.fills = solido(ponto); p.appendChild(d); }
  p.appendChild(texto(s, { tam, cor, peso }));
  return p;
}
function campo(rotulo, valor) {
  const col = af("campo " + rotulo, "VERTICAL", { gap: 10 });
  col.appendChild(texto(rotulo, { tam: 22, cor: "#8A8A84" }));
  const caixa = af("caixa", "HORIZONTAL", { fill: "#1C1C1C", raio: 14 });
  caixa.strokes = solido("#3A3A36"); caixa.strokeWeight = 1.5;
  caixa.paddingTop = caixa.paddingBottom = 18; caixa.paddingLeft = caixa.paddingRight = 22;
  caixa.appendChild(texto(valor, { tam: 28 }));
  col.appendChild(caixa);
  
  return col;
}

function montarTela(tipo, largura, altura) {
  const wa = tipo === "mcp" || tipo === "resultado";
  const card = af("tela " + tipo, "VERTICAL", { gap: 18, pad: 32, fill: wa ? "#0B141A" : "#0E0E0E", raio: 40 });
  card.strokes = solido("#3A3A36"); card.strokeWeight = 1.5;
  card.counterAxisSizingMode = "FIXED"; card.resize(largura, 100); card.primaryAxisSizingMode = "AUTO";
  const add = (n) => { card.appendChild(n); n.layoutSizingHorizontal = "FILL"; for (const c of (n.children || [])) if (c.name === "caixa") c.layoutSizingHorizontal = "FILL"; return n; };

  if (tipo === "lojas") {
    add(avatar("Muse", "Assistente com IA"));
    const linha = af("lojas", "HORIZONTAL", { gap: 16 });
    linha.appendChild(pilula("App Store", { fill: "#EBEBE1", cor: "#111111", peso: "Bold", tam: 28 }));
    linha.appendChild(pilula("Google Play", { fill: "#EBEBE1", cor: "#111111", peso: "Bold", tam: 28 }));
    add(linha);
    add(pilula("Criar conta", { fill: "#1E6FF5", cor: "#FFFFFF", peso: "Bold" })).primaryAxisAlignItems = "CENTER";
  }
  if (tipo === "muse") {
    add(avatar("Muse", null));
    add(balao("quero o Muse no WhatsApp", { lado: "dir", fill: "#1E6FF5", cor: "#FFFFFF" }));
    add(balao("Dá sim. É só conectar pelo link abaixo.", { extra: texto("Conectar WhatsApp", { cor: "#6EA8FF", peso: "Bold" }) }));
    const l = af("status", "HORIZONTAL"); l.appendChild(pilula("WhatsApp conectado", { ponto: "#25D366" })); add(l);
  }
  if (tipo === "mcp") {
    add(avatar("Muse", "online"));
    add(balao("Qual MCP você quer integrar?", { fill: "#202C33" }));
    const url = texto("https://seusistema.com.br/mcp", { cor: "#53BDEB" });
    url.textDecoration = "UNDERLINE";
    const linha = af("linha-dir", "HORIZONTAL"); linha.primaryAxisAlignItems = "MAX";
    const b = af("balão", "VERTICAL", { fill: "#005C4B", raio: 26 });
    b.paddingTop = b.paddingBottom = 16; b.paddingLeft = b.paddingRight = 24;
    b.appendChild(url); linha.appendChild(b); add(linha);
    add(balao("Encontrei o MCP. Agora entre com o login do seu sistema.", { fill: "#202C33", larg: 620 }));
  }
  if (tipo === "login") {
    add(texto("Entrar no seu sistema", { tam: 34, peso: "Bold" }));
    add(campo("E-mail", "voce@empresa.com.br"));
    add(campo("Senha", "••••••••••"));
    add(pilula("Autorizar e entrar", { fill: "#1E6FF5", cor: "#FFFFFF", peso: "Bold" })).primaryAxisAlignItems = "CENTER";
  }
  if (tipo === "resultado") {
    add(avatar("Muse", "online"));
    add(balao("Quantos cadastros entraram hoje?", { lado: "dir", fill: "#005C4B" }));
    add(balao("Hoje entraram 37 cadastros, 12 a mais que ontem.", { fill: "#202C33", larg: 620, extra: texto("Fonte: tabela de usuários no Supabase", { tam: 22, cor: "#8A8A84" }) }));
  }
  return card;
}

// ---------- slides ----------
for (const v of figma.currentPage.children.filter(n => /^muse-0\d$/.test(n.name))) v.remove();
const criados = [];
const avisos = [];
for (let i = 0; i < SLIDES.length; i++) {
  const s = SLIDES[i];
  const f = MODELO.clone();
  figma.currentPage.appendChild(f);
  f.name = "muse-0" + (i + 1);
  f.x = X0 + i * PASSO; f.y = Y0;

  const [, , kick, tit, apoio, , , cont] = f.children;
  kick.characters = s.k; kick.name = "etiqueta";
  tit.characters = s.t; tit.name = "título";
  apoio.characters = s.a; apoio.name = "apoio";
  cont.characters = String(i + 1).padStart(2, "0") + "/" + String(SLIDES.length).padStart(2, "0");
  cont.x = 990 - cont.width;
  apoio.y = tit.y + tit.height + 52;

  if (s.tela) {
    const topo = Math.round(apoio.y + apoio.height + 56);
    const alt = 1130 - topo;
        const card = montarTela(s.tela, 900, alt);
    f.appendChild(card);
    card.x = 90; card.y = topo;
    if (card.height > alt) avisos.push(f.name + ': tela com ' + Math.round(card.height) + 'px, cabe ' + alt);
  }
  criados.push(f);
}
figma.viewport.scrollAndZoomIntoView(criados);
return { criados: criados.map(c => ({ id: c.id, nome: c.name })), avisos };
