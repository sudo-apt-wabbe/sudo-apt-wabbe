"use strict";
// Visualizador 3D, botões de frente/costas e troca de drop na página inicial.

// Diz onde está o leitor de modelos 3D comprimidos (precisa vir antes do model-viewer).
self.ModelViewerElement = { dracoDecoderLocation: document.currentScript.dataset.draco };

const palco = document.querySelector("[data-palco]");

if (palco) {
  const visor = palco.querySelector("[data-visor]");
  const modelo = visor.querySelector("model-viewer");
  const foto = visor.querySelector("[data-foto]");
  const lados = palco.querySelector("[data-lados]");
  const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // A foto fica visível até o 3D carregar. Se o 3D falhar, ela continua lá.
  const mostrar3d = (sim) => {
    visor.classList.toggle("com-3d", sim);
    if (lados) lados.hidden = !sim;
  };

  if (lados) lados.hidden = true;
  if (modelo) {
    if (!semMovimento) modelo.setAttribute("auto-rotate", "");
    modelo.addEventListener("load", () => mostrar3d(true));
    modelo.addEventListener("error", () => mostrar3d(false));
  }

  lados?.addEventListener("click", (evento) => {
    const lado = evento.target.dataset.lado;
    if (!lado) return;
    modelo.removeAttribute("auto-rotate"); // a pessoa assumiu o controle
    modelo.resetTurntableRotation(0);
    modelo.cameraOrbit = `${lado} 84deg 105%`;
  });

  // --- Página da camiseta: alternar entre 3D e fotos ---
  const miniaturas = palco.querySelector(".miniaturas");
  miniaturas?.addEventListener("click", (evento) => {
    const botao = evento.target.closest("button");
    if (!botao) return;
    for (const outro of miniaturas.children) outro.setAttribute("aria-pressed", outro === botao);
    if ("ver3d" in botao.dataset) {
      mostrar3d(modelo.loaded);
    } else {
      foto.src = botao.dataset.verFoto;
      foto.alt = botao.dataset.legenda;
      mostrar3d(false);
    }
  });

  // --- Página inicial: trocar de drop muda a página inteira ---
  const drops = palco.querySelectorAll("[data-drop]");
  const nome = palco.querySelector("[data-nome]");

  const trocar = (link) => {
    const drop = link.dataset;
    for (const outro of drops) outro.removeAttribute("aria-current");
    link.setAttribute("aria-current", "true");

    document.body.style.setProperty("--cor", drop.cor);
    document.body.style.setProperty("--tinta", drop.tinta);
    nome.textContent = drop.nome;
    nome.className = `nome-gigante letra-${drop.letra}`;
    nome.style.setProperty("--letras", drop.letras);
    palco.querySelector("[data-preco]").textContent = drop.preco.trim();
    palco.querySelector("[data-ver]").href = link.href;

    foto.hidden = !drop.foto;
    if (drop.foto) foto.src = drop.foto;
    foto.alt = drop.legenda;

    mostrar3d(false);
    if (drop.modelo) {
      modelo.alt = `Camiseta ${drop.nome} em 3D`;
      modelo.src = drop.modelo;
    } else {
      modelo.removeAttribute("src");
    }
  };

  for (const link of drops) {
    link.addEventListener("click", (evento) => {
      // Ctrl/Cmd + clique continua abrindo em outra aba. Clicar no drop já aberto entra nele.
      if (evento.ctrlKey || evento.metaKey || evento.shiftKey || link.hasAttribute("aria-current")) return;
      evento.preventDefault();
      trocar(link);
    });
  }
}
