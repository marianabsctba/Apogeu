// Trechos de GLSL usados por planetas, chão, nuvens e anéis.
export const AR = /* glsl */`
uniform vec3 uCentro;   // centro do astro visto da câmera, em raios do astro
uniform vec3 uSol;      // direção do Sol
uniform float uLuz;
uniform vec3 uBR, uBM, uBE;  // espalhamento do gás e da poeira, por raio do astro
uniform float uHR, uHM, uRa, uG;
// Espessura de ar até o espaço na direção de cosseno c (aproximação de Chapman).
float chapman(float X, float c) {
  float k = sqrt(1.5707963 * X);
  if (c >= 0.0) return k / ((k - 1.0) * c + 1.0);
  float s = sqrt(max(0.0, 1.0 - c * c)), X0 = X * s, k0 = sqrt(1.5707963 * X0);
  return 2.0 * k0 * exp(min(X - X0, 60.0)) - k / ((k - 1.0) * -c + 1.0);
}
vec3 luzNoPonto(vec3 p) {   // quanto da luz do Sol chega em p (posição em raios, centro na origem)
  float r = length(p), c = dot(p, uSol) / r;
  float b = r * sqrt(max(0.0, 1.0 - c * c));
  float sombra = c < 0.0 ? smoothstep(0.9985, 1.0005, b) : 1.0;
  if (sombra <= 0.0) return vec3(0.0);
  if (uRa <= 1.0) return vec3(sombra);
  float h = max(r - 1.0, 0.0);
  float oR = uHR * exp(-h / uHR) * chapman(max(r, 1.0) / uHR, c), oM = uHM * exp(-h / uHM) * chapman(max(r, 1.0) / uHM, c);
  return sombra * exp(-min(uBR * oR + uBE * oM, 80.0));
}
vec2 esfera(vec3 o, vec3 d, float r) { float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c; if (q < 0.0) return vec2(1.0, -1.0); q = sqrt(q); return vec2(-b - q, -b + q); }
// Luz espalhada entre a câmera e a distância tm; tr devolve quanto passa do que está atrás.
vec3 ar(vec3 d, float tm, out vec3 tr) {
  tr = vec3(1.0); if (uRa <= 1.0) return vec3(0.0);
  vec3 o = -uCentro; vec2 q = esfera(o, d, uRa); float a = max(q.x, 0.0), b = min(q.y, tm);
  if (b <= a) return vec3(0.0);
  float tc = clamp(-dot(o, d), a, b), ant = a; vec3 s = vec3(0.0), sm = vec3(0.0); float oR = 0.0, oM = 0.0;
  for (int i = 1; i <= PASSOS; i++) {
    float f = float(i) / float(PASSOS) * 2.0 - 1.0; float t = tc + (f < 0.0 ? -f * f * (tc - a) : f * f * (b - tc));
    float dt = t - ant, m = (t + ant) * 0.5; ant = t; if (dt <= 0.0) continue;
    vec3 p = o + d * m; float h = max(length(p) - 1.0, 0.0), dR = exp(-h / uHR) * dt, dM = exp(-h / uHM) * dt;
    oR += dR * 0.5; oM += dM * 0.5; vec3 T = exp(-(uBR * oR + uBE * oM)) * luzNoPonto(p); oR += dR * 0.5; oM += dM * 0.5;
    s += T * dR; sm += T * dM;
  }
  tr = exp(-(uBR * oR + uBE * oM));
  float c = dot(d, uSol), g = uG, fR = 0.0596831 * (1.0 + c * c), fM = 0.0795775 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  // O segundo termo imita a luz que ricocheteia mais de uma vez.
  return uLuz * 3.3 * (s * uBR * fR + sm * uBM * fM + (s * uBR + sm * uBM) * 0.008);
}`;
export const RUIDO = /* glsl */`
float hs(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float rd(vec3 p, float per) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  #define HH(o) hs(mod(i + o, per))
  return mix(mix(mix(HH(vec3(0,0,0)), HH(vec3(1,0,0)), f.x), mix(HH(vec3(0,1,0)), HH(vec3(1,1,0)), f.x), f.y), mix(mix(HH(vec3(0,0,1)), HH(vec3(1,0,1)), f.x), mix(HH(vec3(0,1,1)), HH(vec3(1,1,1)), f.x), f.y), f.z); }`;
// Ruído com gradiente junto (x: valor, yzw: derivada), para o relevo fino do chão.
export const RUIDO_D = /* glsl */`
vec4 rdd(vec3 p, float per) { vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = HH(vec3(0,0,0)), b = HH(vec3(1,0,0)), c = HH(vec3(0,1,0)), d = HH(vec3(1,1,0)), e = HH(vec3(0,0,1)), g = HH(vec3(1,0,1)), h = HH(vec3(0,1,1)), k = HH(vec3(1,1,1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + k;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z, du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }`;
export const VERT_LOG = '#include <logdepthbuf_pars_vertex>\nbool isPerspectiveMatrix(mat4 m) { return m[2][3] == -1.0; }\n';
