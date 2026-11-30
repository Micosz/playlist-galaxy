export const surfaces = {
  ring: { label: "ดาววงแหวน", tone: "#e0bc89", base: [192, 147, 104] },
  moon: { label: "ดวงจันทร์", tone: "#c9c8d4", base: [165, 164, 178] },
  ocean: { label: "ดาวสีน้ำเงิน", tone: "#83bae1", base: [81, 134, 195] },
  jade: { label: "ดาวสีเขียว", tone: "#86c2ac", base: [91, 159, 144] },
  terrestrial: { label: "ดาวมหาสมุทรและแผ่นดิน", tone: "#669caa", base: [49, 116, 175] },
  cloud: { label: "ดาวเมฆสีทอง", tone: "#ecc998", base: [218, 179, 130] },
  giant: { label: "ดาวลายแถบเมฆ", tone: "#d7ab8d", base: [208, 171, 147] },
  ember: { label: "ดาวสีอำพัน", tone: "#e89073", base: [199, 115, 86] },
};

function random(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
const rng = random(92017);
const noise = Float32Array.from({ length: 65536 }, rng);
function field(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let fx = x - ix,
    fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const at = (a, b) => noise[((b & 255) << 8) + (a & 255)];
  return (
    (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) +
    (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy
  );
}
function terrain(x, y) {
  return (
    0.53 * field(x, y) +
    0.27 * field(x * 2.07, y * 2.07) +
    0.14 * field(x * 4.2, y * 4.2) +
    0.06 * field(x * 9, y * 9)
  );
}

const artCache = new Map();
function makePlanet(type, variation, scale) {
  const size = 520,
    height = 340,
    canvas = document.createElement("canvas");
  canvas.width = size * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d"),
    cx = 260,
    cy = 169,
    r = type === "ring" ? 103 : 132;
  ctx.scale(scale, scale);
  const base = surfaces[type].base,
    seed = (variation % 4093) * 0.19;
  function rings(front) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.27);
    ctx.scale(1, 0.254);
    for (let radius = r * 1.24; radius < r * 2.36; radius += 0.74) {
      const f = radius / r;
      if ((f > 1.88 && f < 1.96) || (f > 2.26 && f < 2.29)) continue;
      const band = field(radius * 0.52, seed + 17) * 0.55 + terrain(radius * 0.1, seed + 4) * 0.45;
      const a = (f < 1.45 ? 0.24 : f > 2.23 ? 0.45 : 0.92) * (0.54 + band * 0.46);
      ctx.beginPath();
      ctx.arc(0, 0, radius, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI);
      ctx.strokeStyle =
        "rgba(" +
        [
          154 + Math.round(band * 91),
          126 + Math.round(band * 85),
          105 + Math.round(band * 77),
          a,
        ].join(",") +
        ")";
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }
    ctx.restore();
  }
  if (type === "ring") rings(false);
  const disc = document.createElement("canvas"),
    d = Math.round(2 * r * scale);
  disc.width = disc.height = d;
  const sc = disc.getContext("2d");
  const im = sc.createImageData(d, d);
  for (let iy = 0; iy < d; iy++)
    for (let ix = 0; ix < d; ix++) {
      const x = (ix + 0.5) * 2 / d - 1,
        y = (iy + 0.5) * 2 / d - 1,
        len = x * x + y * y;
      if (len >= 1) continue;
      const z = Math.sqrt(1 - len),
        lat = Math.asin(y * 0.96 + x * 0.24),
        lon = Math.atan2(x, z);
      const u = lon * 3 + seed,
        v = lat * 4 + seed * 0.17,
        drift = terrain(u * 2, v * 2);
      const clouds = terrain(u * 5 + drift * 3, v * 5),
        fine = field(ix / scale * 1.1 + seed, iy / scale * 1.3);
      let texture, pigment = base, cloudCover = 0, hue = 0;
      if (type === "moon" || type === "ember") {
        texture =
          0.56 + 0.8 * terrain(u * 2 + 8, v * 2) + 0.26 * (clouds - 0.5) + 0.07 * (fine - 0.5);
        const pits = field(u * 13, v * 13);
        texture -= Math.max(0, pits - 0.72) * 0.55;
      } else if (type === "terrestrial") {
        const land = terrain(lon * 2.2 + seed, lat * 2.7 + 14) + (clouds - 0.5) * 0.14;
        pigment = land > 0.48 ? [102, 146, 102] : base;
        texture = 0.82 + 0.31 * drift;
        cloudCover = Math.max(0, Math.min(0.94, (clouds + 0.13 * Math.sin(lon * 6 + lat * 13) - 0.39) * 3.6));
      } else if (type === "cloud") {
        texture = 0.86 + 0.30 * terrain(u + drift, lat * 10 + clouds * 3 + seed);
      } else {
        const band = field((lat + (drift - 0.5) * 0.07) * 20 + seed, 12);
        const thin = field((lat + (clouds - 0.5) * 0.016) * 112, seed + 31);
        texture = 0.7 + 0.45 * band + 0.17 * thin + 0.16 * (clouds - 0.5);
        hue = (band - 0.45) * (type === "ring" ? 34 : 19);
        if (type === "giant") {
          const belt = Math.sin(lat * 18 + 0.9 * drift);
          pigment = belt > 0 ? [229, 208, 180] : [190, 133, 100];
          const storm = Math.hypot((lon + 0.26) * 4.1, (lat - 0.25) * 12);
          if (storm < 1) pigment = storm < 0.76 ? [178, 98, 73] : [219, 183, 152];
        }
      }
      const light = Math.max(0, -0.57 * x - 0.47 * y + 0.48 * z);
      const shade = 0.115 + 0.95 * Math.pow(light, 0.78);
      const rim = Math.pow(1 - z, 4) * (0.22 + Math.max(0, -x * 0.63 - y * 0.4) * 0.58);
      const shadowRing =
        type === "ring" && y + x * 0.27 > 0.13 && y + x * 0.27 < 0.19 && x > 0.05 ? 0.83 : 1;
      const k = (iy * d + ix) * 4;
      for (let c = 0; c < 3; c++)
        im.data[k + c] =
          (pigment[c] * (1 - cloudCover) + 235 * cloudCover + hue * (c === 2 ? 0.08 : 1)) * texture * shade * shadowRing +
          rim * (c === 2 ? 112 : 83) +
          [8, 9, 18][c];
      im.data[k + 3] = Math.min(255, (1 - Math.sqrt(len)) * d * 180);
    }
  sc.putImageData(im, 0, 0);
  ctx.drawImage(disc, cx - r, cy - r, 2 * r, 2 * r);
  if (type === "ring") rings(true);
  return canvas;
}
export function paintPlanet(canvas, world, scale = 1) {
  const variation = [...world.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 13);
  const full = world.surface + "-" + variation;
  const key = scale === 1 || artCache.has(full) ? full : full + "/small";
  if (!artCache.has(key)) {
    if (artCache.size >= 24) artCache.delete(artCache.keys().next().value);
    artCache.set(key, makePlanet(world.surface, variation, scale));
  }
  canvas.width = 520 * scale;
  canvas.height = 340 * scale;
  canvas.getContext("2d").drawImage(artCache.get(key), 0, 0, canvas.width, canvas.height);
}

