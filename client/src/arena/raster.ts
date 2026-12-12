// A small orthographic z-buffer. Each part is a lathe mesh between two joints.
// The pitch, turntable and replay use the same model, even without WebGL.
export type V = [number, number, number];
type Vertex = [number, number, number, number, number];
type Ring = [number, number, number, number]; // axial position, radius, normal along/across the axis

const round: Ring[] = Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI * (i / 9 - .5);
  return [(Math.sin(a) + 1) / 2, Math.cos(a), Math.sin(a), Math.cos(a)];
});
const cap: Ring[] = [[0,0,-1,0],[0,.86,-1,0],[.1,1,-.4,.9],[.9,1,.4,.9],[1,.86,1,0],[1,0,1,0]];
const spike: Ring[] = [[0,0,-1,0],[0,1,0,1],[.5,.64,.22,.98],[1,.01,.28,.96]];
const circles = [10, 18, 28].map(count => Array.from({ length: count }, (_, i) =>
  [Math.cos(i * 2 * Math.PI / count), Math.sin(i * 2 * Math.PI / count)]));

export function raster(size: number, yaw: number, elevation: number, fall: number) {
  const rgba = new Uint8ClampedArray(size * size * 4);
  const depth = new Float32Array(size * size).fill(-Infinity);
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  const ce = Math.cos(elevation), se = Math.sin(elevation);
  const cf = Math.cos(fall * 1.48), sf = Math.sin(fall * 1.48);
  const scale = size * .344;
  const circle = circles[size <= 128 ? 0 : size < 300 ? 1 : 2];
  function project(x: number, y: number, z: number): V {
    const xx = x * ca + z * sa;
    const zz = z * ca - x * sa;
    return [xx, y * ce - zz * se, y * se + zz * ce];
  }

  // Two channels of Gouraud lighting. A cool key from the stands and a warm
  // rim on the opposite side make a silhouette readable at board scale.
  function triangle(a: Vertex, b: Vertex, c: Vertex, colour: number) {
    const bx = b[0]-a[0], by = b[1]-a[1], cx = c[0]-a[0], cy = c[1]-a[1];
    const area = bx*cy - cx*by;
    if (Math.abs(area) < .0001) return;
    const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
    const right = Math.min(size-1, Math.floor(Math.max(a[0], b[0], c[0])));
    const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
    const bottom = Math.min(size-1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const u = ((x-a[0])*cy - (y-a[1])*cx) / area;
        const v = ((y-a[1])*bx - (x-a[0])*by) / area;
        const w = 1-u-v;
        if (u < -.00001 || v < -.00001 || w < -.00001) continue;
        const i = y*size+x;
        const z = a[2]*w + b[2]*u + c[2]*v;
        if (z <= depth[i]) continue;
        depth[i] = z;
        const light = a[3]*w + b[3]*u + c[3]*v;
        const shine = a[4]*w + b[4]*u + c[4]*v;
        rgba[i*4] = (colour>>16)*light + shine*1.08;
        rgba[i*4+1] = ((colour>>8)&255)*light + shine;
        rgba[i*4+2] = (colour&255)*light + shine*.88 + 5;
        rgba[i*4+3] = 255;
      }
    }
  }

  function mesh(p: V, q: V, radius: number, colour: number, shape: 'round'|'cap'|'spike' = 'round',
    thickness = radius, gloss = .45, fixed = false) {
    const dx = q[0]-p[0], dy = q[1]-p[1], dz = q[2]-p[2];
    const length = Math.hypot(dx,dy,dz);
    if (length < .0001) return;
    const h = Math.hypot(dx,dy);
    const ux = h ? dy/h : 1, uy = h ? -dx/h : 0;
    const ax = dx/length, ay = dy/length, az = dz/length;
    const vx = uy*az, vy = -ux*az, vz = ux*ay-uy*ax;
    function transform(x: number, y: number, z: number) {
      return fixed ? project(x,y,z) : project(x*cf+y*sf, y*cf-x*sf, z);
    }
    const axis = transform(ax,ay,az), u = transform(ux,uy,0), v = transform(vx,vy,vz);
    const origin = fixed ? project(...p) : project(p[0]*cf+(p[1]-.98)*sf,
      (p[1]-.98)*cf-p[0]*sf+.98-.46*fall,p[2]);
    const profile = shape === 'round' ? round : shape === 'cap' ? cap : spike;
    let prev: Vertex[] = [];
    for (const [t,r,ny,nr] of profile) {
      const ring: Vertex[] = [];
      for (const [cos,sin] of circle) {
        const l = t*length, i = r*radius*cos, j = r*thickness*sin;
        const x = origin[0]+axis[0]*l+u[0]*i+v[0]*j;
        const y = origin[1]+axis[1]*l+u[1]*i+v[1]*j;
        const z = origin[2]+axis[2]*l+u[2]*i+v[2]*j;
        const m = shape === 'round' ? ny*2*radius/length : ny;
        const a = nr*cos, b = nr*sin*radius/thickness;
        const inv = 1 / Math.sqrt(m*m+a*a+b*b);
        const nx = (axis[0]*m+u[0]*a+v[0]*b)*inv;
        const up = (axis[1]*m+u[1]*a+v[1]*b)*inv;
        const nz = (axis[2]*m+u[2]*a+v[2]*b)*inv;
        const key = Math.max(0, -.55*nx+.69*up+.47*nz);
        const rim = Math.max(0, .84*nx+.51*up-.18*nz);
        const spec = Math.max(0, -.33*nx+.4*up+.85*nz);
        ring.push([size*.5+scale*x, size*.792-scale*y, z, .32+.91*key+.36*rim,
          202*gloss*spec**23 + 92*rim**5]);
      }
      if (prev.length) {
        for (let i=0; i<circle.length; i++) {
          const j = (i+1)%circle.length;
          triangle(prev[i],prev[j],ring[j],colour);
          triangle(prev[i],ring[j],ring[i],colour);
        }
      }
      prev = ring;
    }
  }

  function oval(x: number, y: number, z: number, w: number, h: number, d: number, colour: number, gloss = .5) {
    mesh([x,y-h,z], [x,y+h,z], w, colour, 'round', d, gloss);
  }
  return { mesh, oval, rgba };
}
