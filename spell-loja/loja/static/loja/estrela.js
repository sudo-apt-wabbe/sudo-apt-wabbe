// A estrela de vidro da abertura: cada face entorta a logo que está atrás e separa as cores.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, ShaderMaterial, TorusGeometry, Vector2, Vector4 } from "./vendor/three-loja.min.js";

export function criarEstrela(imagemLogo, cor) {
  // Quatro pontas longas, quatro reentrâncias e um bico para a frente e outro para trás.
  const pontas = [[0, 1.12], [0.17, 0.17], [0.8, 0], [0.17, -0.17], [0, -1.12], [-0.17, -0.17], [-0.8, 0], [-0.17, 0.17]];
  const vertices = [];
  pontas.forEach(([x, y], i) => {
    const [x2, y2] = pontas[(i + 1) % pontas.length];
    vertices.push(x, y, 0, x2, y2, 0, 0, 0, 0.26, x, y, 0, x2, y2, 0, 0, 0, -0.26);
  });
  const forma = new BufferGeometry();
  forma.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));

  const quadro = document.createElement("canvas");
  quadro.width = 1600;
  quadro.height = 440;
  const logo = new CanvasTexture(quadro);
  const pintar = () => {
    quadro.getContext("2d").drawImage(imagemLogo, 0, 0, quadro.width, quadro.height);
    logo.needsUpdate = true;
  };
  if (imagemLogo.complete) pintar();
  else imagemLogo.addEventListener("load", pintar);

  const material = new ShaderMaterial({
    side: DoubleSide, transparent: true,
    uniforms: {
      cor, logo: { value: logo }, area: { value: new Vector4(0, 0, 1, 1) },
      tela: { value: new Vector2(1, 1) }, densidade: { value: 1 }, forca: { value: 1 },
    },
    vertexShader: `
      varying vec3 lugar;
      void main() {
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        lugar = v.xyz;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform sampler2D logo; uniform vec4 area; uniform vec2 tela; uniform vec3 cor;
      uniform float densidade; uniform float forca; varying vec3 lugar;
      vec3 fundo(vec2 p) {
        vec2 uv = (p - area.xy) / area.zw;
        vec2 dentro = step(vec2(0.0), uv) * step(uv, vec2(1.0));
        vec4 letra = texture2D(logo, vec2(uv.x, 1.0 - uv.y)) * dentro.x * dentro.y;
        float brilho = 1.0 - smoothstep(0.0, 0.62, distance(p, tela * vec2(0.5, 0.47)) / tela.y);
        return mix(cor * brilho * 0.85, letra.rgb / max(letra.a, 0.001), letra.a);
      }
      void main() {
        vec3 n = normalize(cross(dFdx(lugar), dFdy(lugar)));
        if (n.z < 0.0) n = -n;
        vec2 p = gl_FragCoord.xy / densidade;
        p.y = tela.y - p.y;
        vec2 desvio = vec2(n.x, -n.y) * tela.y * 0.2;
        vec3 luz = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float f = float(i) * 0.05;
          luz += vec3(fundo(p - desvio * (0.72 + f)).r, fundo(p - desvio * (0.92 + f)).g, fundo(p - desvio * (1.12 + f)).b) * 0.25;
        }
        float quina = pow(1.0 - n.z, 1.4);
        vec3 arco = 0.5 + 0.5 * cos(6.2832 * (n.x * 1.3 + n.y * 0.9 + p.y / tela.y * 1.5 + vec3(0.0, 0.33, 0.67)));
        float reflexo = pow(max(dot(n, normalize(vec3(-0.45, 0.65, 0.62))), 0.0), 14.0);
        gl_FragColor = vec4(luz * 1.05 + arco * (0.1 + quina * 0.55) + reflexo * 0.75, forca);
      }`,
  });
  const estrela = new Mesh(forma, material);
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