export function drawSky(canvas, showOrbits) {
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext("2d");
  c.scale(dpr, dpr);
  c.fillStyle = "#090c17";
  c.fillRect(0, 0, w, h);
  const cloud = document.createElement("canvas");
  cloud.width = 260;
  cloud.height = Math.max(120, Math.round((260 * h) / w));
  const g = cloud.getContext("2d"),
    dust = g.createImageData(cloud.width, cloud.height);
  for (let y = 0; y < cloud.height; y++)
    for (let x = 0; x < cloud.width; x++) {
      const u = x / cloud.width,
        v = y / cloud.height;
      const n = terrain(u * 5.3 + 11, v * 6.4 + 16),
        line = v - (0.84 - 0.63 * u + 0.13 * Math.sin(5 * u));
      const haze = Math.exp(-line * line * 15) * Math.pow(n, 2.4) * 1.9;
      const warm = Math.max(0, 1 - u * 1.7);
      const k = (y * cloud.width + x) * 4;
      dust.data[k] = 8 + (37 + 23 * warm) * haze;
      dust.data[k + 1] = 11 + (28 - 9 * warm) * haze;
      dust.data[k + 2] = 23 + (55 - 14 * warm) * haze;
      dust.data[k + 3] = 255;
    }
  g.putImageData(dust, 0, 0);
  c.drawImage(cloud, 0, 0, w, h);
  const star = random(34871);
  for (let i = 0; i < Math.min(1550, (w * h) / 960 + 130); i++) {
    const x = star() * w,
      y = star() * h,
      s = star(),
      a = 0.17 + star() * 0.64;
    c.fillStyle = "rgba(" + (i % 8 === 0 ? "246,208,175" : "209,216,243") + "," + a + ")";
    c.beginPath();
    c.arc(x, y, s > 0.988 ? 1.65 : s > 0.9 ? 1.05 : 0.35 + star() * 0.32, 0, Math.PI * 2);
    c.fill();
    if (s > 0.988) {
      c.globalAlpha = 0.34;
      c.fillRect(x - 0.45, y - 3.8, 0.9, 7.6);
      c.fillRect(x - 3.8, y - 0.45, 7.6, 0.9);
      c.globalAlpha = 1;
    }
  }
  if (showOrbits) {
    c.save();
    c.translate(w * 0.48, h * 0.47);
    c.rotate(-0.29);
    c.lineWidth = 0.8;
    for (const [i, r] of [0.18, 0.37, 0.58, 0.82].entries()) {
      c.strokeStyle = i === 1 ? "rgba(219,192,155,.20)" : "rgba(180,184,220,.15)";
      c.beginPath();
      c.ellipse(
        0,
        0,
        Math.max(w, h * 0.76) * r,
        Math.max(w * 0.31, h * 0.33) * r,
        0,
        0,
        2 * Math.PI,
      );
      c.stroke();
    }
    c.restore();
  }
}


