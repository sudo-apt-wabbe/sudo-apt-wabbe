// Página da camiseta: rolar a página gira a peça e para em cada detalhe.
import { PerspectiveCamera, Group, Scene } from "./vendor/three-loja.min.js";
import {
  acenderLuzes, aproximar, criarDesenhista, criarFaiscas, criarLeitor, limitar, novaCor, novaLuz, semMovimento,
  suavizar, telaPequena, vestirLuz,
} from "./camiseta3d.js";

// ---------- Ajustes que você pode mexer ----------
// giro: 0 = frente, 0.5 = costas, 1 = volta completa. x e y: ponto da camiseta que fica no meio. zoom: 1 = inteira.
const VISTAS = {
  inicio: { giro: -0.07, inclina: -0.09, x: 0, y: 0, zoom: 1.12 },
  frente: { giro: 0.03, inclina: 0.05, x: 0, y: 0.16, zoom: 2.1 },
  costas: { giro: 0.47, inclina: -0.04, x: 0, y: 0.08, zoom: 1.55 },
  mangas: { giro: 0.82, inclina: 0.08, x: 0.2, y: 0.08, zoom: 2.3 },
  caimento: { giro: 1.08, inclina: 0.06, x: 0, y: 0, zoom: 1.06 },
};

const secao = document.querySelector("[data-historia]");
const desenhista = criarDesenhista(secao.querySelector("[data-tela]"));
if (desenhista) contar();
else secao.hidden = true; // sem 3D neste aparelho: a página começa direto na compra

function contar() {
  const tela = desenhista.domElement;
  const paradas = [...secao.querySelectorAll("[data-parada]")];
  const botoes = [...secao.querySelectorAll("[data-ir]")];
  const andamento = secao.querySelector("[data-andamento]");
  const vistas = paradas.map((p) => VISTAS[p.dataset.parada]);
  const ultima = paradas.length - 1;

  const cena = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.05, 40);
  acenderLuzes(cena);
  const cor = novaCor(secao.dataset.cor);
  const luz = novaLuz(cor);
  luz.frente.value = 1;
  luz.contorno.value = 1;
  const faiscas = criarFaiscas(cor, telaPequena ? 35 : 70);
  const lugar = new Group(); // põe o detalhe no meio
  const giro = new Group();
  lugar.add(giro);
  cena.add(lugar, faiscas);

  let chegou = 0; // vai de 0 a 1 quando a camiseta termina de baixar
  let pronta = false;
  criarLeitor(document.getElementById("historia-js").dataset.draco)({ modelo: secao.dataset.modelo }).then((camiseta) => {
    giro.add(vestirLuz(camiseta, luz));
    pronta = true;
  });

  let alta = false;
  let alturaVisivel = 1.5;
  const ajustarTela = () => {
    const { clientWidth: largura, clientHeight: altura } = tela;
    if (!largura || !altura) return;
    desenhista.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    alta = camera.aspect < 1;
    alturaVisivel = Math.max(1.55, 1.3 / camera.aspect);
    camera.position.z = alturaVisivel / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.updateProjectionMatrix();
  };

  const lerPosicao = () => {
    const caminho = secao.offsetHeight - innerHeight;
    return limitar((scrollY - secao.offsetTop) / caminho, 0, 1) * ultima;
  };
  // Fica um tempo parada em cada detalhe e gira entre um e outro.
  const comPausa = (p) => Math.floor(p) + suavizar(limitar(((p % 1) - 0.2) / 0.6, 0, 1));
  const entre = (campo, p) => {
    const a = vistas[Math.floor(p)][campo];
    const b = vistas[Math.min(Math.floor(p) + 1, ultima)][campo];
    return a + (b - a) * (p % 1);
  };

  const olhar = { x: 0, alvo: 0 };
  if (!telaPequena && !semMovimento) {
    addEventListener("pointermove", (evento) => { olhar.alvo = evento.clientX / innerWidth - 0.5; });
  }

  let mostrada = lerPosicao();
  let marcada = -1;
  let ligada = false;
  let antes = performance.now();
  const quadro = (agora) => {
    if (!ligada) return;
    requestAnimationFrame(quadro);
    const dt = Math.min((agora - antes) / 1000, 0.05);
    antes = agora;
    const lida = lerPosicao();
    mostrada = aproximar(mostrada, lida, 7, dt);
    if (Math.abs(mostrada - lida) < 0.0005) mostrada = lida;
    const p = comPausa(mostrada);
    if (pronta) chegou = aproximar(chegou, 1, 3.5, dt);

    const segundos = semMovimento ? 0 : agora / 1000;
    olhar.x = aproximar(olhar.x, olhar.alvo, 4, dt);
    const zoom = entre("zoom", p) * (0.7 + chegou * 0.3);
    giro.rotation.y = entre("giro", p) * Math.PI * 2 + olhar.x * 0.35 + Math.sin(segundos * 0.6) * 0.04 - (1 - chegou) * 2;
    lugar.rotation.z = entre("inclina", p);
    // Em tela larga a camiseta fica à direita do texto. No celular, em cima dele.
    const largura = alturaVisivel * camera.aspect;
    lugar.scale.setScalar(zoom);
    lugar.position.set(
      (alta ? 0 : largura * 0.15) - entre("x", p) * zoom,
      (alta ? alturaVisivel * 0.13 : 0.03) - entre("y", p) * zoom + Math.sin(segundos * 0.9) * 0.012 - (1 - chegou) * 0.5, 0);
    giro.visible = chegou > 0.01;

    paradas.forEach((parada, i) => {
      const longe = p - i;
      parada.style.opacity = limitar(1 - Math.abs(longe) * 2.6, 0, 1);
      parada.style.transform = `translateY(${-longe * 5}rem)`;
      parada.style.visibility = Math.abs(longe) < 0.4 ? "visible" : "hidden";
    });
    andamento.style.transform = `scaleX(${ultima ? mostrada / ultima : 1})`;
    const agoraEm = Math.round(p);
    if (agoraEm !== marcada) {
      marcada = agoraEm;
      botoes.forEach((botao, i) => botao.setAttribute("aria-current", i === agoraEm));
    }
    faiscas.material.uniforms.tempo.value = segundos;
    faiscas.material.uniforms.escala.value = tela.clientHeight * desenhista.getPixelRatio() * 0.07;
    desenhista.render(cena, camera);
  };

  new IntersectionObserver(([entrada]) => {
    if (entrada.isIntersecting && !ligada) {
      antes = performance.now();
      requestAnimationFrame(quadro);
    }
    ligada = entrada.isIntersecting;
  }).observe(secao);
  new ResizeObserver(ajustarTela).observe(tela);
  ajustarTela();

  secao.querySelector(".marcadores").addEventListener("click", (evento) => {
    const botao = evento.target.closest("[data-ir]");
    if (!botao) return;
    const caminho = secao.offsetHeight - innerHeight;
    scrollTo({ top: secao.offsetTop + caminho * (ultima ? Number(botao.dataset.ir) / ultima : 0), behavior: semMovimento ? "instant" : "smooth" });
  });
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}
