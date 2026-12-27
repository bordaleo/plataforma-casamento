// A maquete da festa. Só desenha quando algo muda; 300 pessoas saem em poucas chamadas porque cadeiras, pessoas e mesas são instâncias.
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight,
  InstancedBufferAttribute, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry,
  PointLight, Points, PointsMaterial, Quaternion, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
import { cadeiras, chaveDe, encaixar, medidas, passoNaTela, SALAO, tampo, temLugares } from './salao.js';

const OURO = '#ffc422', VINHO = '#4a0e22', VERDE = '#1f8a4c', MADEIRA = '#dcb887', CREME = '#fff8ec';
// "chamada" é a cadeira de quem o casal está mudando de lugar e ainda não confirmou: tem a marca de escolhida, sem o verde.
const ASSENTO = { livre: '#f3e2c4', reservada: OURO, chamada: OURO, confirmada: VERDE, escolhida: VERDE }, marcada = (estado) => estado === 'escolhida' || estado === 'chamada';
const PELES = ['#f3cfae', '#e4b08a', '#c98d63', '#9c6540', '#6f452c'], CABELOS = ['#2b1a17', '#4a2c1f', '#7a4a2a', '#1d1416', '#b98a52', '#8d8580'];
const ROUPAS = ['#7c1f3d', '#e9a6a6', '#f4e9dc', '#33405e', '#c9654a', '#b79ac4', '#6d8fb0', '#e8c9a8', '#4a0e22', '#d9808c'];
const FLORES = [['#f3dccb', '#fffaf4'], ['#e59aa2', '#fbd3d3'], ['#6b1530', '#a63355'], ['#f2c3ac', '#fde6d8'], ['#d9707f', '#f2a3a8'], ['#f3dccb', '#fffaf4']], FOLHAS = ['#7f9a62', '#98ad74'];
const DIA = { ceu: '#fff4e4', chao: '#b9a98a', forcaDoCeu: 1.05, sol: '#fff0d8', forcaDoSol: 2.9, volta: 0.35 }, NOITE = { ceu: '#8d7c74', chao: '#4a2430', forcaDoCeu: 0.85, sol: '#d9a690', forcaDoSol: 0.5, volta: 0.1 };
const BASE = { x: 16.6, z: 12.6, raio: 3 }, POSTE = 4.6, rad = Math.PI / 180, { sin, cos, tan, hypot, min, max, abs, exp, log, PI } = Math;
const mistura = (a, b, t) => a + (b - a) * t, prende = (v, a, b) => min(b, max(a, v)), suave = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const sorte = (n) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/* ---------- Formas ---------- */

/** Contornos vistos de cima: [x, z, para fora x, para fora z]. */
const circulo = (r, n = 24) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return [cos(a) * r, sin(a) * r, cos(a), sin(a)]; });
const retangulo = (l, p, r, n = 5, reto = 1) => {
  const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => Array.from({ length: n + 1 }, (_, i) => { const a = (q + i / n) * (PI / 2); return [sx * (l - r) + cos(a) * r, sz * (p - r) + sin(a) * r, cos(a), sin(a)]; }));
  // `reto` reparte os lados retos em mais pontos, para a toalha ter onde dobrar.
  return c.flatMap((a, i) => { const b = c[(i + 1) % c.length]; return Array.from({ length: i % (n + 1) === n ? reto : 1 }, (_, k) => [mistura(a[0], b[0], k / reto), mistura(a[1], b[1], k / reto), a[2], a[3]]); });
};

/** Corpo que segue um contorno, de cima para baixo: o perfil é [quanto sai, altura]. Serve de caixa arredondada a toalha. */
function corpo(contorno, perfil, { tampa = true, onda } = {}) {
  const n = contorno.length, pos = [], idx = [];
  perfil.forEach(([d, y], k) => contorno.forEach(([x, z, nx, nz], i) => { const e = d + (onda ? onda(i / n, k / (perfil.length - 1)) : 0); pos.push(x + nx * e, y, z + nz * e); }));
  for (let k = 0; k < perfil.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); }
  if (tampa) { pos.push(0, perfil[0][1], 0); for (let i = 0; i < n; i++) idx.push(pos.length / 3 - 1, (i + 1) % n, i); }
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setIndex(idx);
  g.computeVertexNormals(); // a média pesa pela área, então as quinas pequenas ficam macias e os planos continuam planos
  return g;
}
// De longe basta uma versão grossa de cada forma: `grosso` monta a mesma peça com metade dos lados.
let detalhe = 1; const lados = (n) => max(4, Math.round(n * detalhe)), grosso = (f) => { detalhe = 0.55; const g = f(); detalhe = 1; return g; };
const torno = (perfil, n = 16, opc) => corpo(circulo(1, lados(n)), perfil.map(([r, y]) => [r - 1, y]), opc);
const caixa = (l, a, p, r = 0.04) => (detalhe < 1 ? new BoxGeometry(l, a, p).translate(0, a / 2, 0) : corpo(retangulo(l / 2, p / 2, r, 2), [[-r * 0.6, a], [-r * 0.17, a - r * 0.17], [0, a - r * 0.6], [0, 0]]));
const bola = (r, n = 10) => new SphereGeometry(r, lados(n), max(3, Math.round(lados(n) * 0.7)));
const calota = (r, abre) => new SphereGeometry(r, lados(14), lados(8), 0, 2 * PI, 0, PI * abre);
const tubo = (a, b, alto, n = 7) => new CylinderGeometry(a, b, alto, lados(n), 1, true);
const vara = (r, a, n = 6) => tubo(r, r, a, n).translate(0, a / 2, 0);

const M = new Matrix4(), Q = new Quaternion(), QX = new Quaternion(), QZ = new Quaternion(), P = new Vector3(), E = new Vector3(), CIMA = new Vector3(0, 1, 0), EX = new Vector3(1, 0, 0), EZ = new Vector3(0, 0, 1), C = new Color(), C2 = new Color();
function matriz({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1 }) {
  Q.setFromAxisAngle(CIMA, ry).multiply(QX.setFromAxisAngle(EX, rx)).multiply(QZ.setFromAxisAngle(EZ, rz));
  return M.compose(P.set(x, y, z), Q, Array.isArray(e) ? E.set(...e) : E.set(e, e, e));
}
/** Junta tudo numa geometria só, com a cor nos vértices. Cor em par é um degradê de baixo para cima. */
function juntar(partes) {
  const pos = [], nor = [], cores = [], idx = [];
  for (const [geo, cor, lugar] of partes) {
    const g = lugar ? geo.clone().applyMatrix4(matriz(lugar)) : geo, p = g.attributes.position, base = pos.length / 3, i = g.index;
    for (const v of p.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v);
    for (let k = 0; k < (i ? i.count : p.count); k++) idx.push(base + (i ? i.array[k] : k));
    const [a, b] = Array.isArray(cor) ? cor : [cor, cor]; C.set(a); C2.set(b);
    g.computeBoundingBox(); const { min: { y: y0 }, max: { y: y1 } } = g.boundingBox;
    for (let k = 0; k < p.count; k++) { const t = y1 > y0 ? (p.getY(k) - y0) / (y1 - y0) : 1; cores.push(mistura(C.r, C2.r, t), mistura(C.g, C2.g, t), mistura(C.b, C2.b, t)); }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('normal', new Float32BufferAttribute(nor, 3)).setAttribute('color', new Float32BufferAttribute(cores, 3)).setIndex(idx);
}

/** Um buquê: bolas de flor espalhadas em volta de um ponto, com folhas por baixo. */
function buque(n, r, { x = 0, y = 0, z = 0, flor = 0.09, semente = 1, achata = 0.6, n: q = 6 } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const s = semente + i, a = i * 2.4, d = r * Math.sqrt((i + 0.4) / n), folha = i % 4 === 3, t = flor * (0.75 + sorte(s) * 0.5);
    return [bola(t, q), folha ? FOLHAS[i % 8 > 3 ? 1 : 0] : FLORES[Math.floor(sorte(s + 0.3) * 6)], { x: x + cos(a) * d, y: y + (1 - (d / r) ** 2) * r * achata + (folha ? -0.02 : 0), z: z + sin(a) * d, e: folha ? [1.3, 0.6, 1.3] : 1 }];
  });
}