function glow(ctx, x, y, r, stops) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// A face-on dust texture belongs to a world ID. Both map scales view that same
// surface in 3D; orbiting changes its inclination without generating new stars.
const galaxyModels = new Map();
const galaxyCanvases = new WeakMap();

function makeGalaxy(world) {
  const seed = [...world.id].reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0, 19);
  const rnd = random(seed);
  const cool = world.surface === "ocean" || world.surface === "jade";
  const phase0 = rnd() * Math.PI * 2, offset = rnd() * 32;
  const twist = cool ? 2.28 : 2.76;
  const dust = document.createElement("canvas");
  dust.width = dust.height = 600;
  const raster = dust.getContext("2d");
  const n = dust.width, pixels = raster.createImageData(n,n);
  for (let row = 0; row < n; row++) {
    const y = (row + .5) * 2 / n - 1;
    for (let col = 0; col < n; col++) {
      const x = (col + .5) * 2 / n - 1, r = Math.hypot(x, y);
      if (r >= 1) continue;
      const fog = terrain(6.8 * x + offset, 6.8 * y + 3);
      const knots = field(x * 45 + offset, y * 45 + fog * 3);
      const grain = field(x * 172 + 9, y * 172 + offset);
      const phase = 2 * (Math.atan2(y,x) - twist * Math.log1p(5.4 * r)) + phase0 + (fog - .48) * 2.2;
      const band = (.5 + .5 * Math.cos(phase)) ** 3.8;
      const branch = (.5 + .5 * Math.cos(2 * phase + 3 * fog - y)) ** 8;
      const lane = (.5 + .5 * Math.cos(phase + .73 + knots * .54)) ** 6;
      const falloff = Math.exp(-1.68 * r) * Math.min(1, (1 - r) * 5.5);
      const grainLight = .19 + .89 * fog + .7 * knots * knots + .28 * grain;
      const inner = Math.min(1, r * 4.3);
      const arm = falloff * (.18 + .82*inner) * (band * 1.25 + branch * .45) * grainLight;
      const disk = falloff * (.18 + .55 * fog);
      const transmission = 1 - Math.min(.89, lane * (.59 + .38 * knots) * Math.min(1, r * 10));
      const bulge = Math.exp(-7.5 * r) * (1 - .31 * lane * inner), nucleus = Math.exp(-25 * r);
      const red = transmission * (disk * 101 + arm * (cool ? 117 : 164)) + bulge * 350 + nucleus * 270;
      const green = transmission * (disk * 100 + arm * (cool ? 184 : 168)) + bulge * 239 + nucleus * 270;
      const blue = transmission * (disk * 139 + arm * 239) + bulge * 139 + nucleus * 254;
      const alpha = Math.min(1, Math.max(red,green,blue) / 218);
      const i = 4 * (row * n + col);
      if (alpha < .012) continue;
      pixels.data[i] = red / alpha; pixels.data[i+1] = green / alpha;
      pixels.data[i+2] = blue / alpha; pixels.data[i+3] = 255 * alpha;
    }
  }
  raster.putImageData(pixels,0,0);
  const texture = document.createElement("canvas");
  texture.width = texture.height = 960;
  const ctx = texture.getContext("2d"), size = texture.width;
  ctx.drawImage(dust,0,0,size,size);
  const colors = ["#cae5ff","#9ebfea","#f2d5b2","#f6d1d0"];
  const armPoint = (r, spread, arm) => {
    const a = twist * Math.log1p(5.4 * r) - phase0 / 2 + arm * Math.PI + (rnd() + rnd() - 1) * spread;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  // Slightly diffuse star-forming associations punctuate the same arms as the dust.
  for (let i = 0; i < 182; i++) {
    const r = .14 + .77 * rnd(), [x,y] = armPoint(r,.26 + .32 * r,i % 2);
    const tone = i % 5 === 0 ? "224,129,155" : "147,194,255";
    glow(ctx,(1+x)*size/2,(1+y)*size/2,2.5 + 7*rnd(),[[0,"rgba("+tone+",.43)"],[.32,"rgba("+tone+",.14)"],[1,"rgba("+tone+",0)"]]);
  }
  for (let i = 0; i < 24500; i++) {
    const r = .025 + .96 * rnd() ** .72, [x,y] = armPoint(r,.20 + 1.35*r,i % 2);
    ctx.fillStyle = colors[i%colors.length];
    ctx.globalAlpha = (.3 + .67*rnd()) * (1 - .78*r*r);
    const pointSize = .54 + 1.4 * rnd() ** 5;
    ctx.fillRect((1+x)*size/2,(1+y)*size/2,pointSize,pointSize);
  }
  ctx.globalAlpha = 1;
  const halo = Array.from({length:135}, (_,i) => {
    const r = .12 + .84*rnd(), [x,y] = armPoint(r,.55 + .7*r,i % 2);
    return {x,y,z:(rnd()+rnd()-1) * (.07 + .14*r), size:.48 + rnd() ** 5 * 1.3, tone:colors[i%colors.length]};
  });
  return {texture,halo,angle:cool ? .35 : -.32, flat:cool ? .46 : .56};
}

