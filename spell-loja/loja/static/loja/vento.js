// O vento da roleta: balança o tecido da camiseta em destaque e risca o ar em volta dela.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from "./vendor/three-loja.min.js";

// ---------- Ajustes que você pode mexer ----------
export const FORCA = 1;              // 0 = sem vento, 2 = ventania
export const DIRECAO = [0.94, 0.34]; // para onde sopra: [direita, em direção a quem olha]

// Conta feita pela placa de vídeo em cada ponto do tecido. A camiseta tem altura 1 e centro no zero.
// A gola quase não mexe; quanto mais perto da barra ou da ponta da manga, mais solto.
export const SOPRO_NO_TECIDO = `
  uniform float vento; uniform float tempo; uniform vec3 rumo; uniform mat4 paraPeca;
  vec3 empurrar(vec3 p) {
    float corpo = pow(clamp((0.30 - p.y) / 0.80, 0.0, 1.0), 1.5);
    float manga = smoothstep(0.27, 0.56, abs(p.x)) * 0.5;
    float solto = max(corpo, manga) * vento;
    float ao = dot(p, rumo);                                 // posição ao longo do vento
    float saida = smoothstep(-0.3, 0.45, ao);                // o lado de onde o vento sai bate mais
    float rajada = 0.62 + 0.26 * sin(tempo * 0.9) + 0.16 * sin(tempo * 2.3 + 1.0);
    vec3 lado = vec3(-rumo.z, 0.0, rumo.x);
    float onda = sin(ao * 9.0 - tempo * 5.2 + p.y * 4.0) + 0.45 * sin(ao * 17.0 - tempo * 8.5 - p.y * 7.0);
    p += rumo * solto * (0.11 * rajada + 0.012 * onda);
    p += lado * solto * onda * (0.010 + 0.026 * saida) * (0.6 + rajada * 0.6);
    p.y += solto * rajada * (0.015 + 0.045 * saida);
    return p;
  }
  void soprar(inout vec3 ponto, inout vec3 normalDoPonto) {
    mat3 gira = mat3(paraPeca);
    vec3 p = (paraPeca * vec4(ponto, 1.0)).xyz;
    vec3 n = normalize(gira * normalDoPonto);
    // Empurra também dois vizinhos: é o que faz a luz acompanhar as ondas.
    vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 b = cross(n, a);
    vec3 p0 = empurrar(p);
    vec3 virada = cross(empurrar(p + a * 0.01) - p0, empurrar(p + b * 0.01) - p0);
    normalDoPonto = normalize(inverse(gira) * virada);
    ponto = (inverse(paraPeca) * vec4(p0, 1.0)).xyz;
  }`;

// Riscos de ar: fitas finas que atravessam a cena.
export function criarRajadas(cor, quantas = 9, partes = 48) {
  const pontos = [];
  const dados = [];
  const ligacoes = [];
  for (let i = 0; i < quantas; i++) {
    const semente = (i * 0.618) % 1;
    const y = ((i + 0.5) / quantas - 0.5) * 1.5;
    const z = i % 3 === 0 ? 0.55 : -0.5;
    for (let j = 0; j <= partes; j++) {
      for (const borda of [-1, 1]) {
        pontos.push(j / partes, y, z);
        dados.push(borda, semente);
      }
      if (j < partes) {
        const k = (i * (partes + 1) + j) * 2;
        ligacoes.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  const forma = new BufferGeometry();
  forma.setAttribute("position", new BufferAttribute(new Float32Array(pontos), 3));
  forma.setAttribute("dados", new BufferAttribute(new Float32Array(dados), 2));
  forma.setIndex(ligacoes);
  const rajadas = new Mesh(forma, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { cor, tempo: { value: 0 }, forca: { value: 0 } },
    vertexShader: `
      attribute vec2 dados; uniform float tempo; varying float brilho;
      void main() {
        float s = dados.y;
        float cabeca = fract(tempo * (0.16 + s * 0.12) + s * 7.0) * 1.9;
        brilho = smoothstep(cabeca - 0.5, cabeca, position.x) * step(position.x, cabeca)
          * smoothstep(0.0, 0.12, position.x) * smoothstep(1.0, 0.85, position.x);
        vec3 p = vec3((position.x - 0.5) * 3.6, position.y, position.z);
        p.y += sin(p.x * 2.1 + s * 30.0 + tempo * 0.4) * 0.07 + dados.x * 0.0035 * brilho;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 cor; uniform float forca; varying float brilho;
      void main() {
        gl_FragColor = vec4(mix(cor, vec3(1.0), 0.6), brilho * brilho * 0.55 * forca);
        #include <colorspace_fragment>
      }`,
  }));
  rajadas.frustumCulled = false;
  return rajadas;
}
