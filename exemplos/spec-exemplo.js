// Exemplo de SPEC para o montador exemplos/carrossel-pecgestor.js. Os dados são inventados.
// Uso:  cat exemplos/spec-exemplo.js exemplos/carrossel-pecgestor.js > /tmp/run.js && figma run -f /tmp/run.js
// Com foto na capa, acrescente antes:  const FOTO_B64 = "<base64 do jpg>";
const SPEC = {
  prefixo: "exemplo", tema: "EXEMPLO", y: 20000,
  slides: [
    { tipo: "capa", fotoModo: "topo", pill: "Panorama · mês", numero: "R$ 100,00", titulo: "A frase da capa,\ncom o gancho no fim.", destaque: "com o gancho no fim." },
    { tipo: "creme", pill: "Etiqueta", numero: "+12%",
      titulo: "é a frase que explica o número grande.", destaque: "o número grande.",
      cartao: { rotulo: "TÍTULO DO CARTÃO", linhas: [["Linha um", "R$ 10,00"], ["Linha dois", "R$ 20,00", "+5%"], "---", ["Total", "R$ 30,00", null, true]],
        fonte: "Fonte: veículo (dd/mm)" } },
    { tipo: "verde", pill: "Outra etiqueta", titulo: "Slide sem número, só título e apoio.", destaque: "só título e apoio.", tamTitulo: 88,
      apoio: "Texto de apoio em uma ou duas linhas.",
      cartao: { rotulo: "DADOS", linhas: [["Item A", "valor A"], ["Item B", "valor B", null, true]], fonte: "Fonte: veículo (dd/mm)" } },
    { tipo: "cta", titulo: "A pergunta final para o leitor?", destaque: "para o leitor?",
      apoio: "Comenta X. E salva para usar depois.", nota: "Uma linha sobre o produto.", botao: "Peça uma demonstração" },
  ],
};
