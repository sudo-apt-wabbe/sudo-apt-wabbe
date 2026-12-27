// O que a roleta e a página da camiseta têm em comum: carregar o 3D e iluminar o tecido.
import {
  ACESFilmicToneMapping, AdditiveBlending, Box3, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide,
  DRACOLoader, GLTFLoader, Group, HemisphereLight, Mesh, MeshStandardMaterial, PlaneGeometry, Points, ShaderMaterial,
  SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer,
} from "./vendor/three-loja.min.js";
import { SOPRO_NO_TECIDO } from "./vento.js";

export const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const telaPequena = matchMedia("(pointer: coarse)").matches;
export const resto = (n, d) => ((n % d) + d) % d;
export const limitar = (n, min, max) => Math.min(Math.max(n, min), max);
export const suavizar = (t) => t * t * (3 - 2 * t);
// Aproxima "de" até "ate" na mesma velocidade em telas de 60 ou 144 Hz.
export const aproximar = (de, ate, forca, dt) => (semMovimento ? ate : de + (ate - de) * (1 - Math.exp(-forca * dt)));

// Devolve null se o aparelho não tiver 3D.
export function criarDesenhista(canvas) {
  try {
    const desenhista = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    desenhista.outputColorSpace = SRGBColorSpace;
    desenhista.toneMapping = ACESFilmicToneMapping;
    desenhista.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    return desenhista;
  } catch {
    return null;
  }
}

export function acenderLuzes(cena) {
  cena.add(new HemisphereLight(0xffffff, 0x44444e, 1.35));
  const principal = new DirectionalLight(0xffffff, 3.1);
  principal.position.set(1.6, 2.4, 2.4);
  const lateral = new DirectionalLight(0xffffff, 1.1);
  lateral.position.set(-3, 0.6, 1.2);
  cena.add(principal, lateral);
}

