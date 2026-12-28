// A estrela cromada da abertura e os anéis em volta da camiseta.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial, TorusGeometry } from "./vendor/three-loja.min.js";

// ---------- Ajustes que você pode mexer ----------
const ALTURA = 1.12;    // do meio até a ponta de cima
const LARGURA = 0.8;    // do meio até a ponta do lado
const CURVA = 0.4;      // menor = mais fina e pontuda; 1 = losango
const VOLUME = 0.27;    // o quanto ela é gordinha
const MACIO = 0.02;    // arredonda as pontas e as quinas

// A estrela inteira sai desta conta: "cheio" vale 1 na borda e quase 0 no meio.
const eixo = (n, tamanho) => (Math.hypot(n, MACIO) / tamanho) ** CURVA;
const FUNDO = eixo(0, 1);
// Descobre o tamanho interno que faz a ponta cair exatamente em ALTURA e LARGURA.
const medir = (tamanho) => Math.hypot(tamanho, MACIO) / (1 - FUNDO) ** (1 / CURVA);
const A = medir(LARGURA);
const B = medir(ALTURA);
const cheio = (x, y) => eixo(x, A) + eixo(y, B);
const altura = (x, y) => VOLUME * Math.sqrt(Math.max(1 - cheio(x, y), 0));

function formaDaEstrela(voltas = 256, aneis = 28) {
  const planos = [];
  for (let j = 0; j <= aneis; j++) {
    const t = Math.sin((j / aneis) * Math.PI / 2); // mais anéis perto da borda
    for (let i = 0; i < voltas; i++) {
      // Mais fatias perto das quatro pontas, que são finas.
      const volta = (i / voltas) * Math.PI * 2;
      const angulo = volta - Math.sin(volta * 4) * 0.235;
      const c = Math.cos(angulo);
      const s = Math.sin(angulo);
      let perto = 0;
      let longe = 1.5;
      for (let vez = 0; vez < 22; vez++) {
        const meio = (perto + longe) / 2;
        if (cheio(c * meio, s * meio) < 1) perto = meio;
        else longe = meio;
      }
      planos.push([c * perto * t, s * perto * t, j === aneis ? 0 : altura(c * perto * t, s * perto * t)]);
    }
  }
  const pontos = [];
  const faces = [];
  for (const lado of [1, -1]) {
    const inicio = pontos.length / 3;
    for (const [x, y, z] of planos) pontos.push(x, y, z * lado);
    for (let j = 0; j < aneis; j++) {
      for (let i = 0; i < voltas; i++) {
        const a = inicio + j * voltas + i;
        const b = inicio + j * voltas + ((i + 1) % voltas);
        faces.push(a, a + voltas, b, b, a + voltas, b + voltas);
      }
    }
  }
  const forma = new BufferGeometry();
  forma.setAttribute("position", new BufferAttribute(new Float32Array(pontos), 3));
  forma.setIndex(faces);
  return forma;
}

export function criarEstrela(cor) {
  const n = (valor) => valor.toFixed(5);
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { cor },
    vertexShader: `
      varying vec3 ponto; varying vec3 lugar;
      void main() {
        ponto = position;
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        lugar = v.xyz;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 cor; uniform mat3 normalMatrix; varying vec3 ponto; varying vec3 lugar;
      // O estúdio que o metal reflete, de baixo para cima: rosa claro, cor do drop, preto,
      // um horizonte branco, cinza e a luz do teto. Um pouco inclinado, para cada face pegar um pedaço.
      vec3 estudio(vec3 r, vec3 tom) {
        float v = r.y * 0.86 + r.x * 0.42 + 0.05 * sin(r.x * 5.0 + r.y * 3.0);
        vec3 c = mix(vec3(1.0, 0.82, 0.90), tom, smoothstep(-0.98, -0.72, v));
        c = mix(c, vec3(0.035, 0.012, 0.025), smoothstep(-0.66, -0.34, v));
        c = mix(c, vec3(0.0, 0.42, 0.17), 0.55 * smoothstep(-0.36, -0.22, v) * smoothstep(-0.02, -0.14, v)); // verde da logo
        c = mix(c, vec3(1.0), smoothstep(-0.05, 0.02, v));
        c = mix(c, vec3(0.50, 0.50, 0.56), smoothstep(0.06, 0.30, v));
        c = mix(c, vec3(0.10, 0.09, 0.13), smoothstep(0.30, 0.52, v));
        return mix(c, vec3(1.0), smoothstep(0.60, 0.72, v));
      }
      void main() {
        // Inclinação do relevo, calculada em cada ponto da tela: por isso não aparece nenhuma quina.
        vec2 q = ponto.xy;
        vec2 m = sqrt(q * q + ${n(MACIO ** 2)});
        vec2 tam = vec2(${n(A)}, ${n(B)});
        vec2 s = pow(m / tam, vec2(${n(CURVA)}));
        vec2 rampa = ${n(CURVA)} * s / m * q / m;
        float sobra = max(1.0 - s.x - s.y, 0.0);
        vec3 normalLocal = vec3(${n(VOLUME / 2)} * rampa, sqrt(sobra) * (ponto.z < 0.0 ? -1.0 : 1.0));
        vec3 virada = normalize(normalMatrix * normalLocal);
        vec3 olho = normalize(-lugar);
        if (dot(virada, olho) < 0.0) virada = -virada;
        float frente = clamp(dot(virada, olho), 0.0, 1.0);
        vec3 tom = pow(cor, vec3(0.4545)); // a cor como ela aparece na tela
        vec3 metal = estudio(reflect(-olho, virada), tom);
        metal = mix(metal, metal * mix(vec3(1.0, 0.72, 0.86), vec3(0.74, 1.0, 0.84), 0.5 + 0.5 * sin(frente * 9.0)), 0.35);
        metal += (tom + 0.2) * pow(1.0 - frente, 4.0) * 0.6;
        gl_FragColor = vec4(metal, 1.0);
      }`,
  });
  const estrela = new Mesh(formaDaEstrela(), material);
  estrela.renderOrder = 3;
  return estrela;
}

// Os anéis em cima e embaixo da camiseta em destaque.
export function criarPortal(cor) {
  const material = new ShaderMaterial({
    transparent: true, uniforms: { cor, forca: { value: 0 } },
    vertexShader: `
      varying vec3 n; varying vec3 olho;
      void main() {
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        n = normalMatrix * normal; olho = -v.xyz;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 cor; uniform float forca; varying vec3 n; varying vec3 olho;
      void main() {
        vec3 m = normalize(n);
        float cima = pow(max(m.y, 0.0), 5.0);
        float baixo = pow(max(-m.y, 0.0), 3.0);
        float quina = pow(1.0 - abs(dot(m, normalize(olho))), 2.0);
        gl_FragColor = vec4(vec3(0.05) + vec3(0.75) * cima + cor * (baixo + quina * 0.9), forca);
        #include <colorspace_fragment>
      }`,
  });
  const portal = new Group();
  for (const altura of [0.74, -0.56]) {
    [[0.4, 0.016, 0], [0.3, 0.022, 0.03], [0.19, 0.012, 0.055]].forEach(([raio, grossura, sobe]) => {
      const anel = new Mesh(new TorusGeometry(raio, grossura, 12, 72), material);
      anel.rotation.x = Math.PI / 2;
      anel.position.y = altura + Math.sign(altura) * sobe;
      portal.add(anel);
    });
  }
  portal.material = material;
  return portal;
}
