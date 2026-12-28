// Roleta 3D da página inicial.
// Rolar a página gira a roleta: cada PASSO de rolagem troca a camiseta em destaque.
import { Color, Group, PerspectiveCamera, Raycaster, Scene, Vector2 } from "./vendor/three-loja.min.js";
import {
  acenderLuzes, aproximar, criarDesenhista, criarFaiscas, criarLeitor, limitar, novaCor, novaLuz, resto,
  semMovimento, suavizar, telaPequena, vestirLuz,
} from "./camiseta3d.js";
import { criarRajadas, DIRECAO, FORCA } from "./vento.js";
import { criarEstrela, criarPortal } from "./estrela.js";

// ---------- Ajustes que você pode mexer ----------
const PASSO_MOUSE = 200;      // quantos pixels de rolagem trocam de camiseta (mouse)
const PASSO_TOQUE = 260;      // o mesmo, no celular
const GIRO = 1;               // velocidade do giro da camiseta em destaque (2 = dobro)
const BRILHO = 0.45;           // luz colorida: fundo, contorno da camiseta e anéis (1 = bem forte)
const COR_ABERTURA = "#ff0f57";
const ESTRELA = { tamanho: 0.09, x: 0.945, y: 0.2 }; // medida pela logo: x vai da esquerda (0) à direita (1), y de cima (0) a baixo (1)
const LUZ = [1, 0.42, 0.05, 0.02];     // luz na frente: destaque, vizinhas, demais
const CONTORNO = [1, 0.85, 0.16, 0.06]; // luz de trás, que desenha o contorno

const secao = document.querySelector("[data-roleta]");
const achar = (seletor) => secao.querySelector(seletor);
const camisetas = [...document.querySelectorAll("[data-camiseta]")].map((link) => ({
  ...link.dataset,
  link: link.href,
  preco: link.querySelector("[data-preco]"),
}));
const total = camisetas.length;

const desenhista = criarDesenhista(achar("[data-tela]")); // null = sem 3D: a lista comum continua na tela
if (desenhista) ligar();