export function paintGalaxy(canvas, world, inside = false) {
  const key = world.id + "/" + world.surface;
  if (galaxyCanvases.get(canvas)?.key === key) return;
  if (!galaxyModels.has(key)) {
    if (galaxyModels.size >= 6) galaxyModels.delete(galaxyModels.keys().next().value);
    galaxyModels.set(key,makeGalaxy(world));
  }
  canvas.width = inside ? 1280 : 768; canvas.height = inside ? 760 : 456;
  galaxyCanvases.set(canvas, {key,model:galaxyModels.get(key)});
  orientGalaxy(canvas, 0, 0);
}

export function orientGalaxy(canvas, yaw, pitch) {
  const view = galaxyCanvases.get(canvas);
  if (!view || (view.yaw === yaw && view.pitch === pitch)) return;
  view.yaw = yaw; view.pitch = pitch;
  const {texture,halo,angle,flat} = view.model;
  const c = Math.cos(angle), s = Math.sin(angle), rise = Math.sqrt(1-flat*flat);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const rotate = (x,y,z) => [cy*x + sy*z, cp*y - sp*(cy*z - sy*x)];
  const [ux,uy] = rotate(c,s,0), [vx,vy] = rotate(-s*flat,c*flat,rise);
  const [nx,ny] = rotate(s*rise,-c*rise,flat);
  const w = canvas.width, h = canvas.height, ctx = canvas.getContext("2d");
  const radius = Math.min(w*.48, h*.485 / Math.max(.1,Math.hypot(uy,vy)));
  ctx.clearRect(0,0,w,h);
  // The central bulge retains thickness even when the thin disk is edge-on.
  ctx.save();
  ctx.translate(w/2,h/2); ctx.scale(1,.68);
  glow(ctx,0,0,radius*.34,[[0,"#fff1cd"],[.09,"#ffe6b2"],[.28,"rgba(234,163,95,.62)"],[.7,"rgba(194,127,100,.10)"],[1,"rgba(138,94,103,0)"]]);
  ctx.restore();
  ctx.save();
  ctx.setTransform(ux,uy,vx,vy,w/2,h/2);
  ctx.drawImage(texture,-radius,-radius,2*radius,2*radius);
  ctx.restore();
  ctx.globalAlpha = .74;
  for (const star of halo) {
    ctx.fillStyle = star.tone;
    ctx.fillRect(w/2 + radius*(ux*star.x+vx*star.y+nx*star.z),
      h/2 + radius*(uy*star.x+vy*star.y+ny*star.z), star.size,star.size);
  }
  ctx.globalAlpha = 1;
}

