"use strict";
// Visualizador 3D da página da camiseta: girar, frente/costas e fotos.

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
  const capa = foto && { src: foto.src, alt: foto.alt };
  let quer3d = true; // se a pessoa escolheu uma foto, o 3D que terminar de carregar não toma o lugar dela
  if (modelo) {
    if (!semMovimento) modelo.setAttribute("auto-rotate", "");
    modelo.addEventListener("load", () => mostrar3d(quer3d));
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
    quer3d = botao.hasAttribute("data-ver-3d");
    if (quer3d) {
      if (foto) Object.assign(foto, capa); // enquanto o 3D carrega, fica a foto de capa
      mostrar3d(modelo.loaded);
    } else {
      foto.src = botao.dataset.verFoto;
      foto.alt = botao.dataset.legenda;
      mostrar3d(false);
    }
  });
}