function ligar() {
  secao.hidden = false;
  achar(".luz").style.opacity = BRILHO;
  document.querySelector("[data-lista]").hidden = true;

  const tela = desenhista.domElement;
  const controles = achar("[data-controles]");
  const abertura = achar("[data-abertura]");
  const convite = achar("[data-convite]");
  const logo = abertura.querySelector("img");
  // Lê uma lista de valores em posições quebradas: 0.5 fica entre o 1º e o 2º.
  const entre = (lista, d) => {
    const i = Math.min(Math.floor(d), lista.length - 1);
    const j = Math.min(i + 1, lista.length - 1);
    return lista[i] + (lista[j] - lista[i]) * (d - Math.floor(d));
  };

  // ---------- Cena ----------
  const cena = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 40);
  acenderLuzes(cena);
  const corDaLuz = novaCor(COR_ABERTURA);
  const estrela = criarEstrela(novaCor(COR_ABERTURA));
  const portal = criarPortal(corDaLuz);
  const faiscas = criarFaiscas(corDaLuz, telaPequena ? 40 : 90);
  const rajadas = criarRajadas(corDaLuz);
  cena.add(estrela, portal, faiscas, rajadas);

  // ---------- Carregar as camisetas ----------
  const ler = criarLeitor(document.getElementById("roleta-js").dataset.draco);
  const modelos = new Map(); // guarda o que já baixou
  const baixar = (i) => {
    if (!modelos.has(i)) modelos.set(i, ler(camisetas[i]).catch(() => new Group()));
    return modelos.get(i);
  };

  // ---------- Lugares da roleta ----------
  // Com poucas camisetas elas se repetem nas pontas, para a roleta parecer completa.
  const lado = total >= 4 ? 4 : total > 1 ? 1 : 0;
  const lugares = Array.from({ length: lado * 2 + 1 }, () => {
    const base = new Group();
    cena.add(base);
    return { base, numero: null, prontos: new Map(), angulo: 0, luz: novaLuz(corDaLuz) };
  });

  const ocupar = async (lugar, numero) => {
    lugar.numero = numero;
    lugar.angulo = 0;
    lugar.base.clear();
    const i = resto(numero, total);
    const modelo = await baixar(i);
    if (lugar.numero !== numero) return; // a roleta girou enquanto baixava
    if (!lugar.prontos.has(i)) {
      const copia = vestirLuz(modelo.clone(), lugar.luz);
      lugar.prontos.set(i, copia);
    }
    lugar.base.add(lugar.prontos.get(i));
  };

  // ---------- Rolagem -> camiseta ----------
  const passo = telaPequena ? PASSO_TOQUE : PASSO_MOUSE;
  secao.style.setProperty("--rolagem", `${passo * total}px`);

  const lerRolagem = () => {
    const andou = scrollY - secao.offsetTop;
    const inicio = innerHeight; // a tela de abertura ocupa a primeira "página"
    return {
      entrada: limitar(andou / inicio, 0, 1),
      posicao: limitar((andou - inicio) / passo - 0.5, 0, total - 1),
    };
  };

  const irPara = (i) => {
    const topo = secao.offsetTop + innerHeight + (resto(i, total) + 0.5) * passo;
    scrollTo({ top: topo, behavior: "instant" });
  };

  let atual = -1;
  const destacar = (i) => {
    if (i === atual) return;
    atual = i;
    const c = camisetas[i];
    const nome = achar("[data-nome]");
    nome.textContent = c.nome;
    nome.className = `letra-${c.letra}`;
    nome.style.setProperty("--letras", c.letras);
    achar("[data-preco]").replaceChildren(...c.preco.cloneNode(true).childNodes);
    achar("[data-ver]").href = c.link;
    achar("[data-ver]").setAttribute("aria-label", `Ver camiseta ${c.nome}`);
  };

  // Baixa as letras de cada drop antes, para o nome não piscar com outra fonte.
  for (const letra of new Set(camisetas.map((c) => c.letra))) {
    const amostra = secao.querySelector("[data-nome]").cloneNode();
    amostra.className = `letra-${letra}`;
    amostra.hidden = true;
    secao.append(amostra);
    document.fonts.load(`40px ${getComputedStyle(amostra).fontFamily}`);
    amostra.remove();
  }

  // ---------- Desenhar ----------
  let mostrada = lerRolagem().posicao;
  let antes = performance.now();
  let alturaVisivel = 2;
  let distancia = 4;
  const lugarDaEstrela = { x: 0, y: 0, tamanho: 0 };
  let ligada = false;
  let arrastando = null;
  const corAlvo = new Color();

  // A cena acompanha o mouse de leve.
  const olhar = { x: 0, y: 0, alvoX: 0, alvoY: 0 };
  if (!telaPequena && !semMovimento) {
    addEventListener("pointermove", (evento) => {
      olhar.alvoX = evento.clientX / innerWidth - 0.5;
      olhar.alvoY = evento.clientY / innerHeight - 0.5;
    });
  }

  const ajustarTela = () => {
    const { clientWidth: largura, clientHeight: altura } = tela;
    if (!largura || !altura) return;
    desenhista.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    alturaVisivel = Math.max(1.95, 1.5 / camera.aspect);
    distancia = alturaVisivel / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.updateProjectionMatrix();
    // Acha a logo na tela, para a estrela ficar no canto dela sem tapar as letras.
    const escala = alturaVisivel / altura;
    lugarDaEstrela.x = (logo.offsetLeft + logo.offsetWidth * ESTRELA.x - largura / 2) * escala;
    lugarDaEstrela.y = (altura / 2 - logo.offsetTop - logo.offsetHeight * ESTRELA.y) * escala;
    lugarDaEstrela.tamanho = logo.offsetWidth * ESTRELA.tamanho * escala;
  };

  const quadro = (agora) => {
    if (!ligada) return;
    requestAnimationFrame(quadro);
    const dt = Math.min((agora - antes) / 1000, 0.05);
    antes = agora;

    const { entrada, posicao } = lerRolagem();
    const escolhida = Math.round(posicao);
    destacar(escolhida);

    // Vai pelo caminho mais curto: da última para a primeira a roleta não volta tudo.
    if (escolhida - mostrada > total / 2) mostrada += total;
    if (mostrada - escolhida > total / 2) mostrada -= total;
    mostrada = aproximar(mostrada, escolhida + (posicao - escolhida) * 0.2, 6, dt);

    // Abertura: some o letreiro, entram os controles.
    const naRoleta = entrada > 0.75;
    controles.inert = !naRoleta;
    controles.classList.toggle("visivel", naRoleta);
    abertura.style.opacity = limitar(1.15 - entrada * 1.9, 0, 1);
    abertura.style.transform = `scale(${1 + entrada * entrada * 1.4})`;
    convite.style.opacity = limitar(1 - entrada * 4, 0, 1);
    convite.inert = entrada > 0.25;

    const c = camisetas[escolhida];
    const cor = entrada > 0.5 ? c.cor : COR_ABERTURA;
    document.body.style.setProperty("--cor", cor);
    document.body.style.setProperty("--tinta", entrada > 0.5 ? c.tinta : "#0b0b0c");
    corDaLuz.value.lerp(corAlvo.set(cor), semMovimento ? 1 : 1 - Math.exp(-5 * dt));

    const suave = suavizar(entrada);
    olhar.x = aproximar(olhar.x, olhar.alvoX, 4, dt);
    olhar.y = aproximar(olhar.y, olhar.alvoY, 4, dt);
    camera.position.set(olhar.x * 0.35, -olhar.y * 0.2, distancia);
    camera.lookAt(0, 0, 0);

    // A estrela balança no canto da logo e, ao rolar, vai para o meio e se fecha.
    const segundos = semMovimento ? 0 : agora / 1000;
    const fechando = suavizar(limitar(entrada * 1.35, 0, 1));
    const tamanho = lugarDaEstrela.tamanho * (1 - fechando);
    estrela.visible = tamanho > 0.004;
    if (estrela.visible) {
      estrela.scale.setScalar(tamanho);
      estrela.position.set(lugarDaEstrela.x * (1 - fechando), lugarDaEstrela.y, 0);
      estrela.rotation.set(Math.sin(segundos * 0.5) * 0.18 - olhar.y * 0.6, Math.sin(segundos * 0.55) * 0.7 + olhar.x * 1.5 + entrada * 7, Math.sin(segundos * 0.35) * 0.08 + entrada * 1.2);
    }
    portal.visible = suave > 0.02;
    portal.material.uniforms.forca.value = suave * BRILHO;
    portal.children.forEach((anel, i) => {
      anel.scale.setScalar((0.55 + suave * 0.45) * (1 + (semMovimento ? 0 : Math.sin(segundos * 1.4 - i * 0.7) * 0.018)));
    });
    faiscas.material.uniforms.tempo.value = segundos;
    faiscas.material.uniforms.sopro.value += suave * dt * 0.35;
    rajadas.visible = suave > 0.3 && !semMovimento;
    rajadas.material.uniforms.tempo.value = segundos;
    rajadas.material.uniforms.forca.value = suave;
    faiscas.material.uniforms.escala.value = tela.clientHeight * desenhista.getPixelRatio() * 0.085;

    const meio = Math.round(mostrada);
    for (let k = -lado; k <= lado; k++) {
      const numero = meio + k;
      const lugar = lugares[resto(numero, lugares.length)];
      if (lugar.numero !== numero) ocupar(lugar, numero);

      const d = numero - mostrada; // 0 = no centro, 1 = vizinha da direita...
      const longe = Math.abs(d);
      const perto = limitar(1 - longe, 0, 1);
      const arco = d * 0.29;
      const raio = 3.15 + (1 - suave) * 1.2;
      const onda = Math.sin(numero * 2.2) * 0.075 * (1 - perto); // umas mais altas, outras mais baixas
      lugar.base.position.set(
        Math.sin(arco) * raio,
        0.1 - 0.07 * (1 - perto) + onda - (1 - suave) * (alturaVisivel * 0.5 + 0.16 + 0.1 * Math.min(longe, 2)) + (semMovimento ? 0 : Math.sin(agora / 1100 + numero) * 0.012),
        (Math.cos(arco) - 1) * raio - (1 - perto) * 0.35);
      lugar.base.scale.setScalar(0.66 + perto * 0.36);

      // A camiseta em destaque gira para mostrar as costas. As outras voltam a olhar para a frente.
      if (longe < 0.35 && naRoleta && !semMovimento && !arrastando) {
        // Devagar de frente e de costas, onde estão as estampas, e rápido de lado.
        lugar.angulo += GIRO * (0.35 + 1.5 * Math.sin(lugar.angulo) ** 2) * dt;
      } else if (longe >= 0.35) lugar.angulo = aproximar(lugar.angulo, Math.round(lugar.angulo / (2 * Math.PI)) * 2 * Math.PI, 5, dt);
      lugar.base.rotation.set(0, lugar.angulo - arco * 0.9 - 0.25 * perto, -d * 0.05 + onda * 0.9);

      // O vento vem sempre do mesmo lado da tela, mesmo com a camiseta girando.
      const giro = lugar.base.rotation.y;
      lugar.luz.vento.value = semMovimento ? 0 : FORCA * suave * suavizar(perto);
      lugar.luz.tempo.value = segundos;
      lugar.luz.rumo.value.set(
        DIRECAO[0] * Math.cos(giro) - DIRECAO[1] * Math.sin(giro), 0,
        DIRECAO[0] * Math.sin(giro) + DIRECAO[1] * Math.cos(giro));

      const mistura = 0.1 + 0.9 * suave;
      lugar.luz.frente.value = entre(LUZ, longe) * (longe < 0.5 ? mistura : suave);
      lugar.luz.contorno.value = BRILHO * entre(CONTORNO, longe) * (longe < 0.5 ? 1 : 0.6 + 0.4 * suave);
    }
    desenhista.render(cena, camera);
  };

  // Só gasta bateria enquanto a roleta está na tela.
  new IntersectionObserver(([entrada]) => {
    const visivel = entrada.isIntersecting;
    if (visivel && !ligada) {
      ligada = true;
      antes = performance.now();
      requestAnimationFrame(quadro);
    }
    ligada = visivel;
  }).observe(secao);
  const medidor = new ResizeObserver(ajustarTela);
  medidor.observe(tela);
  medidor.observe(logo);
  ajustarTela();

  // ---------- Setas, teclado, arrastar e clicar ----------
  const mover = (quanto) => irPara(atual + quanto);
  controles.addEventListener("click", (evento) => {
    const botao = evento.target.closest("[data-mover]");
    if (botao) mover(Number(botao.dataset.mover));
  });
  document.addEventListener("keydown", (evento) => {
    if (controles.inert || !ligada || evento.target.matches("input") || document.querySelector("dialog[open]")) return;
    if (evento.altKey || evento.ctrlKey || evento.metaKey) return;
    if (evento.key === "ArrowLeft") mover(-1);
    if (evento.key === "ArrowRight") mover(1);
  });

  // (a variável "arrastando" é criada lá em cima, junto do desenho)
  const raio = new Raycaster();
  tela.addEventListener("pointerdown", (evento) => {
    arrastando = { x: evento.clientX, y: evento.clientY, andou: false };
  });
  tela.addEventListener("pointermove", (evento) => {
    if (!arrastando || controles.inert) return;
    const distancia = evento.clientX - arrastando.x;
    if (Math.abs(distancia) > 70) {
      mover(distancia > 0 ? -1 : 1);
      arrastando = { x: evento.clientX, y: evento.clientY, andou: true };
    }
  });
  addEventListener("pointercancel", () => { arrastando = null; });
  addEventListener("pointerup", (evento) => {
    const toque = arrastando;
    arrastando = null;
    if (!toque || toque.andou || evento.target !== tela || controles.inert) return;
    if (Math.hypot(evento.clientX - toque.x, evento.clientY - toque.y) > 8) return;
    const area = tela.getBoundingClientRect();
    raio.setFromCamera(new Vector2(
      ((evento.clientX - area.left) / area.width) * 2 - 1,
      1 - ((evento.clientY - area.top) / area.height) * 2), camera);
    const lugar = lugares
      .map((l) => ({ l, batida: raio.intersectObject(l.base, true)[0] }))
      .filter((x) => x.batida)
      .sort((a, b) => a.batida.distance - b.batida.distance)[0]?.l;
    if (!lugar) return;
    const i = resto(lugar.numero, total);
    if (i === atual) location.href = camisetas[i].link;
    else irPara(i);
  });

  // ---------- Lupa ----------
  const busca = achar("[data-busca]");
  const campo = busca.querySelector("input");
  const resultados = achar("[data-resultados]");
  const simples = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const procurar = () => {
    const termo = simples(campo.value);
    if (!termo) return [];
    return camisetas
      .map((c, i) => ({ c, i, onde: simples(c.nome).indexOf(termo) }))
      .filter((r) => r.onde >= 0)
      .sort((a, b) => a.onde - b.onde)
      .slice(0, 6);
  };
  const fechar = () => { resultados.hidden = true; };
  const escolher = (i) => {
    irPara(i);
    campo.value = "";
    campo.blur();
    fechar();
  };
  const mostrarResultados = () => {
    const achados = procurar();
    const vazio = !campo.value.trim();
    resultados.hidden = vazio;
    achar("[data-achados]").textContent = vazio ? "" : `Resultados: ${achados.length}`;
    resultados.replaceChildren(...achados.map(({ c, i }) => {
      const item = document.createElement("li");
      const botao = document.createElement("button");
      botao.type = "button";
      botao.textContent = c.nome;
      botao.style.setProperty("--cor", c.cor);
      botao.addEventListener("click", () => escolher(i));
      item.append(botao);
      return item;
    }));
    if (!achados.length) {
      const aviso = document.createElement("li");
      aviso.textContent = "Nenhuma camiseta com esse nome.";
      resultados.append(aviso);
    }
  };
  campo.addEventListener("input", mostrarResultados);
  campo.addEventListener("focus", mostrarResultados);
  busca.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const [primeiro] = procurar();
    if (primeiro) escolher(primeiro.i);
  });
  busca.addEventListener("keydown", (evento) => { if (evento.key === "Escape") fechar(); });
  busca.addEventListener("focusout", (evento) => { if (!busca.contains(evento.relatedTarget)) fechar(); });

  // Se o link era direto para as camisetas, a página ainda não tinha altura para ir até lá.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}
