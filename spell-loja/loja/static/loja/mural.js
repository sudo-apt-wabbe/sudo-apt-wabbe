"use strict";
// Painéis de foto da página inicial: a fileira anda com a rolagem e cada painel se curva conforme a posição.

const mural = document.querySelector("[data-mural]");

if (mural && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const fila = mural.querySelector("[data-paineis]");
  const tarja = mural.querySelector("[data-tarja]");
  const paineis = [...fila.children];
  const comMouse = matchMedia("(pointer: fine)").matches;
  let pedido = 0;

  const arrumar = () => {
    pedido = 0;
    const area = mural.getBoundingClientRect();
    const andou = Math.min(Math.max((innerHeight - area.top) / (innerHeight + area.height), 0), 1);
    tarja.style.transform = `translateX(${-andou * 35}%)`;
    // Com mouse a rolagem da página leva a fileira. No toque a pessoa arrasta com o dedo.
    if (comMouse && !fila.matches(":focus-within")) {
      const sobra = fila.scrollWidth - fila.clientWidth;
      fila.scrollLeft = sobra * Math.min(Math.max((andou - 0.25) / 0.5, 0), 1);
    }
    for (const painel of paineis) {
      const { left, width } = painel.getBoundingClientRect();
      const lado = Math.min(Math.max((left + width / 2) / innerWidth - 0.5, -0.8), 0.8);
      painel.firstElementChild.style.transform = `perspective(60rem) rotateY(${-lado * 46}deg) translateZ(${-Math.abs(lado) * 5}rem)`;
    }
  };
  const pedir = () => { pedido ||= requestAnimationFrame(arrumar); };
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir);
  fila.addEventListener("scroll", pedir, { passive: true });
  arrumar();
}