const toalha = (contorno, alto, dobras, extra = 0) => corpo(contorno, [[-0.05, alto], [-0.012, alto - 0.008], [0, alto - 0.035], [0.012, alto * 0.72], [0.03, alto * 0.45], [0.05, alto * 0.2], [0.06, 0.03]], { onda: (i, k) => sin(i * 2 * PI * dobras) * (0.05 + extra) * k ** 1.3 });
const vela = [[torno([[0, 0.055], [0.05, 0.05], [0.09, 0.012], [0.1, 0]], 12), OURO, { y: 0.77 }], [torno([[0, 0.29], [0.04, 0.285], [0.046, 0.26], [0.046, 0]], 10), ['#fff3df', '#fffdf8'], { y: 0.81 }], [vara(0.006, 0.05, 4), '#3b2a26', { y: 1.09 }]];
function formaDaMesa(peca) {
  const t = tampo(peca), arranjos = max(1, Math.round(t.l * 1.6)), pratos = cadeiras({ ...peca, x: 0, y: 0, giro: 0 }).flatMap((c) => {
    const g = c.giro * rad, x = c.x + sin(g) * 0.33, z = c.y - cos(g) * 0.33;
    return [[torno([[0, 0.012], [0.135, 0.012], [0.145, 0]], 16), OURO, { x, y: 0.765, z }], [torno([[0, 0.012], [0.09, 0.014], [0.115, 0.022], [0.118, 0.008]], 16), '#ffffff', { x, y: 0.775, z }], [new BoxGeometry(0.05, 0.02, 0.15).translate(0, 0.01, 0), '#7c1f3d', { x, y: 0.785, z, ry: -g }]];
  });
  const pano = t.raio ? toalha(circulo(t.raio, detalhe < 1 ? 44 : 64), 0.765, Math.round(t.raio * 14)) : toalha(retangulo(t.l, t.p, 0.1, 4, 8), 0.765, Math.round((t.l + t.p) * 7), -0.02);
  const flores = t.raio ? buque(15, 0.23, { y: 0.79, flor: 0.068, n: 11, semente: peca.lugares }) : Array.from({ length: arranjos }, (_, i) => buque(9, 0.17, { x: (i - (arranjos - 1) / 2) * 0.62, y: 0.79, flor: 0.07, n: 9, semente: i * 5 + 2 })).flat();
  return juntar([[pano, ['#eadfd3', CREME]], ...pratos, ...flores, ...vela]);
}
/** Tiffany simplificada, olhando para -z: pés, travessas e encosto com varetas. O estofado é outra peça, porque muda de cor. */
const formaDaCadeira = () => juntar([
  ...[[-1, -1], [1, -1]].map(([a, b]) => [vara(0.017, 0.44, 5), MADEIRA, { x: a * 0.18, z: b * 0.17 }]),
  ...[-1, 1].map((a) => [vara(0.018, 1.0, 5), MADEIRA, { x: a * 0.18, z: 0.19, rx: 0.05 }]),
  [caixa(0.42, 0.035, 0.42, 0.05), MADEIRA, { y: 0.42 }], [caixa(0.42, 0.045, 0.035, 0.016), MADEIRA, { y: 0.98, z: 0.24 }],
  ...[-1, 1].map((a) => [vara(0.011, 0.36, 4), MADEIRA, { x: a * 0.18, y: 0.18, z: -0.17, rx: PI / 2 }]),
]);
const formaDoEstofado = () => juntar([[caixa(0.4, 0.06, 0.38, 0.06), '#ffffff', { y: 0.455 }], [caixa(0.34, 0.05, 0.4, 0.05), '#ffffff', { y: 0.76, z: 0.245, rx: PI / 2 + 0.05 }]]);
const formasDaPessoa = () => {
  const braco = (a) => [[bola(0.055, 7), 0, { x: a * 0.17, y: 0.88, z: 0.02 }], [tubo(0.045, 0.05, 0.24, 7), 0, { x: a * 0.195, y: 0.79, z: -0.05, rx: 0.55, rz: a * 0.12 }], [tubo(0.038, 0.044, 0.25, 7), 0, { x: a * 0.17, y: 0.745, z: -0.2, rx: 1.3, ry: a * 0.35 }]].map(([g, , l]) => [g, '#ffffff', l]);
  return {
    roupa: juntar([[torno([[0, 0.985], [0.05, 0.98], [0.1, 0.955], [0.145, 0.9], [0.158, 0.82], [0.15, 0.7], [0.155, 0.58], [0.175, 0.5]], 12), ['#dcdcdc', '#ffffff'], { z: 0.02, e: [1, 1, 0.78] }], ...[-1, 1].flatMap((a) => [...braco(a), [tubo(0.07, 0.085, 0.36, 7), '#e6e6e6', { x: a * 0.085, y: 0.56, z: -0.16, rx: PI / 2 }]])]),
    pele: juntar([[tubo(0.042, 0.05, 0.1, 8), '#e8e8e8', { y: 1.0, z: 0.01 }], [bola(0.118, 16), ['#f2f2f2', '#ffffff'], { y: 1.14, z: -0.005, e: [0.95, 1.06, 0.98] }], ...[-1, 1].map((a) => [bola(0.036, 6), '#ffffff', { x: a * 0.125, y: 0.785, z: -0.32 }])]),
    curto: juntar([[calota(0.127, 0.56), ['#d2d2d2', '#ffffff'], { y: 1.152, z: 0.008, rx: 0.55, e: [1, 1.04, 1.02] }], [bola(0.07, 8), '#ffffff', { x: 0.025, y: 1.245, z: -0.055, e: [1.25, 0.6, 0.9] }]]),
    longo: juntar([[calota(0.129, 0.58), ['#d2d2d2', '#ffffff'], { y: 1.15, z: 0.008, rx: 0.55, e: [1.02, 1.04, 1.02] }], [bola(0.105, 9), ['#d8d8d8', '#ffffff'], { y: 1.04, z: 0.07, e: [1.05, 1.25, 0.6] }], [bola(0.055, 7), '#ffffff', { y: 1.27, z: 0.06 }]]),
  };
};

/* ---------- Peças fixas ---------- */

function pano(l, a, dobras, fundo, recorte) {
  const g = new PlaneGeometry(l, a, dobras * 6, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = 0.5 - p.getY(i) / a; p.setZ(i, sin((x / l) * dobras * 2 * PI) * fundo * (0.5 + 0.5 * t)); if (recorte) p.setY(i, a / 2 - t * a * (0.55 + 0.45 * abs(sin((x / l) * recorte * PI)))); }
  g.computeVertexNormals(); return g;
}
const FORMAS = {
  Palco: () => {
    const cor = ['#33081a', '#7a1b3a'], partes = [
      [corpo(retangulo(3.2, 1.4, 0.18), [[-0.04, 0.42], [0, 0.38], [0, 0.34]]), '#e8cda3'], [corpo(retangulo(3.12, 1.32, 0.14), [[0, 0.36], [0, 0]]), ['#4a0e22', '#6d1733']],
      [caixa(0.9, 0.2, 0.34, 0.04), '#e8cda3', { x: 2.1, z: 1.56 }],
      [pano(5.7, 2.95, 22, 0.075), cor, { y: 1.9, z: -1.12 }], [pano(5.7, 2.95, 22, 0.075), cor, { y: 1.9, z: -1.16, ry: PI }], [pano(5.9, 0.75, 20, 0.05, 6), ['#6d1733', '#8c2343'], { y: 3.06, z: -1.02 }],
      ...[-1, 1].flatMap((a) => [[vara(0.06, 3.2, 10), CREME, { x: a * 2.98, y: 0.3, z: -1.12 }], [bola(0.13, 12), OURO, { x: a * 2.98, y: 3.58, z: -1.12 }],
        [caixa(0.56, 1.15, 0.46, 0.06), ['#2c0a16', '#45202c'], { x: a * 2.45, y: 0.42, z: -0.35, ry: a * -0.25 }], ...[[0.36, 0.19], [0.82, 0.11]].map(([y, r]) => [new CylinderGeometry(r, r * 0.8, 0.05, 16), '#8a6470', { x: a * (2.45 - 0.06), y: 0.42 + y, z: -0.12, rx: PI / 2, rz: a * 0.25 }]),
        ...buque(16, 0.34, { x: a * 2.75, y: 0.44, z: 0.95, flor: 0.13, semente: 4 + a })]),
      [vara(0.05, 5.96, 10), CREME, { x: 2.98, y: 3.42, z: -1.12, rz: PI / 2 }],
      [new CylinderGeometry(0.92, 0.92, 0.05, 48), [OURO, '#ffd65e'], { y: 2.05, z: -0.98, rx: PI / 2 }],
      [corpo(retangulo(0.95, 0.36, 0.16, 6), [[-0.05, 0.98], [0, 0.93], [0, 0]]), ['#f1e6da', '#ffffff'], { y: 0.42, z: 0.05 }], [new CylinderGeometry(0.27, 0.27, 0.03, 32), OURO, { y: 0.92, z: 0.42, rx: PI / 2 }],
      ...[-1, 1].flatMap((a) => [[new CylinderGeometry(0.22, 0.24, 0.05, 20), '#3a1220', { x: a * 0.52, y: 1.43, z: 0.05 }], [new CylinderGeometry(0.07, 0.07, 0.055, 12), OURO, { x: a * 0.52, y: 1.435, z: 0.05 }]]), [caixa(0.36, 0.07, 0.4, 0.03), '#5c2a3a', { y: 1.4, z: 0.05 }],
    ];
    return juntar(partes);
  },
  Bolo: () => {
    const andar = (r, a, y) => [[torno([[0, a], [r - 0.03, a], [r, a - 0.03], [r, 0]], 28), ['#f6e9de', '#ffffff'], { y }], [torno([[r + 0.008, 0.05], [r + 0.008, 0]], 28, { tampa: false }), OURO, { y: y + 0.005 }]];
    return juntar([
      [toalha(circulo(0.56, 48), 0.78, 9), ['#eadfd3', CREME]], [torno([[0, 0.04], [0.4, 0.04], [0.43, 0]], 28), OURO, { y: 0.78 }], ...andar(0.33, 0.3, 0.82), ...andar(0.24, 0.27, 1.12), ...andar(0.15, 0.24, 1.39),
      ...buque(7, 0.1, { y: 1.63, flor: 0.055, semente: 2 }), ...buque(6, 0.1, { x: 0.22, y: 1.12, z: 0.18, flor: 0.05, semente: 9 }), ...buque(6, 0.1, { x: -0.3, y: 0.84, z: 0.2, flor: 0.05, semente: 5 }),
      [new TorusGeometry(1.22, 0.045, 8, 64), OURO, { y: 1.3, z: -0.55 }], [corpo(retangulo(0.9, 0.24, 0.1), [[-0.03, 0.12], [0, 0.09], [0, 0]]), '#e8cda3', { z: -0.55 }],
      ...Array.from({ length: 9 }, (_, i) => { const a = (195 + i * 11) * rad; return buque(5, 0.15, { x: cos(a) * 1.22, y: 1.26 + sin(a) * 1.22, z: -0.52, flor: 0.1, semente: i * 3 }); }).flat(),
      ...Array.from({ length: 5 }, (_, i) => { const a = (25 + i * 11) * rad; return buque(5, 0.13, { x: cos(a) * 1.22, y: 1.26 + sin(a) * 1.22, z: -0.52, flor: 0.09, semente: i * 3 + 1 }); }).flat(),
    ]);
  },
  Bar: () => juntar([
    [corpo(retangulo(1.75, 1.0, 0.16), [[-0.03, 0.08], [0, 0.05], [0, 0]]), '#e8cda3'],
    [corpo(retangulo(1.45, 0.3, 0.12), [[0, 0.98], [0, 0.06]]), ['#c79a66', '#dcb887'], { z: 0.1 }], ...Array.from({ length: 17 }, (_, i) => [vara(0.035, 0.9, 6), i % 2 ? '#e8cda3' : '#d3a873', { x: (i - 8) * 0.165, y: 0.07, z: 0.4 }]), [corpo(retangulo(1.58, 0.42, 0.16), [[-0.03, 1.06], [0, 1.03], [0, 0.98]]), '#ffffff', { z: 0.12 }],
    [caixa(2.7, 1.5, 0.12, 0.03), ['#c79a66', '#dcb887'], { y: 0.08, z: -0.72 }], ...[0.72, 1.12].flatMap((y, k) => [[caixa(2.5, 0.05, 0.28, 0.02), '#f3e2c4', { y, z: -0.54 }], ...Array.from({ length: 11 }, (_, i) => [torno([[0.018, 0.3], [0.02, 0.2], [0.045, 0.15], [0.045, 0]], 8), ['#7c1f3d', '#e8a33a', '#8fae8a', '#f3dcc0', '#4a0e22'][(i * 3 + k) % 5], { x: (i - 5) * 0.21, y: y + 0.05, z: -0.52 }])]),
    ...[-1, 1].flatMap((a) => [[vara(0.045, 2.35, 8), CREME, { x: a * 1.6, z: 0.75 }], [vara(0.045, 2.75, 8), CREME, { x: a * 1.6, z: -0.85 }]]),
    ...Array.from({ length: 11 }, (_, i) => [caixa(0.31, 0.05, 2.05, 0.02), i % 2 ? '#ffffff' : '#7c1f3d', { x: (i - 5) * 0.31, y: 2.5, z: 0, rx: 0.24 }]), ...Array.from({ length: 11 }, (_, i) => [new CylinderGeometry(0.155, 0.155, 0.04, 16), i % 2 ? '#ffffff' : '#7c1f3d', { x: (i - 5) * 0.31, y: 2.28, z: 1.0, rx: PI / 2 }]),
    ...Array.from({ length: 5 }, (_, i) => [torno([[0.05, 0.17], [0.035, 0.1], [0.008, 0.08], [0.008, 0.012], [0.04, 0]], 8), '#fbeec0', { x: i * 0.17 - 0.95, y: 1.06, z: 0.2 }]), ...buque(12, 0.2, { x: 1.05, y: 1.1, z: 0.1, flor: 0.09, semente: 8 }),
    ...[-0.9, 0, 0.9].flatMap((x) => [[vara(0.022, 0.7, 6), '#c79a66', { x, y: 0.08, z: 0.82 }], [torno([[0, 0.07], [0.14, 0.06], [0.16, 0.03], [0.15, 0]], 14), '#7c1f3d', { x, y: 0.77, z: 0.82 }], [torno([[0, 0.03], [0.15, 0.015], [0.16, 0]], 12), '#c79a66', { x, y: 0.08, z: 0.82 }]]),
  ]),
};