export function paintSun(ctx, x, y, radius, cool = false) {
  const c = cool ? "155,207,255" : "255,185,105";
  glow(ctx, x, y, radius * 4.7, [[0, "rgba(" + c + ",.9)"], [0.22, "rgba(" + c + ",.37)"], [0.45, "rgba(" + c + ",.10)"], [1, "rgba(" + c + ",0)"]]);
  glow(ctx, x, y, radius, [[0, "#fffdf2"], [0.65, cool ? "#e3f8ff" : "#ffe7ad"], [0.91, cool ? "#a9d5f9" : "#f4b870"], [1, "rgba(" + c + ",.05)"]]);
}

export function paintMapBody(canvas, world, compact = false) {
  if (world.kind === "galaxy") return paintGalaxy(canvas, world);
  if (world.kind !== "system" && world.kind !== "host") {
    paintPlanet(canvas, world, compact ? .5 : 1);
    return;
  }
  const key = [world.kind, world.id, world.surface].join("/");
  if (!artCache.has(key)) {
    const art = document.createElement("canvas");
    art.width = 640;
    art.height = 380;
    const c = art.getContext("2d"), x = art.width / 2, y = art.height / 2;
    const cool = world.surface === "ocean" || world.surface === "jade";
    c.save();
    c.translate(x,y); c.rotate(-.21);
    c.scale(1,.028);
    glow(c,0,0,173,[[0,"#fff1d1"],[.13,"rgba(255,211,167,.63)"],[1,"rgba(206,222,255,0)"]]);
    c.restore();
    paintSun(c,x,y,14,cool);
    if (artCache.size >= 24) artCache.delete(artCache.keys().next().value);
    artCache.set(key, art);
  }
  canvas.width = 640;
  canvas.height = 380;
  canvas.getContext("2d").drawImage(artCache.get(key), 0, 0);
}
