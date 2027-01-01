// Ruído e relevo miúdo calculados no ponto, para dar textura fina a qualquer material.
export const RUIDO3 = `
float hR(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float nR(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hR(i), hR(i + vec3(1, 0, 0)), f.x), mix(hR(i + vec3(0, 1, 0)), hR(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hR(i + vec3(0, 0, 1)), hR(i + vec3(1, 0, 1)), f.x), mix(hR(i + vec3(0, 1, 1)), hR(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 amassa(vec3 N, vec3 P, float h) { vec3 sx = dFdx(P), sy = dFdy(P), R1 = cross(sy, N), R2 = cross(N, sx); float d = dot(sx, R1); vec3 n = abs(d) * N - sign(d) * (dFdx(h) * R1 + dFdy(h) * R2); float l = length(n); return l > 1e-12 ? n / l : N; }`;