const POSTES = [[-15.4, 0.4], [-14.6, 11], [14.6, 11], [15.4, 0.4], [14.6, -11.2], [5.6, -11.7], [-5.6, -11.7], [-14.6, -11.2]];
/** Árvores, arbustos e postes na faixa de fora: nada aqui muda de lugar. [x, z, raio da copa, altura, cor] */
const COPAS = [['#4f7446', '#86a866'], ['#5e8449', '#9ab86f'], ['#43683f', '#769c5e'], ['#e8a71c', '#ffd552']];
const ARVORES = [[-12.2, -11.7, 1.35, 3, 0], [-9.4, -12, 1.0, 2.3, 1], [-7.4, -11.6, 0.8, 1.9, 2], [-3.3, -12.1, 1.05, 2.5, 1], [0.2, -12, 1.35, 3.1, 3], [3.4, -12.1, 0.95, 2.2, 0], [8, -11.8, 1.2, 2.8, 2], [10.6, -12, 0.95, 2.2, 1], [15.7, -6.2, 0.95, 2.2, 0], [15.6, -2.7, 1.2, 2.7, 3],
  [15.7, 4.2, 1.05, 2.3, 1], [15.6, 7.4, 0.95, 2.1, 2], [-15.6, -8.4, 1.15, 2.6, 2], [-15.9, -4.4, 1.1, 2.5, 0], [-15.8, 4.6, 1.2, 2.7, 3], [-15.6, 8, 0.95, 2.1, 1], [-12.3, 11.7, 0.85, 1.8, 0], [12.4, 11.8, 0.9, 1.9, 1]];
function jardim() {
  const partes = [];
  ARVORES.forEach(([x, z, r, a, c], i) => {
    partes.push([torno([[r * 0.07, a], [r * 0.09, a * 0.5], [r * 0.16, 0]], 8, { tampa: false }), ['#8a6242', '#a97d56'], { x, z }]);
    [[0, 0, 0, 1], [0.55, -0.22, 0.2, 0.66], [-0.5, -0.12, 0.32, 0.7], [0.08, -0.25, -0.55, 0.68], [-0.12, 0.42, -0.08, 0.66]].forEach(([dx, dy, dz, e], k) => { const g = i * 1.7, s = r * e * (0.94 + sorte(i * 9 + k) * 0.12); partes.push([bola(s, 13), COPAS[c], { x: x + (dx * cos(g) - dz * sin(g)) * r, y: a + r * 0.35 + dy * r, z: z + (dx * sin(g) + dz * cos(g)) * r, e: [1, 0.92, 1] }]); });
  });
  for (let i = 0; i < 74; i++) {
    const t = i / 74 * 4, lado = Math.floor(t), u = (t - lado) * 2 - 1, f = 0.4 + sorte(i) * 0.9, [x, z] = [[u * 14, -(BASE.z - f)], [BASE.x - f, u * 10], [-u * 14, BASE.z - f], [-(BASE.x - f), -u * 10]][lado], r = 0.24 + sorte(i + 200) * 0.3;
    if (abs(x) < 2.2 && z > 0) continue; // a entrada fica livre
    partes.push([bola(r, 9), COPAS[i % 3], { x, y: r * 0.45, z, e: [1.15, 0.85, 1.15] }]);
    if (i % 2) partes.push(...buque(5, r * 0.9, { x: x + 0.1, y: r * 0.9, z: z + 0.05, flor: 0.075, semente: i, achata: 0.3 }));
  }
  // Entrada: arco de flores com o tapete claro, na borda da frente.
  partes.push([new TorusGeometry(1.35, 0.05, 8, 48, PI), CREME, { y: 1.5, z: 11.6 }], ...[-1, 1].map((a) => [vara(0.05, 1.5, 8), CREME, { x: a * 1.35, z: 11.6 }]),
    ...Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * PI; return buque(5, 0.17, { x: cos(a) * 1.35, y: 1.46 + sin(a) * 1.35, z: 11.63, flor: 0.115, semente: i * 4 + 3 }); }).flat(), ...[-1, 1].flatMap((a) => buque(12, 0.32, { x: a * 1.4, y: 0.1, z: 11.75, flor: 0.13, semente: 40 + a })));
  return juntar(partes);
}

const postes = () => juntar(POSTES.flatMap(([x, z]) => [[torno([[0.045, POSTE], [0.06, 0.1], [0.14, 0.08], [0.16, 0]], 8), ['#c79a66', '#e3c79c'], { x, z }], [bola(0.11, 10), OURO, { x, y: POSTE + 0.05, z }]]));

/* ---------- Texturas desenhadas na hora ---------- */

function textura(l, a, desenhar) {
  const c = document.createElement('canvas'); c.width = l; c.height = a; desenhar(c.getContext('2d'), l, a);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
const manchar = (paradas) => textura(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); paradas.forEach(([p, cor]) => g.addColorStop(p, cor)); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
/** Gramado cortado em círculos em volta do centro, como o ponto da marca. */
const gramado = () => textura(1024, 1024 * (BASE.z / BASE.x) | 0, (c, l, a) => {
  c.fillStyle = '#c9dfb4'; c.fillRect(0, 0, l, a); const m = l / (2 * BASE.x);
  for (let r = 20; r > 0; r -= 1.5) { c.fillStyle = Math.round(r / 1.5) % 2 ? '#cde3b9' : '#c4dbae'; c.beginPath(); c.arc(l / 2, a / 2, r * m, 0, 7); c.fill(); }
  for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? '#ffffff0e' : '#5a7a3a12'; c.fillRect(sorte(i) * l, sorte(i + 0.5) * a, 1.5, 3); }
});
const tabuas = () => textura(512, 512, (c, l) => {
  for (let i = 0; i < 24; i++) { const y = i * (l / 24); c.fillStyle = ['#ecd2a8', '#e6c998', '#f0d9b3', '#e2c391'][Math.floor(sorte(i) * 4)]; c.fillRect(0, y, l, l / 24); c.fillStyle = '#b98f5a55'; c.fillRect(0, y, l, 1.5); c.fillRect(sorte(i + 30) * l, y, 1.5, l / 24); }
});
const deCima = (g, l, p) => { const pos = g.attributes.position; return g.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: pos.count }, (_, i) => [pos.getX(i) / (2 * l) + 0.5, 0.5 - pos.getZ(i) / (2 * p)]).flat(), 2)); };

/* ---------- O salão ---------- */