// Acrescenta ao material a luz que vem de trás: brilha só na borda da peça.
// "luz" tem { cor, frente, contorno, vento, rumo, tempo }, cada um no formato { value: ... }.
function prepararMaterial(original, luz, matriz) {
  const material = original.isMeshStandardMaterial
    ? original.clone()
    : new MeshStandardMaterial({ map: original.map, color: original.color, side: original.side });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { corDaLuz: luz.cor, frente: luz.frente, contorno: luz.contorno, vento: luz.vento, rumo: luz.rumo, tempo: luz.tempo, paraPeca: { value: matriz } });
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", `${SOPRO_NO_TECIDO}\nvoid main() {`)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvec3 soprado = position;\nif (vento > 0.001) soprar(soprado, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = soprado;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 corDaLuz; uniform float frente; uniform float contorno;\nvoid main() {")
      .replace("#include <opaque_fragment>", `
        vec3 olho = normalize(vViewPosition);
        // A luz de trás segue a dobra do pano, com só um pouco da trama. Senão cada fio acende.
        vec3 dobra = normalize(mix(nonPerturbedNormal, normal, 0.22));
        float virada = 1.0 - clamp(abs(dot(dobra, olho)), 0.0, 1.0);
        float borda = pow(virada, 3.6);
        float pelo = pow(virada, 1.6) * 0.05;            // o algodão clareia um pouco nas curvas
        float lado = smoothstep(0.15, 0.95, abs(dobra.x)) * 0.09; // luz do drop lambendo as laterais
        vec3 banho = mix(vec3(1.0), corDaLuz * 1.5, (1.0 - frente) * 0.9);
        outgoingLight = (outgoingLight + pelo) * banho * frente + corDaLuz * (borda * 2.3 + lado) * contorno;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "spell-luz-de-tras";
  return material;
}

export function vestirLuz(objeto, luz) {
  objeto.updateMatrixWorld(true);
  objeto.traverse((parte) => {
    if (!parte.isMesh) return;
    const matriz = parte.matrixWorld.clone(); // leva o ponto para a medida padrão: camiseta com altura 1
    parte.material = Array.isArray(parte.material)
      ? parte.material.map((m) => prepararMaterial(m, luz, matriz))
      : prepararMaterial(parte.material, luz, matriz);
  });
  return objeto;
}

// No celular a estampa é reduzida pela metade para não estourar a memória de vídeo.
function aliviar(objeto) {
  objeto.traverse((parte) => {
    const mapa = parte.isMesh && parte.material.map;
    if (!mapa) return;
    // Mantém a trama nítida quando o tecido está de lado.
    for (const textura of [mapa, parte.material.normalMap, parte.material.aoMap]) if (textura) textura.anisotropy = 8;
    if (!telaPequena || mapa.image.width <= 2048) return;
    const menor = document.createElement("canvas");
    menor.width = mapa.image.width / 2;
    menor.height = mapa.image.height / 2;
    menor.getContext("2d").drawImage(mapa.image, 0, 0, menor.width, menor.height);
    mapa.image.close?.();
    mapa.image = menor;
    mapa.needsUpdate = true;
  });
}

// Baixa o modelo 3D (ou a foto, se não houver) e deixa toda camiseta do mesmo tamanho e no centro.
export function criarLeitor(pastaDraco) {
  const leitor3d = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(pastaDraco));
  const leitorFoto = new TextureLoader();
  const daFoto = async (foto) => {
    if (!foto) return new Group();
    const map = await leitorFoto.loadAsync(foto);
    map.colorSpace = SRGBColorSpace;
    return new Mesh(
      new PlaneGeometry(map.image.width / map.image.height, 1),
      new MeshStandardMaterial({ map, side: DoubleSide }));
  };
  return async ({ modelo, foto }) => {
    let objeto;
    try {
      objeto = modelo ? (await leitor3d.loadAsync(modelo)).scene : await daFoto(foto);
      if (modelo) aliviar(objeto);
    } catch {
      objeto = await daFoto(foto);
    }
    const caixa = new Box3().setFromObject(objeto);
    const medida = caixa.getSize(new Vector3());
    objeto.position.sub(caixa.getCenter(new Vector3()));
    const grupo = new Group();
    grupo.scale.setScalar(1 / Math.max(medida.y, medida.x * 0.8, 0.001));
    grupo.add(objeto);
    return grupo;
  };
}

// Faíscas de quatro pontas flutuando em volta da camiseta.
export function criarFaiscas(cor, quantas = 70) {
  const posicoes = new Float32Array(quantas * 3);
  const sementes = new Float32Array(quantas);
  for (let i = 0; i < quantas; i++) {
    posicoes[i * 3] = (Math.random() - 0.5) * 5;
    posicoes[i * 3 + 1] = (Math.random() - 0.5) * 2.4;
    posicoes[i * 3 + 2] = -1.6 + Math.random() * 2.4;
    sementes[i] = Math.random();
  }
  const forma = new BufferGeometry();
  forma.setAttribute("position", new BufferAttribute(posicoes, 3));
  forma.setAttribute("semente", new BufferAttribute(sementes, 1));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { cor, tempo: { value: 0 }, sopro: { value: 0 }, forca: { value: 1 }, escala: { value: 1 } },
    vertexShader: `
      attribute float semente; uniform float tempo; uniform float sopro; uniform float escala; varying float brilho;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + 1.2 + tempo * (0.03 + semente * 0.05), 2.4) - 1.2;
        p.x = mod(p.x + 2.5 + sopro * (0.6 + semente * 0.8), 5.0) - 2.5;
        p.x += sin(tempo * 0.3 + semente * 40.0) * 0.06;
        brilho = pow(0.5 + 0.5 * sin(tempo * (0.8 + semente * 1.6) + semente * 60.0), 3.0) * smoothstep(1.2, 0.9, abs(p.y)) * smoothstep(2.5, 2.1, abs(p.x));
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = escala * (0.5 + semente * semente * 1.8) / -v.z;
      }`,
    fragmentShader: `
      uniform vec3 cor; uniform float forca; varying float brilho;
      void main() {
        vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
        float ponta = max(0.0, 1.0 - sqrt(p.x) - sqrt(p.y)) * 2.2;
        gl_FragColor = vec4(mix(cor, vec3(1.0), clamp(ponta, 0.0, 1.0)), clamp(ponta, 0.0, 1.0) * brilho * forca);
        #include <colorspace_fragment>
      }`,
  });
  const faiscas = new Points(forma, material);
  faiscas.frustumCulled = false;
  return faiscas;
}

export const novaLuz = (cor) => ({ cor, frente: { value: 0 }, contorno: { value: 0 }, vento: { value: 0 }, rumo: { value: new Vector3(1, 0, 0) }, tempo: { value: 0 } });
export const novaCor = (cor) => ({ value: new Color(cor) });
