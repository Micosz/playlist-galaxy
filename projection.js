// All distances are in fractions of the shorter side of the map. The camera
// projects art, orbit guides and background particles through the same lens.
const distance = 2.8;
const tilt = -.23;
const cs = Math.cos(tilt), sn = Math.sin(tilt);
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const perspective = (z) => distance / Math.max(.24, distance - z);
export const homePose = () => ({ yaw: 0, pitch: 0, x: 0, y: 0, zoom: 0 });

export function lens(pose, width, height) {
  const unit = Math.min(width, height), cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw);
  const cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch), zoom = Math.exp(pose.zoom);
  return (point) => {
    const right = cy * point.x + sy * point.z;
    const depth = cy * point.z - sy * point.x;
    const down = cp * point.y - sp * depth, z = sp * point.y + cp * depth;
    const scale = zoom * perspective(z);
    return { x: width / 2 + (right + pose.x) * scale * unit,
      y: height / 2 + (down + pose.y) * scale * unit, scale, z, visible: z < distance - .24 };
  };
}

// Intersect the screen ray with the tilted orbital plane when the pointer
// lands between planets. Edge-on or out-of-scene intersections use the focus plane.
export function orbitDepth(pose, screen, flat) {
  if (!flat) return 0;
  const rise = Math.sqrt(1 - flat * flat);
  const nx = sn * rise, ny = -cs * rise;
  const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw);
  const cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  const right = cy * nx + sy * flat, depth = cy * flat - sy * nx;
  const down = cp * ny - sp * depth, forward = sp * ny + cp * depth;
  const ray = (right * screen.x + down * screen.y) / Math.exp(pose.zoom);
  const divisor = forward - ray / distance;
  if (Math.abs(divisor) < .04) return 0;
  const z = (right * pose.x + down * pose.y - ray) / divisor;
  return z > -2 * distance && z < distance - .24 ? z : 0;
}

// Inverse projection puts the neutral view exactly at the art-directed slots.
// Orbiting bodies share one inclined plane through the star.
export function scenePoint(x, y, flat, depth) {
  if (flat) {
    const slope = Math.sqrt(1 - flat * flat) / flat;
    const plane = (y * cs - x * sn) * slope;
    depth = plane / (1 + plane / distance);
  }
  const ratio = 1 - depth / distance;
  return { x: x * ratio, y: y * ratio, z: depth };
}

export function orbitPath(point, flat) {
  const major = point.x * cs + point.y * sn;
  const minor = (point.y * cs - point.x * sn) / flat;
  const radius = Math.hypot(major, minor), rise = Math.sqrt(1 - flat * flat);
  return Array.from({length: 97}, (_, i) => {
    const angle = i / 96 * 2 * Math.PI, a = radius * Math.cos(angle), b = radius * Math.sin(angle);
    return {x: a * cs - b * flat * sn, y: a * sn + b * flat * cs, z: b * rise};
  });
}

// Unnamed background associations form a volume around the listener's selectable galaxies.
function clusterField(rnd) {
  const strands = [
    [[-1.9,.67,-.8],[-.95,.38,-.25],[.15,-.78,-1.7],[1.9,-.24,-.42]],
    [[-1.45,-1.1,-1.1],[-.62,-.35,-.95],[.26,.2,-.45],[1.63,.67,-1.3]],
    [[-.96,.38,-.4],[-.55,.06,-1.55],[.42,.74,-1.05],[.36,1.45,-.92]],
    [[.14,-.53,-1.5],[.74,-.81,-.22],[.9,-1.12,-.4],[.83,-1.7,-1.2]],
  ];
  const points = [];
  for (let i=0; i<2350; i++) {
    const path = strands[i % strands.length], t = rnd(), u = 1-t;
    // Concentrations along a strand have denser centres and diffuse outer haloes.
    const width = .038 + .12 * Math.sin(t * Math.PI * 3) ** 2;
    const axis = k => u*u*u*path[0][k] + 3*u*u*t*path[1][k] + 3*u*t*t*path[2][k] +
      t*t*t*path[3][k] + width*(rnd()+rnd()+rnd()-1.5);
    const x = axis(0), y = axis(1), z = axis(2);
    const light = rnd(), extended = i % 17 === 0;
    points.push({ x,y,z, size:.37+light**3*1.28, alpha:.25+.67*light,
      color:i%5===0 ? "#e8c8ac" : "#bbd5eb", extent:extended ? 5+15*light**2 : 0, sprite:i%3 });
  }
  return points;
}

// These unnamed points are scenery. Playlist IDs and the catalog alone supply
// selectable bodies. Seed each location so a return flight finds the same sky.
export function starField(id, kind) {
  let seed = 137;
  for (const ch of id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  if (kind === "universe") return clusterField(rnd);
  const count = kind === "galaxy" ? 1050 : 380;
  const points = [];
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rnd(), .73) * 1.9, noise = rnd() + rnd() - 1;
    const angle = kind === "galaxy" ? 2.7 * Math.log(1 + 4 * r) + (i % 3) * 2.095 + noise * (.45 + .5 * r) : rnd() * 2 * Math.PI;
    let x = r * Math.cos(angle), y = r * Math.sin(angle) * .36, z = -.8 + r * Math.sin(angle) * .88;
    if (kind !== "galaxy") {
      x *= 1.9; y = (rnd() - .5) * 2.25; z = -2.9 + rnd() * 2;
    } else {
      y += .19 * x + noise * (.03 + .07 * r);
    }
    const light = rnd();
    points.push({ x, y, z, size: .34 + light * light * 1.05,
      alpha: .18 + light * .61, color: i % 8 === 0 ? "#ecc59e" : i % 5 === 0 ? "#b9a7db" : "#b7d0ec" });
  }
  return points;
}