export function criarSalao(el, { aoPassar, aoTocarMesa, aoTocarCadeira, aoPegar, podePegar = () => false, aoMover, podeMover = () => !!aoMover, reduzir = false } = {}) {
  const desenho = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }), tela = desenho.domElement;
  const cena = new Scene(), camera = new PerspectiveCamera(22, 1, 1, 200), limpar = [];
  const guardar = (x) => (limpar.push(x), x), noiteU = { value: 0 };
  desenho.shadowMap.enabled = true; desenho.shadowMap.autoUpdate = false;
  el.append(tela);

  /* Materiais: tudo fosco. A vela da mesa ilumina toalha, cadeiras e pessoas na conta do próprio material, sem luz de verdade para cada uma. */
  const fosco = guardar(new MeshLambertMaterial({ vertexColors: true }));
  fosco.onBeforeCompile = (s) => {
    s.uniforms.noite = noiteU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 vela; varying vec3 vVela; varying float vAcesa;').replace('#include <project_vertex>', '#include <project_vertex>\nvAcesa = vela.z; vVela = (viewMatrix * vec4(vela.x, 1.25, vela.y, 1.)).xyz - mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float noite; varying vec3 vVela; varying float vAcesa;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float longe = dot(vVela, vVela); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .32) * vAcesa * noite * (.16 + max(dot(normal, vVela * inversesqrt(longe + 1e-4)), 0.)) * 2.4 / (1. + longe * .8);`);
  };
  const basico = (o) => guardar(new MeshBasicMaterial({ transparent: true, depthWrite: false, ...o }));
  const malha = (geo, mat, pai = cena, sombra = true) => { const m = new Mesh(guardar(geo), mat); m.castShadow = m.receiveShadow = sombra; pai.add(m); return m; };
  const mancha = guardar(manchar([[0, '#ffffffff'], [0.55, '#ffffff8c'], [1, '#ffffff00']])), brilho = guardar(manchar([[0, '#ffffffff'], [0.12, '#ffffffb0'], [0.4, '#ffffff30'], [1, '#ffffff00']]));

  /* Base */
  const grama = guardar(new MeshLambertMaterial({ map: guardar(gramado()) })), madeira = guardar(new MeshLambertMaterial({ map: guardar(tabuas()) })), piso = guardar(new MeshLambertMaterial({ map: guardar(textura(512, 512, (c) => { const g = c.createRadialGradient(256, 256, 0, 256, 256, 256); g.addColorStop(0, '#ffd451'); g.addColorStop(0.62, OURO); g.addColorStop(1, '#fdb913'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#fff3c455'; c.lineWidth = 2.5; for (const r of [70, 140, 210]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); } })), emissive: OURO, emissiveIntensity: 0 }));
  const borda = retangulo(BASE.x, BASE.z, BASE.raio, 14);
  malha(deCima(corpo(borda, [[-0.16, 0], [-0.05, -0.03], [0, -0.12], [0, -0.26]]), BASE.x, BASE.z), grama);
  malha(juntar([[corpo(borda, [[-0.1, -0.22], [-0.1, -0.26], [-0.04, -0.32], [-0.04, -1.0], [-0.12, -1.08]], { tampa: false }), ['#f7eee4', '#ffffff']], [new CylinderGeometry(0.3, 0.3, 0.05, 32), OURO, { y: -0.66, z: BASE.z - 0.04, rx: PI / 2 }]]), fosco);
  malha(jardim(), fosco); malha(postes(), fosco, cena, false); // a sombra fina e comprida dos postes parecia um risco no gramado
  malha(deCima(corpo(retangulo(0.8, 1.2, 0.1), [[-0.02, 0.05], [0, 0.03], [0, 0]]), 3, 3).translate(0, 0, 11.35), madeira);
  const chao = malha(new PlaneGeometry(BASE.x * 2 + 9, BASE.z * 2 + 9).rotateX(-PI / 2).translate(-0.6, -1.1, 0.8), basico({ color: '#2c0a16', opacity: 0.34, map: guardar(textura(256, 256, (c) => { c.shadowColor = '#fff'; c.shadowBlur = 34; c.shadowOffsetX = 400; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-400 + 38, 42, 180, 172, 24); c.fill(); })) }), cena, false);
  chao.renderOrder = -1;

  /* Luz */
  const ceu = new HemisphereLight(DIA.ceu, DIA.chao, DIA.forcaDoCeu), sol = new DirectionalLight(DIA.sol, DIA.forcaDoSol), volta = new DirectionalLight('#ffe2dc', DIA.volta), festa = new PointLight('#ffb765', 0, 17, 1.2), ribalta = new PointLight('#ff9a6b', 0, 8, 1.1);
  sol.position.set(15, 19, 11); volta.position.set(-13, 7, 16); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 2.4; sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.06; sol.shadow.intensity = 0.9;
  Object.assign(sol.shadow.camera, { left: -20, right: 20, top: 17, bottom: -17, near: 2, far: 60 });
  cena.add(ceu, sol, volta, festa, ribalta);

  /* Lotes de instâncias */
  const todosOsLotes = []; let longeDaMesa = true;
  function lote(fazer, mat, { cores = false, sombra = true, comVela = true, duas = false } = {}) {
    const geos = [fazer(), ...(duas ? [grosso(fazer)] : [])].map(guardar), malhas = []; let cap = 0;
    const l = {
      n: 0,
      zerar(n) {
        if (n > cap) {
          l.sair(); for (const g of geos) g.dispose(); cap = Math.ceil(n * 1.3) + 4;
          const matrizes = new InstancedBufferAttribute(new Float32Array(cap * 16), 16), tons = new InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3), velas = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
          geos.forEach((geo, k) => { // as duas versões leem as mesmas posições e cores
            const m = malhas[k] = new InstancedMesh(geo, mat, 0); m.instanceMatrix = matrizes; if (cores) m.instanceColor = tons; if (comVela) geo.setAttribute('vela', velas);
            m.castShadow = m.receiveShadow = sombra; m.frustumCulled = false; m.visible = k === (longeDaMesa && duas ? 1 : 0); cena.add(m);
          });
          Object.assign(l, { matrizes, tons, velas });
        }
        for (const m of malhas) m.count = n; l.n = 0;
      },
      por(i, m, mesa) { m.toArray(l.matrizes.array, i * 16); l.matrizes.needsUpdate = true; if (mesa && comVela) { l.velas.setXYZ(i, mesa.x, mesa.z, mesa.acesa ? 1 : 0); l.velas.needsUpdate = true; } },
      cor(i, c) { C.set(c).toArray(l.tons.array, i * 3); l.tons.needsUpdate = true; },
      trocar() { if (duas) malhas.forEach((m, k) => { m.visible = k === (longeDaMesa ? 1 : 0); }); },
      sair() { for (const m of malhas.splice(0)) { cena.remove(m); m.dispose(); } },
    };
    todosOsLotes.push(l);
    limpar.push({ dispose: l.sair }); return l;
  }
  const daPessoa = (k) => lote(() => formasDaPessoa()[k], fosco, { cores: true, duas: true }), plano = () => new PlaneGeometry(1, 1).rotateX(-PI / 2);
  const matSombra = basico({ map: mancha, color: '#3c4a1e', opacity: 0.42 }), matPoca = basico({ map: brilho, color: '#ffb347', opacity: 0, blending: AdditiveBlending });
  const L = {
    cadeira: lote(formaDaCadeira, fosco, { duas: true }), estofado: lote(formaDoEstofado, fosco, { cores: true, duas: true }), roupa: daPessoa('roupa'), pele: daPessoa('pele'), curto: daPessoa('curto'), longo: daPessoa('longo'),
    chama: lote(() => torno([[0.001, 0.085], [0.007, 0.06], [0.015, 0.03], [0.013, 0.01], [0.001, 0]], 14).translate(0, 1.11, 0), guardar(new MeshBasicMaterial({ color: '#ffa21a' })), { sombra: false, comVela: false }),
    sombra: lote(plano, matSombra, { sombra: false, comVela: false }),
    poca: lote(plano, matPoca, { sombra: false, comVela: false }),
    // A cadeira escolhida: aro no chão e a armação dourada, que aparece mesmo do outro lado da mesa. Sem luz, para o ouro não escurecer à noite.
    aro: lote(() => juntar([[new TorusGeometry(0.42, 0.035, 8, 40), OURO, { y: 0.04, rx: PI / 2 }], [caixa(0.46, 0.045, 0.44, 0.07), OURO, { y: 0.45 }], [caixa(0.47, 0.075, 0.06, 0.025), OURO, { y: 0.965, z: 0.24 }], ...[-1, 1].map((a) => [vara(0.03, 0.98, 8), OURO, { x: a * 0.18, y: 0.02, z: 0.19, rx: 0.05 }])]), guardar(new MeshBasicMaterial({ color: OURO })), { sombra: false, comVela: false }),
  };
  const mesas = new Map(); // formato (tipo e lugares) -> lote
  const luzes = (cor, tamanho) => { const g = guardar(new BufferGeometry()), m = guardar(new PointsMaterial({ map: brilho, color: cor, size: tamanho, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })), p = new Points(g, m); p.frustumCulled = false; cena.add(p); return p; };
  const halos = luzes('#ffb54d', 2.4), faiscas = luzes('#ffc05a', 2);

  /* Varais: dos postes até um aro dourado pendurado em cima da pista. */
  const varal = new Group(), lampada = guardar(new MeshBasicMaterial({ color: '#fff0c8' })), fio = guardar(new LineBasicMaterial({ color: '#6b4a3a', transparent: true, opacity: 0.32 })); cena.add(varal);
  let bulbos = null, centroDoVaral = '';
  function esticar(x, z) {
    if (centroDoVaral === `${x},${z}`) return; centroDoVaral = `${x},${z}`;
    for (const m of [...varal.children]) { varal.remove(m); m.geometry.dispose(); m.dispose?.(); }
    const linhas = [], pontos = [];
    for (const [px, pz] of POSTES) {
      const n = Math.round(hypot(px - x, pz - z) / 0.85), em = (t) => [mistura(px, x, t), mistura(POSTE, 4.1, t) - sin(PI * t) * 1.0, mistura(pz, z, t)];
      for (let i = 0; i < n * 2; i++) linhas.push(...em(i / (n * 2)), ...em((i + 1) / (n * 2)));
      for (let i = 1; i < n; i++) pontos.push(em(i / n));
    }
    varal.add(new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(linhas, 3)), fio));
    bulbos = new InstancedMesh(bola(0.08, 8), lampada, pontos.length); pontos.forEach(([a, b, c], i) => bulbos.setMatrixAt(i, matriz({ x: a, y: b - 0.08, z: c }))); bulbos.frustumCulled = false;
    const aro = new Mesh(juntar([[new TorusGeometry(0.55, 0.04, 8, 40), OURO, { x, y: 4.1, z, rx: PI / 2 }]]), fosco); varal.add(bulbos, aro);
    faiscas.geometry.dispose(); faiscas.geometry.setAttribute('position', new Float32BufferAttribute(pontos.flatMap(([a, b, c]) => [a, b - 0.08, c]), 3)); festa.position.set(x, 3.6, z);
  }

  /* Morros e céu só aparecem para quem está sentado: na maquete de fora eles não existem. */
  const longe = basico({ vertexColors: true, opacity: 0, depthWrite: true }), horizonte = malha(juntar([
    [corpo(circulo(70, 64), [[0, -0.6], [0, -0.7]]), '#c3cf98'],
    ...[[34, 3.2, '#9fb57e', 1], [44, 5.6, '#b6c79b', 2], [56, 8.6, '#ccd8ba', 3]].map(([r, a, cor, s]) => { const g = new CylinderGeometry(r, r, 1, 96, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) > 0 ? a * (0.62 + 0.24 * sin(t * 3 + s) + 0.14 * sin(t * 7 + s * 2.6)) : -1.2); } g.index.array.reverse(); return [g, cor]; }),
  ]), longe, cena, false); horizonte.visible = false; horizonte.renderOrder = -2;

  /* Peças paradas, uma malha cada */
  const formas = new Map(), soltas = new Map();
  function peca3d(tipo) {
    const g = new Group();
    if (tipo === 'Pista') {
      const f = formas.get(tipo) ?? [deCima(corpo(circulo(3.5, 80), [[-0.05, 0.1], [0, 0.06], [0, 0]]), 3.5, 3.5), deCima(corpo(circulo(2.8, 80), [[-0.05, 0.17], [0, 0.13], [0, 0.08]]), 2.8, 2.8), juntar([[corpo(circulo(2.92, 80), [[-0.02, 0.13], [0, 0.11], [0, 0.08]]), '#ffffff']])].map(guardar); formas.set(tipo, f);
      f.forEach((geo, i) => { const m = new Mesh(geo, [madeira, piso, fosco][i]); m.castShadow = i === 0; m.receiveShadow = true; g.add(m); });
    } else { if (!formas.has(tipo)) formas.set(tipo, guardar(FORMAS[tipo]())); const geo = formas.get(tipo).clone(); g.userData.propria = geo; geo.setAttribute('vela', new Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)); const m = new Mesh(geo, fosco); m.castShadow = m.receiveShadow = true; g.add(m); }
    cena.add(g); return g;
  }

  /* Dados -> cena */
  // Quem acabou de confirmar aparece crescendo na cadeira.
  const chegada = (gente, velha) => { const nova = gente && !primeira && !reduzir && !(velha?.gente && velha.nasce === 1); return { nova, nasce: nova ? 0 : 1 }; };
  let pecas = [], itens = new Map(), acesas = new Set(), sentado = null, primeira = true;
  const lerItem = (p, estados, antes) => {
    const item = { p, x: p.x, z: p.y, sobe: antes?.sobe ?? 0, acesa: acesas.has(p.id), mesa: temLugares(p), cadeiras: [] };
    if (item.mesa) item.cadeiras = cadeiras({ ...p, x: 0, y: 0 }).map((c) => {
      const chave = chaveDe(p.id, c.cadeira), estado = estados.get(chave) ?? 'livre', gente = estado === 'confirmada' || estado === 'escolhida', velha = antes?.cadeiras[c.cadeira], s = [...chave].reduce((n, l) => (n * 31 + l.charCodeAt(0)) % 9973, 7);
      return { ...c, chave, estado, gente, s, cabelo: sorte(s + 3) < 0.5 ? 'curto' : 'longo', ...chegada(gente, velha) };
    });
    return item;
  };
  function atualizar(dados) {
    pecas = dados.pecas; acesas = dados.acesas ?? new Set(); cheias = dados.cheias ?? null; avisos = dados.avisos ?? null;
    const antes = itens; itens = new Map(pecas.map((p) => [p.id, lerItem(p, dados.estados ?? new Map(), antes.get(p.id))]));
    for (const [id, g] of soltas) if (!itens.has(id)) { cena.remove(g); g.userData.propria?.dispose(); soltas.delete(id); }
    for (const [id, i] of itens) if (!i.mesa && !soltas.has(id)) soltas.set(id, peca3d(i.p.tipo));
    const comMesa = [...itens.values()].filter((i) => i.mesa), todas = comMesa.flatMap((i) => i.cadeiras), gente = todas.filter((c) => c.gente), escolhidas = todas.filter((c) => marcada(c.estado)).length;
    const formatos = new Map(); for (const i of comMesa) { i.formato = `${i.p.tipo}${i.p.lugares}`; formatos.set(i.formato, (formatos.get(i.formato) ?? 0) + 1); if (!mesas.has(i.formato)) mesas.set(i.formato, lote(() => formaDaMesa(i.p), fosco, { duas: true })); }
    for (const [f, l] of mesas) l.zerar(formatos.get(f) ?? 0);
    L.cadeira.zerar(todas.length); L.estofado.zerar(todas.length); L.roupa.zerar(gente.length); L.pele.zerar(gente.length); for (const c of ['curto', 'longo']) L[c].zerar(gente.filter((g) => g.cabelo === c).length);
    L.chama.zerar(comMesa.filter((i) => i.acesa).length); L.sombra.zerar(itens.size + ARVORES.length); L.poca.zerar(comMesa.length); L.aro.zerar(escolhidas);
    const velas = comMesa.filter((i) => i.acesa).length; if (halos.geometry.attributes.position?.count !== velas) { halos.geometry.dispose(); halos.geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(velas * 3), 3)); }
    for (const item of itens.values()) {
      if (item.mesa) { item.i = mesas.get(item.formato).n++; item.poca = L.poca.n++; if (item.acesa) item.chama = L.chama.n++; }
      item.sombra = L.sombra.n++;
      for (const c of item.cadeiras) {
        c.i = L.cadeira.n++; L.estofado.cor(c.i, ASSENTO[c.estado]);
        if (marcada(c.estado)) { c.aro = L.aro.n++; }
        if (c.gente) { c.g = L.roupa.n++; c.k = L[c.cabelo].n++; L.roupa.cor(c.g, ROUPAS[Math.floor(sorte(c.s) * ROUPAS.length)]); L.pele.cor(c.g, PELES[Math.floor(sorte(c.s + 1) * PELES.length)]); L[c.cabelo].cor(c.k, CABELOS[Math.floor(sorte(c.s + 2) * CABELOS.length)]); }
      }
      colocar(item);
    }
    ARVORES.forEach(([x, z, r], i) => L.sombra.por(itens.size + i, matriz({ x, y: 0.012, z, e: r * 2.9 })));
    const pista = pecas.find((p) => p.tipo === 'Pista'); esticar(pista?.x ?? 0, pista?.y ?? 0);
    const novas = [...itens.values()].filter((i) => i.cadeiras.some((c) => c.nova));
    if (novas.length) animar('nasce', 520, (t) => novas.forEach((i) => { if (itens.get(i.p.id) !== i) return; i.cadeiras.forEach((c) => { if (c.nova) c.nasce = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; }); colocar(i); }));
    if (planta || cheias) rotular();
    if (!arraste) marcar();
    primeira = false; pedir();
  }

  /** Põe a peça e tudo que está em volta dela no lugar, com a altura em que ela está levantada. */
  const MC = new Matrix4(), MP = new Matrix4();
  function colocar(item) {
    const { p, x, z, sobe } = item, giro = -(p.giro ?? 0) * rad, m = medidas(p), l = m.raio ?? m.l, f = m.raio ?? m.p;
    L.sombra.por(item.sombra, matriz({ x, y: 0.012 + sobe * 0.01, z, ry: giro, e: [l * 2.5, 1, f * 2.5] }));
    if (!item.mesa) { const g = soltas.get(p.id); g.position.set(x, sobe, z); g.rotation.y = giro; iluminar(p, g, x, z); desenho.shadowMap.needsUpdate = true; return; }
    mesas.get(item.formato).por(item.i, matriz({ x, y: sobe, z, ry: giro }), item);
    L.poca.por(item.poca, matriz({ x, y: 0.02, z, e: item.acesa ? l * 4.4 : 0 }));
    if (item.acesa) { L.chama.por(item.chama, matriz({ x, y: sobe, z })); halos.geometry.attributes.position.setXYZ(item.chama, x, 1.2 + sobe, z).needsUpdate = true; }
    for (const c of item.cadeiras) {
      const cx = x + c.x, cz = z + c.y, ry = -c.giro * rad;
      MC.copy(matriz({ x: cx, y: sobe * 0.55, z: cz, ry })); L.cadeira.por(c.i, MC, item); L.estofado.por(c.i, MC, item);
      if (c.aro != null) L.aro.por(c.aro, MC);
      if (!c.gente) continue;
      const some = sentado?.chave === c.chave, e = some ? 0 : (0.95 + sorte(c.s + 5) * 0.1) * c.nasce;
      MP.copy(matriz({ x: cx, y: sobe * 0.55, z: cz, ry: ry + (sorte(c.s + 6) - 0.5) * 0.35, e: [e, e * 0.6 + 0.4 * e * c.nasce, e] }));
      L.roupa.por(c.g, MP, item); L.pele.por(c.g, MP, item); L[c.cabelo].por(c.k, MP, item);
    }
    desenho.shadowMap.needsUpdate = true;
  }

  /** À noite, bar e bolo têm uma luz própria um passo à frente; o palco ganha a ribalta. */
  function iluminar(p, g, x, z) {
    const a = (p.giro ?? 0) * rad, em = (d) => [x - sin(a) * d, z + cos(a) * d];
    if (p.tipo === 'Palco') { const [lx, lz] = em(0.9); ribalta.position.set(lx, 1.9, lz); }
    if (p.tipo !== 'Bar' && p.tipo !== 'Bolo') return;
    const luz = g.children[0].geometry.attributes.vela, [lx, lz] = em(1.15); for (let i = 0; i < luz.count; i++) luz.setXYZ(i, lx, lz, 0.9); luz.needsUpdate = true;
  }

  /* Desenhar só quando preciso */
  const animacoes = new Map(); let quadro = 0, L0 = 0, A0 = 0, ultimo = 0, lentos = 0, razao = 1, simples = false;
  const pedir = () => { quadro ||= requestAnimationFrame(desenhar); };
  function animar(nome, dur, passo, fim) {
    if (reduzir || dur <= 0) { animacoes.delete(nome); passo(1); fim?.(); return pedir(); }
    animacoes.set(nome, { inicio: 0, dur, passo, fim }); pedir();
  }
  function desenhar(agora) {
    quadro = 0; if (!L0) return;
    // Aparelho lento: primeiro baixa a nitidez, depois fica só com as formas simples.
    if (animacoes.size && agora - ultimo < 250) { lentos = agora - ultimo > 42 ? lentos + 1 : 0; if (lentos > 12) { lentos = 0; if (razao > 1) desenho.setPixelRatio(razao = max(1, razao * 0.75)); else simples = true; } } ultimo = agora;
    for (const [nome, a] of [...animacoes]) { a.inicio ||= agora; const t = min(1, (agora - a.inicio) / a.dur); a.passo(t); if (t === 1 && animacoes.get(nome) === a) { animacoes.delete(nome); a.fim?.(); } }
    if (rotulos) { matRotulo.uniforms.solto.value = planta ? 0 : 32 / pxPorMetro(); matRotulo.uniforms.tamanho.value = max(1, 28 / pxPorMetro());   // de cima, no celular, o número continua do tamanho de um texto
     rotulos.visible = planta ? !arraste?.andou : !!cheias && !sentado; } apontar(); desenho.render(cena, camera); avisar(); if (animacoes.size) pedir();
  }

  /* Câmera: um alvo, dois giros, quanto cabe na altura da tela (meia) e a lente. Trocar a lente mantém o tamanho. */
  const v = { x: 0, y: 0, z: 0, az: 0.6, el: 0.6, meia: 14, lente: 22 }; let geral = 14, aberta = null, planta = false, foco = null, passando = null;
  const olho = (o) => { const d = o.meia / tan((o.lente * rad) / 2); return [o.x + d * sin(o.az) * cos(o.el), o.y + d * sin(o.el), o.z + d * cos(o.az) * cos(o.el), d]; };
  function apontar() {
    const [x, y, z, d] = olho(v); camera.position.set(x, y, z); camera.fov = v.lente; camera.near = max(0.08, d - 45); camera.far = sentado || y < 12 ? 160 : d + 60; camera.updateProjectionMatrix(); camera.lookAt(v.x, v.y, v.z); camera.updateMatrixWorld();
    varal.visible = faiscas.visible = !planta && (!!sentado || v.meia > 5.5); // de perto, as lâmpadas passariam na frente da mesa
    const aoLonge = simples || (!sentado && pxPorMetro() < 62); if (aoLonge !== longeDaMesa) { longeDaMesa = aoLonge; for (const l of todosOsLotes) l.trocar(); }
    longe.opacity = prende((7 - y) / 4, 0, 1); chao.visible = !planta; horizonte.visible = longe.opacity > 0;
  }
  const cantosDaBase = retangulo(BASE.x, BASE.z, BASE.raio, 2);
  /** Enquadra a base inteira neste ângulo: projeta os cantos e corrige o centro e o tamanho até encostarem na borda. */
  function enquadrar(az, el, lente, folga) {
    const o = { x: 0, y: 0, z: 0, az, el, lente, meia: 14 }, a = L0 / A0, ca = cos(az), sa = sin(az), ce = cos(el), se = sin(el);
    for (let n = 0; n < 8; n++) {
      const d = o.meia / tan((lente * rad) / 2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [bx, bz] of cantosDaBase) for (const cy of planta ? [0] : [-1.1, bz < 0 ? 4.5 : 2]) {
        const x = bx - o.x, y = cy - o.y, z = bz - o.z, perto = d / (d - (x * sa + z * ca) * ce - y * se), u = (x * ca - z * sa) * perto, w = (y * ce - (x * sa + z * ca) * se) * perto;
        x0 = min(x0, u); x1 = max(x1, u); y0 = min(y0, w); y1 = max(y1, w);
      }
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; o.x += mx * ca - my * se * sa; o.z += -mx * sa - my * se * ca; o.y += my * ce; o.meia = max((y1 - y0) / 2, (x1 - x0) / 2 / a) * folga;
    }
    return o;
  }
  const emPe = () => L0 / A0 < 0.9;
  const tudo = (az, el) => (planta ? enquadrar(emPe() ? PI / 2 : 0, PI / 2 - 0.0005, 6, 1.11) : enquadrar(az, el, 20, 1.04));
  /** A vista aberta. Em tela em pé a base inteira ficaria pequena: chega perto da pista e do palco e deixa o gramado passar das bordas. */
  const abrir = (az, el) => { const o = tudo(az, el); return planta || !emPe() ? o : { ...o, x: 0, y: 0, z: -2, meia: o.meia * 0.66 }; };
  // `aberta` guarda como a vista atual foi enquadrada, para girar sem cortar a base; vira null quando a pessoa aproxima.
  const inicio = () => { aberta = abrir; return emPe() ? abrir(-0.55, 0.72) : abrir(-0.4, 0.6); };
  function voar(para, dur = 900, fim) {
    const de = { ...v }; para = { ...de, ...para }; para.az = de.az + ((((para.az - de.az + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
    animar('voo', dur, (t) => { const s = suave(t); for (const k in v) v[k] = k === 'meia' ? exp(mistura(log(de.meia), log(para.meia), s)) : mistura(de[k], para[k], s); }, fim);
  }
  const levantar = () => { if (!sentado) return; const { mesaId } = sentado; sentado = null; const i = itens.get(mesaId); if (i) colocar(i); };
  function focar(id) {
    levantar(); foco = itens.has(id) ? id : null; if (!foco) { marcar(); return voar(inicio()); }
    const i = itens.get(foco), m = medidas(i.p), r = m.raio ?? max(m.l, m.p), estreita = L0 < 600;
    if (planta) { marcar(); return pedir(); }
    aberta = null;
    // Vira no máximo um pouco, para o lado em que a pista aparece atrás da mesa.
    const lado = Math.atan2(i.x, i.z), volta = ((((lado - v.az + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, meia = max(r * 1.55, (r * 1.35) / (L0 / A0));
    voar({ x: i.x, z: i.z, y: estreita ? 0.5 - meia * 0.22 : 0.95, az: v.az + prende(volta, -0.7, 0.7), el: 0.56, lente: 24, meia });
  }
  const sentar = (az, el, meia) => { const o = { ...v, az, el, meia, x: 0, y: 0, z: 0 }, [x, y, z] = olho(o); return { ...o, x: sentado.x - x, y: sentado.y - y, z: sentado.z - z }; };
  function verDaqui(mesaId, cadeira) {
    const i = itens.get(mesaId), c = i?.cadeiras[cadeira]; if (!c) return; if (planta) porPlanta(false, false); levantar(); passar(null); aberta = null;
    const px = i.x + c.x, pz = i.z + c.y, g = c.giro * rad, alvo = ['Palco', 'Pista'].map((t) => pecas.find((p) => p.tipo === t)).filter(Boolean), ax = alvo.reduce((s, p) => s + p.x, 0) / (alvo.length || 1), az = alvo.reduce((s, p) => s + p.y, 0) / (alvo.length || 1);
    sentado = { mesaId, chave: c.chave, cadeira, x: px - sin(g) * 0.25, y: 1.52, z: pz + cos(g) * 0.25 };
    const lente = emPe() ? 74 : 56, antes = v.lente; v.lente = lente; const para = sentar(Math.atan2(px - ax, pz - az), -0.03, 1.2 * tan((lente * rad) / 2)); v.lente = antes;
    voar(para, 1500); colocar(i);
  }
  function porPlanta(sim, voa = true) { if (sim === planta) return; levantar(); passar(null); planta = sim; if (sim) rotular(); else if (cheias) rotular(); geral = tudo(v.az, v.el).meia; marcar(); if (voa) { if (foco && !sim) focar(foco); else voar(inicio(), 1000); } }
  function anoitecer(sim) {
    const de = noiteU.value, ate = sim ? 1 : 0, c = (a, b, t) => C.set(a).lerp(C2.set(b), t); if (de === ate && !animacoes.has('noite')) return;
    animar('noite', 700, (t) => {
      const n = noiteU.value = mistura(de, ate, t);
      const cor = (k) => c(DIA[k], NOITE[k], n), forca = (k) => mistura(DIA[k], NOITE[k], n);
      sol.color.copy(cor('sol')); sol.intensity = forca('forcaDoSol'); volta.intensity = forca('volta'); ceu.color.copy(cor('ceu')); ceu.groundColor.copy(cor('chao')); ceu.intensity = forca('forcaDoCeu');
      festa.intensity = 20 * n; ribalta.intensity = 11 * n; piso.emissiveIntensity = 0.32 * n; piso.color.set('#ffffff').lerp(C2.set('#bfb09c'), n); matPoca.opacity = n; matSombra.opacity = mistura(0.42, 0.3, n);
      halos.material.opacity = mistura(0.35, 1, n); faiscas.material.opacity = 0.85 * n; lampada.color.copy(c('#fff0c8', '#ffe2a0', n)); longe.color.copy(c('#ffffff', '#5a2c3c', n));
    });
  }

  /* Nomes por cima das peças, só na vista de cima */
  let rotulos = null, folhaDeNomes = null, nomesAntes = '', avisos = null, cheias = null;   // `cheias`: com ela, os números também aparecem na maquete, de frente para quem olha
  const matRotulo = guardar(new ShaderMaterial({ transparent: true, depthTest: false, uniforms: { mapa: { value: null }, giro: { value: 0 }, solto: { value: 0 }, tamanho: { value: 1 } }, vertexShader: 'attribute vec4 casa; varying vec2 u; uniform float giro; uniform float solto; uniform float tamanho; void main(){ u=vec2((casa.z+uv.x)/6.,1.-(casa.w+1.-uv.y)/14.); vec2 p=position.xy*vec2(3.3,.98); if(solto>0.){ vec4 c=viewMatrix*vec4(casa.x,.9,casa.y,1.); c.xy+=p*solto; gl_Position=projectionMatrix*c; return; } p*=tamanho; vec2 q=vec2(p.x*cos(giro)-p.y*sin(giro),-p.x*sin(giro)-p.y*cos(giro)); gl_Position=projectionMatrix*viewMatrix*vec4(casa.x+q.x,1.6,casa.y+q.y,1.); }', fragmentShader: 'uniform sampler2D mapa; varying vec2 u; void main(){ gl_FragColor=texture2D(mapa,u); if(gl_FragColor.a<.02) discard; }' }));
  function rotular() {
    const apagada = (i) => !planta && cheias?.has(i.p.id), lista = [...itens.values()].filter((i) => planta || i.mesa).slice(0, 84).sort((a, b) => !!apagada(b) - !!apagada(a)),   // as cheias primeiro, para nunca cobrirem as outras
      aviso = (i) => (!planta && avisos?.get(i.p.id)) || '', nomes = lista.map((i) => `${i.p.nome}${apagada(i) ? '*' : ''}${aviso(i)}`).join('|');
    if (nomes !== nomesAntes) {
      nomesAntes = nomes; folhaDeNomes?.dispose();
      folhaDeNomes = textura(1536, 1064, (c) => lista.forEach((item, i) => {
        const { p, mesa } = item; c.globalAlpha = !apagada(item) ? 1 : aviso(item) ? 0.72 : 0.42;
        const x = (i % 6) * 256 + 128, y = Math.floor(i / 6) * 76 + 38, curto = p.nome.match(/^mesa\s+(\d+)$/i)?.[1] ?? p.nome, escrito = aviso(item) ? `${curto} ${aviso(item)}` : curto; let t = 40;
        c.textAlign = 'center'; c.textBaseline = 'middle'; do c.font = `650 ${t}px "Gabarito Variable", sans-serif`; while (c.measureText(escrito).width > 216 && (t -= 3) > 17);
        const l = min(240, max(60, c.measureText(escrito).width + 34)); c.fillStyle = mesa ? '#fff' : VINHO; c.beginPath(); c.roundRect(x - l / 2, y - 30, l, 60, 30); c.fill(); c.fillStyle = mesa ? VINHO : '#fff'; c.fillText(escrito, x, y + 3, 224);
      }));
      folhaDeNomes.colorSpace = ''; matRotulo.uniforms.mapa.value = folhaDeNomes;
    }
    if (rotulos) { cena.remove(rotulos); rotulos.dispose(); }
    const g = new PlaneGeometry(1, 1); rotulos = new InstancedMesh(g, matRotulo, max(1, lista.length)); const sair = rotulos.dispose.bind(rotulos); rotulos.dispose = () => { sair(); g.dispose(); }; rotulos.count = lista.length; rotulos.frustumCulled = false; rotulos.renderOrder = 9;
    g.setAttribute('casa', new InstancedBufferAttribute(new Float32Array(lista.flatMap((i, n) => [i.x, i.z, n % 6, Math.floor(n / 6)])), 4)); matRotulo.uniforms.giro.value = emPe() ? PI / 2 : 0; cena.add(rotulos);
  }

  /* Quem está embaixo do dedo: conta direta com círculos e esferas, bem mais barata que testar triângulos. */
  const O = new Vector3(), D = new Vector3();
  const raio = (px, py) => { O.set((px / L0) * 2 - 1, 1 - (py / A0) * 2, -1).unproject(camera); D.set((px / L0) * 2 - 1, 1 - (py / A0) * 2, 1).unproject(camera).sub(O).normalize(); };
  const noPlano = (y) => { const t = (y - O.y) / D.y; return t > 0 ? { t, x: O.x + D.x * t, z: O.z + D.z * t } : null; };
  function acertar(px, py) {
    raio(px, py); let melhor = null; const ver = (t, r) => { if (t > 0 && (!melhor || t < melhor.t)) melhor = { t, ...r }; };
    for (const [id, i] of itens) {
      const m = medidas(i.p), t = i.mesa ? tampo(i.p) : m, g = (i.p.giro ?? 0) * rad;
      for (const y of i.mesa ? [0.78, 0.4] : [0.1]) { const h = noPlano(y); if (!h) continue; const dx = h.x - i.x, dz = h.z - i.z, lx = dx * cos(g) + dz * sin(g), lz = dz * cos(g) - dx * sin(g); if (t.raio ? hypot(dx, dz) < t.raio + 0.04 : abs(lx) < t.l && abs(lz) < t.p) ver(h.t + (i.mesa ? 0 : 1), { id }); }
      for (const c of i.cadeiras) { P.set(i.x + c.x, c.gente ? 0.78 : 0.6, i.z + c.y).sub(O); const t2 = P.dot(D), d2 = P.lengthSq() - t2 * t2, r = c.gente ? 0.36 : 0.32; if (d2 < r * r) ver(t2 - Math.sqrt(r * r - d2), { id, cadeira: c.cadeira }); }
    }
    return melhor;
  }
  /** Do ponto no chão até a borda da mesa; a comprida conta como retângulo, para não pegar o que está longe dos lados dela. */
  const distancia = (i, c) => { const m = medidas(i.p), dx = c.x - i.x, dz = c.z - i.z; if (m.raio) return hypot(dx, dz) - m.raio; const g = (i.p.giro ?? 0) * rad, a = dx * cos(g) + dz * sin(g), b = dz * cos(g) - dx * sin(g); return hypot(max(0, abs(a) - m.l), max(0, abs(b) - m.p)); };
  const pxPorMetro = () => A0 / (2 * v.meia);

  /* Mesa em destaque: a que está em foco ou, sem foco, a que está embaixo do mouse. O cartão da tela vai junto com ela. */
  const serve = (i) => !!i && (i.mesa || (planta && podeMover()));
  let avisada = '';
  function avisar() {
    const id = sentado || arraste?.andou ? null : foco ?? (itens.get(passando)?.mesa ? passando : null), i = itens.get(id); let pos = null;
    if (i) { P.set(i.x, i.mesa ? 1.75 + i.sobe : 1.2, i.z).project(camera); pos = { x: ((P.x + 1) / 2) * L0, y: ((1 - P.y) / 2) * A0 }; }
    const agora = i ? `${id}:${pos.x.toFixed(1)}:${pos.y.toFixed(1)}` : ''; if (agora !== avisada) { avisada = agora; aoPassar?.(i ? id : null, pos); }
  }
  function erguer(id, altura) { const i = itens.get(id); if (!i) return; const de = i.sobe; animar(`sobe:${id}`, 180, (t) => { const a = itens.get(id); if (a) { a.sobe = mistura(de, altura, 1 - (1 - t) ** 3); colocar(a); } }); }
  function passar(id) { if (!serve(itens.get(id))) id = null; if (id === passando) return; if (passando) erguer(passando, 0); passando = id; if (itens.get(id)?.mesa) erguer(id, longeDaMesa ? 0.16 : 0.06); tela.style.cursor = id ? 'pointer' : ''; pedir(); }

  /* Dedo, mouse e roda. Um dedo na vertical continua rolando a página; dois dedos aproximam e arrastam. */
  const dedos = new Map(); let pegando = null, arraste = null, pinca = null, andou = 0;
  const alvo = guardar(new MeshBasicMaterial({ color: OURO, transparent: true, opacity: 0.75, depthWrite: false })), marcas = { raio: malha(new CircleGeometry(1, 48).rotateX(-PI / 2), alvo, cena, false), reta: malha(plano(), alvo, cena, false) }; marcas.raio.visible = marcas.reta.visible = false;
  const local = (e) => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const parar = () => { if (animacoes.delete('voo')) aberta = null; };
  function limitarVista() { v.meia = prende(v.meia, sentado ? 0.35 : 1.3, sentado ? 1.4 : max(geral * 1.1, 6)); if (!sentado) { v.x = prende(v.x, -SALAO.x, SALAO.x); v.z = prende(v.z, -SALAO.y - 2, SALAO.y + 6); } }
  function girar(dx, dy) { if (planta) return; parar(); if (sentado) Object.assign(v, sentar(v.az + dx, prende(v.el + dy, -0.5, 0.6), v.meia)); else { const az = v.az + dx, el = prende(v.el + dy, 0.2, 1.35); Object.assign(v, aberta?.(az, el) ?? { az, el }); } pedir(); }
  function aproximar(k, suavemente = true) { const meia = prende(v.meia * k, sentado ? 0.35 : 1.3, sentado ? 1.4 : max(geral * 1.1, 6)); if (sentado) { parar(); Object.assign(v, { lente: prende(v.lente * k, 24, 80) }); Object.assign(v, sentar(v.az, v.el, 1.2 * tan((v.lente * rad) / 2))); return pedir(); } const cheia = meia >= geral * 0.97; aberta = cheia && suavemente ? tudo : null; if (suavemente) voar(cheia ? tudo(v.az, v.el) : { meia }, cheia ? 500 : 260); else { parar(); v.meia = meia; pedir(); } }
  function deslizar(dx, dy) { parar(); if (sentado) return; aberta = null; const k = 1 / pxPorMetro(), a = -dx * k, b = (-dy * k) / max(0.35, sin(v.el)); v.x += a * cos(v.az) + b * sin(v.az); v.z += -a * sin(v.az) + b * cos(v.az); limitarVista(); pedir(); }
  const mostrarAlvo = (i, onde, folga = 1) => { const m = i && medidas(i.p); for (const [k, q] of Object.entries(marcas)) { q.visible = !!m && (k === 'raio') === !!m.raio; if (q.visible) { q.position.set(onde.x, 0.03, onde.y); q.scale.set(m.raio * folga || m.l * 2 + folga - 1, 1, m.raio * folga || m.p * 2 + folga - 1); q.rotation.y = -(i.p.giro ?? 0) * rad; } } };
  /** De cima, a peça escolhida fica com um disco dourado embaixo. */
  const marcar = () => { const i = planta && itens.get(foco); mostrarAlvo(i || null, i && { x: i.x, y: i.z }, 1.16); };
  function mover(id, x, y) { const i = itens.get(id), onde = encaixar(i.p, x, y, pecas); i.p = { ...i.p, ...onde }; pecas = pecas.map((p) => (p.id === id ? i.p : p)); i.x = onde.x; i.z = onde.y; colocar(i); if (planta) rotular(); aoMover?.(id, onde.x, onde.y); pedir(); }

  const ouvir = (alvoDoEvento, nome, f, opc) => { alvoDoEvento.addEventListener(nome, f, opc); limpar.push({ dispose: () => alvoDoEvento.removeEventListener(nome, f, opc) }); };
  ouvir(tela, 'pointerdown', (e) => {
    const [x, y] = local(e); dedos.set(e.pointerId, { x, y, x0: x, y0: y, botao: e.button }); tela.setPointerCapture(e.pointerId); andou = dedos.size > 1 ? 99 : 0; pegando = null;
    // Com o mouse, quem já está sentado se arrasta pela própria cadeira.
    if (!planta && !sentado && e.pointerType === 'mouse' && e.button === 0 && pxPorMetro() > 22) { const h = acertar(x, y); if (h?.cadeira != null && podePegar(h.id, h.cadeira)) pegando = h; }
    if (dedos.size === 2) { if (arraste) soltar(false); const [a, b] = [...dedos.values()]; pinca = { d: hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }
    // Com o dedo, só anda a peça já escolhida: quem desliza por cima das outras está rolando a página.
    if (planta && podeMover() && e.button === 0) { const h = acertar(x, y), c = h && noPlano(0); if (h && (e.pointerType === 'mouse' || h.id === foco)) { const i = itens.get(h.id); arraste = { id: h.id, dx: i.x - c.x, dz: i.z - c.z, x: i.x, z: i.z, andou: false }; } }
  });
  ouvir(tela, 'pointermove', (e) => {
    const [x, y] = local(e), d = dedos.get(e.pointerId);
    if (!d) { if (e.pointerType === 'mouse' && !sentado && !animacoes.has('voo')) passar(acertar(x, y)?.id ?? null); return; }
    const dx = x - d.x, dy = y - d.y; d.x = x; d.y = y; andou = max(andou, hypot(x - d.x0, y - d.y0));
    if (pinca && dedos.size === 2) { const [a, b] = [...dedos.values()], n = { d: hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; aproximar(pinca.d / max(20, n.d), false); deslizar(n.x - pinca.x, n.y - pinca.y); pinca = n; return; }
    if (andou < 6) return;
    if (pegando) { if (!pegando.foi) { pegando.foi = true; passar(null); aoPegar?.(pegando.id, pegando.cadeira, e); } return; }
    if (arraste) {
      const i = itens.get(arraste.id); raio(x, y); const c = noPlano(0); if (!i || !c) return;
      if (!arraste.andou) { arraste.andou = true; passar(null); erguer(arraste.id, 0.3); tela.style.cursor = 'grabbing'; if (rotulos) rotulos.visible = false; }
      const m = medidas(i.p), r = m.raio ?? m.p; i.x = prende(c.x + arraste.dx, -SALAO.x + r, SALAO.x - r); i.z = prende(c.z + arraste.dz, -SALAO.y + r, SALAO.y - r); arraste.onde = encaixar(i.p, i.x, i.z, pecas); mostrarAlvo(i, arraste.onde); colocar(i); return pedir();
    }
    if (planta || d.botao === 2 || e.shiftKey) deslizar(dx, dy); else girar(-dx * 0.0065 * (sentado ? 0.5 : 1), e.pointerType === 'mouse' ? dy * 0.005 * (sentado ? 0.6 : 1) : 0);
  });
  function soltar(valeu) {
    const { id, andou: mexeu, onde, x, z } = arraste; arraste = null; marcar(); if (!mexeu) return false; tela.style.cursor = '';
    const i = itens.get(id); erguer(id, 0); if (valeu && onde) mover(id, onde.x, onde.y); else { i.x = x; i.z = z; colocar(i); if (planta) rotular(); } marcar(); return true;
  }
  const largar = (e, valeu) => {
    const d = dedos.get(e.pointerId); if (!d) return; dedos.delete(e.pointerId); if (dedos.size < 2) pinca = null;
    const levou = pegando?.foi; pegando = null; if (levou) return;
    if (arraste && soltar(valeu)) return; if (!valeu || andou >= 6 || dedos.size || d.botao > 0) return;
    const h = acertar(d.x, d.y); if (sentado && h?.cadeira == null) return;
    // De longe a cadeira é pequena demais para o dedo: o primeiro toque só aproxima a mesa.
    if (h?.cadeira != null && !planta && pxPorMetro() * 0.45 > 19) return aoTocarCadeira?.(h.id, h.cadeira);
    if (h && serve(itens.get(h.id))) aoTocarMesa?.(h.id); else if (foco) aoTocarMesa?.(null);
  };
  ouvir(tela, 'pointerup', (e) => largar(e, true)); ouvir(tela, 'pointercancel', (e) => largar(e, false));
  ouvir(tela, 'pointerleave', () => { if (!dedos.size) passar(null); });
  ouvir(tela, 'contextmenu', (e) => e.preventDefault());
  ouvir(tela, 'wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); aproximar(exp(prende(e.deltaY, -60, 60) * 0.008), false); }, { passive: false });
  const segurar = (e) => { if (e.touches.length > 1 || arraste) e.preventDefault(); };
  ouvir(tela, 'touchstart', (e) => { const t = e.touches[0]; if (e.touches.length > 1 || (planta && podeMover() && foco && acertar(...local(t))?.id === foco)) e.preventDefault(); }, { passive: false }); ouvir(tela, 'touchmove', segurar, { passive: false });
  ouvir(tela, 'webglcontextlost', (e) => e.preventDefault()); ouvir(tela, 'webglcontextrestored', () => { desenho.shadowMap.needsUpdate = true; pedir(); });

  let medido = false, antesEmPe = false;
  const medir = () => {
    const l = el.clientWidth, a = el.clientHeight; if (!l || !a || (l === L0 && a === A0)) return; L0 = l; A0 = a;
    razao = min(devicePixelRatio || 1, l < 700 ? 1.5 : 2); desenho.setPixelRatio(razao); desenho.setSize(l, a, false); camera.aspect = l / a; geral = tudo(v.az, v.el).meia; const virou = antesEmPe !== emPe(); antesEmPe = emPe();
    if (!medido) { medido = true; const i = inicio(); Object.assign(v, i, reduzir ? {} : { az: i.az - 0.55, el: i.el + 0.12, meia: i.meia * 1.35 }); voar(i, 1500); } else if (sentado) { if (virou) verDaqui(sentado.mesaId, sentado.cadeira); } else if (planta || !foco) { parar(); Object.assign(v, inicio()); if (planta) rotular(); } else focar(foco);
    pedir();
  };
  const olheiro = new ResizeObserver(medir); olheiro.observe(el);
  halos.material.opacity = 0.35; medir();

  return {
    atualizar, focar, verDaqui, planta: porPlanta, noite: anoitecer, girar: (dx, dy = 0) => { const de = { ...v }; if (sentado) return girar(dx, dy); const az = de.az + dx, el = prende(de.el + dy, 0.2, 1.35); if (!planta) voar(aberta?.(az, el) ?? { az, el }, 320); }, aproximar, mover,
    /** O que está embaixo de um ponto da janela: a mesa, a cadeira quando dá para mirar nela, e o lugar no chão. */
    apontado(cx, cy) {
      const r = tela.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; if (x < 0 || y < 0 || x > L0 || y > A0) return null;
      const h = acertar(x, y), chao = noPlano(0); let id = itens.get(h?.id)?.mesa ? h.id : null;
      // Entre as cadeiras ainda é a mesa: soltar perto dela já vale.
      if (!id && chao) { let perto = max(0.3, 40 / pxPorMetro()); for (const [k, i] of itens) if (i.mesa) { const d = distancia(i, chao); if (d < perto) { perto = d; id = k; } } }
      return { mesaId: id, cadeira: id && h?.cadeira != null && pxPorMetro() > 34 ? h.cadeira : null, x: chao?.x, y: chao?.z };
    },
    realcar(id) { const i = itens.get(id); if (i) { mostrarAlvo(i, { x: i.x, y: i.z }, 1.14); pedir(); } else { marcar(); pedir(); } },
    passo: (dx, dy) => passoNaTela(dx, dy, planta && emPe() ? PI / 2 : planta ? 0 : v.az),
    destruir() {
      cancelAnimationFrame(quadro); quadro = -1; olheiro.disconnect(); animacoes.clear(); for (const m of varal.children) { m.geometry.dispose(); m.dispose?.(); } folhaDeNomes?.dispose(); rotulos?.dispose(); for (const g of soltas.values()) g.userData.propria?.dispose(); for (const x of limpar) x.dispose(); sol.shadow.map?.dispose(); desenho.dispose(); desenho.forceContextLoss(); tela.remove();
    },
  };
}
