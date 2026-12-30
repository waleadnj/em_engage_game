/**
 * Paints a campus map from its measurements: node scripts/campus-maps/paint.mjs galloway
 * Writes public/maps/<name>.webp. Run it again after changing the measurements.
 */
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const name = process.argv[2] ?? "galloway";
const { size, water, streams, roads, paths, plazas, lots, stadium, fields, buildings } = await import(`./${name}.mjs`);
const SCALE = 1.6;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
const url = await page.evaluate(
  ({ map, SCALE }) => {
    const { size, water, streams, roads, paths, plazas, lots, stadium, fields, buildings } = map;
    const make = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size.width * SCALE;
      canvas.height = size.height * SCALE;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.scale(SCALE, SCALE);
      ctx.lineJoin = ctx.lineCap = "round";
      return [canvas, ctx];
    };
    const [canvas, ctx] = make();
    const [, mask] = make();
    const noise = (n) => {
      const x = Math.sin(n * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    const poly = (c, points) => {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    /** A smooth line or outline through the points. */
    const curve = (c, points, closed) => {
      const at = (i) => (closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))]);
      c.beginPath();
      c.moveTo(...points[0]);
      for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
        const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, ...d);
      }
      if (closed) c.closePath();
    };
    const stroke = (c, color, width) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    };
    const linear = (x0, y0, x1, y1, ...stops) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
      return g;
    };
    // The mask marks everywhere a tree must not grow.
    const keepClear = (draw, extra) => {
      mask.fillStyle = "#000";
      draw(mask);
      if (extra !== "stroke") mask.fill();
      stroke(mask, "#000", typeof extra === "number" ? extra : 12);
    };

    // Grass, mottled so it doesn't look flat
    ctx.fillStyle = linear(0, 0, size.width, size.height, "#5f9a4f", "#7fae52", "#6fa04b");
    ctx.fillRect(0, 0, size.width, size.height);
    for (let i = 0; i < 900; i++) {
      const [x, y, r] = [noise(i) * size.width, noise(i * 3) * size.height, 20 + noise(i * 5) * 70];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const color = i % 3 ? "177 187 30" : "0 60 50";
      g.addColorStop(0, `rgb(${color} / 0.09)`);
      g.addColorStop(1, `rgb(${color} / 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    for (const line of paths) {
      curve(ctx, line);
      stroke(ctx, "#b99c62", 8);
      stroke(ctx, "#ecdfa8", 5.5);
      curve(mask, line);
      stroke(mask, "#000", 18);
    }

    for (const line of streams) {
      curve(ctx, line);
      stroke(ctx, "#3f7d57", 10);
      stroke(ctx, "#79bde9", 6);
      curve(mask, line);
      stroke(mask, "#000", 16);
    }
    for (const shore of water) {
      curve(ctx, shore, true);
      stroke(ctx, "#d9c98a", 9);
      stroke(ctx, "#8fae5a", 4);
      const ys = shore.map(([, y]) => y);
      ctx.fillStyle = linear(0, Math.min(...ys), 0, Math.max(...ys), "#8ccbf0", "#2b8bc9", "#0069aa");
      ctx.fill();
      ctx.save();
      ctx.clip();
      stroke(ctx, "rgb(255 255 255 / 0.35)", 8);
      const xs = shore.map(([x]) => x);
      for (let i = 0; i < 260; i++) {
        const x = Math.min(...xs) + noise(i * 7) * (Math.max(...xs) - Math.min(...xs));
        const y = Math.min(...ys) + noise(i * 11) * (Math.max(...ys) - Math.min(...ys));
        ctx.fillStyle = `rgb(255 255 255 / ${0.1 + noise(i) * 0.25})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + noise(i * 13) * 12, 0.8, 0, 0, 7);
        ctx.fill();
      }
      ctx.restore();
      keepClear((c) => curve(c, shore, true), 20);
    }

    for (const { line, width } of roads) {
      curve(ctx, line);
      stroke(ctx, "#d8d2b4", width + 4);
      curve(mask, line);
      stroke(mask, "#000", width + 16);
    }
    for (const { line, width } of roads) {
      curve(ctx, line);
      stroke(ctx, "#565e68", width);
      ctx.setLineDash(width > 20 ? [12, 11] : [6, 9]);
      stroke(ctx, width > 20 ? "rgb(255 196 35 / 0.8)" : "rgb(255 255 255 / 0.4)", width > 20 ? 1.6 : 1);
      ctx.setLineDash([]);
    }

    for (const lot of lots) {
      poly(ctx, lot);
      stroke(ctx, "#d8d2b4", 4);
      ctx.fillStyle = "#6b737d";
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Rows of parked cars along the lot's first side
      const [a, b] = lot;
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.translate(...a);
      ctx.rotate(angle);
      for (let row = 0; row < 24; row++) {
        for (let col = -30; col < 60; col++) {
          const seed = row * 97 + col * 13 + a[0];
          const [x, y] = [col * 6.4, 6 + row * 17];
          ctx.fillStyle = "rgb(255 255 255 / 0.4)";
          ctx.fillRect(x, y, 0.7, 9);
          if (noise(seed) > 0.62) continue;
          ctx.fillStyle = "rgb(0 0 0 / 0.25)";
          ctx.fillRect(x + 0.6, y + 1.8, 4.4, 7.6);
          ctx.fillStyle = ["#f4f6f8", "#c3ccd4", "#33373c", "#0069aa", "#822433", "#a7a9ac"][Math.floor(noise(seed * 3) * 6)];
          ctx.beginPath();
          ctx.roundRect(x + 1.4, y + 1, 4, 7.4, 1.2);
          ctx.fill();
          ctx.fillStyle = "rgb(10 25 45 / 0.6)";
          ctx.fillRect(x + 1.9, y + 3, 3, 1.5);
        }
      }
      ctx.restore();
      keepClear((c) => poly(c, lot));
    }

    for (const plaza of plazas) {
      curve(ctx, plaza, true);
      ctx.fillStyle = "#e6d8ae";
      ctx.fill();
      stroke(ctx, "#c9b581", 1.5);
      keepClear((c) => curve(c, plaza, true), 4);
    }

    const turned = (x, y, tilt, draw) => {
      for (const c of [ctx, mask]) {
        c.save();
        c.translate(x, y);
        c.rotate(tilt);
        draw(c);
        c.restore();
      }
    };
    for (const field of fields) {
      turned(field.x, field.y, field.tilt ?? 0, (c) => {
        const [w, h] = [field.width ?? field.size * 2.2, field.height ?? field.size * 2];
        if (c === mask) return c.fillRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
        if (field.kind === "diamond") {
          c.fillStyle = "#4f9a45";
          c.beginPath();
          c.moveTo(0, field.size * 0.8);
          c.arc(0, field.size * 0.8, field.size * 1.6, -Math.PI * 0.77, -Math.PI * 0.23);
          c.fill();
          c.fillStyle = "#b9773f";
          c.beginPath();
          c.moveTo(0, field.size * 0.85);
          c.arc(0, field.size * 0.8, field.size * 0.8, -Math.PI * 0.77, -Math.PI * 0.23);
          c.fill();
          return;
        }
        c.fillStyle = field.kind === "pitch" ? "#3f9447" : "#2f7fb5";
        c.fillRect(-w / 2, -h / 2, w, h);
        if (field.kind === "pitch") {
          c.fillStyle = "rgb(255 255 255 / 0.09)";
          for (let i = 0; i < 6; i += 2) c.fillRect(-w / 2 + (w / 6) * i, -h / 2, w / 6, h);
        }
        c.strokeStyle = "#fff";
        c.lineWidth = 0.9;
        c.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
        c.beginPath();
        c.moveTo(0, -h / 2 + 3);
        c.lineTo(0, h / 2 - 3);
        c.stroke();
      });
    }
    turned(stadium.x, stadium.y, stadium.tilt, (c) => {
      const oval = (rx, ry) => {
        c.beginPath();
        c.roundRect(-rx, -ry, rx * 2, ry * 2, rx);
      };
      if (c === mask) {
        oval(82, 104);
        c.fill();
        return;
      }
      oval(74, 96);
      c.fillStyle = "#2f7fb5";
      c.fill();
      for (let lane = 1; lane < 5; lane++) {
        oval(74 - lane * 4, 96 - lane * 4);
        stroke(c, "rgb(255 255 255 / 0.55)", 0.7);
      }
      oval(54, 76);
      c.fillStyle = "#3f9447";
      c.fill();
      c.fillStyle = "rgb(255 255 255 / 0.09)";
      for (let i = 0; i < 8; i += 2) c.fillRect(-42, -62 + i * 15.5, 84, 15.5);
      c.strokeStyle = "#fff";
      c.lineWidth = 1.1;
      c.strokeRect(-40, -60, 80, 120);
      c.beginPath();
      c.moveTo(-40, 0);
      c.lineTo(40, 0);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, 13, 0, 7);
      c.stroke();
    });

    // ---------- Things that stand up, drawn from the back of the map to the front ----------
    const STYLES = {
      academic: { roof: ["#e9edf0", "#c3ccd4"], wall: "#d9d0b6", glass: "#4f9fcf" },
      landmark: { roof: ["#ffffff", "#d5dde4"], wall: "#efe6cc", glass: "#0069aa" },
      graves: { roof: ["#e8a27a", "#c46a45"], wall: "#f1cea4", glass: "#4f9fcf" },
      brick: { roof: ["#cfd5da", "#a7a9ac"], wall: "#a9583c", glass: "#79bde9" },
      sports: { roof: ["#cdd4da", "#9aa3ad"], wall: "#79bde9", glass: "#002a5c" },
      lodge: { roof: ["#8a5a35", "#5d3820"], wall: "#d6b98a", glass: "#ffc423" },
      science: { roof: ["#f4f7f9", "#cbd4dc"], wall: "#b9cedc", glass: "#0069aa" },
      housing: { roof: ["#b7bfc6", "#8f99a3"], wall: "#e3dcc6", glass: "#5b7f9a" },
      brown: { roof: ["#c39a63", "#94683a"], wall: "#b5654a", glass: "#f3e3b8" },
      plain: { roof: ["#cdd4da", "#a7b0b8"], wall: "#dcd6c4", glass: "#6b8aa0" },
    };
    const shade = (hex, amount) => {
      const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return `rgb(${n.map((v) => Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)).join(" ")})`;
    };
    function building({ base, tall, style }) {
      const { roof, wall, glass } = STYLES[style];
      const up = base.map(([x, y]) => [x, y - tall]);
      // Long evening shadow, away from the sun
      ctx.fillStyle = "rgb(0 25 50 / 0.3)";
      for (let s = 1; s <= 8; s++) {
        ctx.globalAlpha = 0.28;
        poly(ctx, base.map(([x, y]) => [x - (tall * 0.95 * s) / 8, y + (tall * 0.16 * s) / 8]));
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const middle = base.reduce((sum, [x]) => sum + x, 0) / base.length;
      // Clockwise outlines: walls facing the viewer run right to left.
      base
        .map((a, i) => ({ a, b: base[(i + 1) % base.length] }))
        .filter(({ a, b }) => a[0] > b[0] || (a[0] === b[0] && a[0] > middle))
        .concat(base.map((a, i) => ({ a, b: base[(i + 1) % base.length] })).filter(({ a, b }) => a[0] < b[0] && b[1] - a[1] > Math.abs(b[0] - a[0]) * 1.4))
        .sort((p, q) => p.a[1] + p.b[1] - q.a[1] - q.b[1])
        .forEach(({ a, b }) => {
          const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const light = (Math.min(a[0], b[0]) > middle - 4 ? 0.12 : -0.16);
          poly(ctx, [a, b, [b[0], b[1] - tall], [a[0], a[1] - tall]]);
          ctx.fillStyle = linear(0, Math.min(a[1], b[1]) - tall, 0, Math.max(a[1], b[1]), shade(wall, light + 0.08), shade(wall, light - 0.1));
          ctx.fill();
          const floors = Math.max(1, Math.round(tall / 11));
          const windows = Math.max(1, Math.floor(length / 7));
          for (let f = 0; f < floors; f++) {
            for (let w = 0; w < windows; w++) {
              const t0 = (w + 0.22) / windows;
              const t1 = (w + 0.78) / windows;
              const bottom = (f + 0.28) * (tall / floors);
              const top = (f + 0.78) * (tall / floors);
              const at = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - h];
              poly(ctx, [at(t0, bottom), at(t1, bottom), at(t1, top), at(t0, top)]);
              ctx.fillStyle = noise(w * 7 + f * 31 + a[0]) > 0.72 ? "#ffe08a" : shade(glass, light);
              ctx.fill();
            }
          }
        });
      const xs = up.map(([x]) => x);
      const ys = up.map(([, y]) => y);
      poly(ctx, up);
      ctx.fillStyle = linear(Math.min(...xs), 0, Math.max(...xs), 0, roof[1], roof[0]);
      ctx.fill();
      stroke(ctx, shade(roof[1], -0.22), 1.6);
      const center = [xs.reduce((s, x) => s + x, 0) / xs.length, ys.reduce((s, y) => s + y, 0) / ys.length];
      if (style === "lodge" || style === "brown" || style === "graves") {
        // Pitched roofs
        up.forEach((p, i) => {
          const q = up[(i + 1) % up.length];
          poly(ctx, [p, q, [center[0], center[1] - tall * 0.3]]);
          const right = (p[0] + q[0]) / 2 > center[0];
          ctx.fillStyle = shade(right ? roof[0] : roof[1], right ? 0.12 : -0.08);
          ctx.fill();
        });
      } else {
        poly(ctx, up.map(([x, y]) => [center[0] + (x - center[0]) * 0.86, center[1] + (y - center[1]) * 0.8]));
        stroke(ctx, "rgb(0 42 92 / 0.18)", 1);
        for (let i = 0; i < 3; i++) {
          const [x, y] = [center[0] + (noise(center[0] + i) - 0.5) * 24, center[1] + (noise(center[1] + i) - 0.5) * 10];
          ctx.fillStyle = "rgb(0 42 92 / 0.25)";
          ctx.fillRect(x - 3.4, y - 1, 6, 4);
          ctx.fillStyle = "#e9edf0";
          ctx.fillRect(x - 3, y - 2.6, 6, 3.6);
        }
      }
    }
    for (const b of buildings) keepClear((c) => poly(c, [...b.base, ...b.base.map(([x, y]) => [x, y - b.tall]).reverse()]), 18);

    function tree(x, y, r, pine, seed) {
      ctx.fillStyle = "rgb(0 25 50 / 0.26)";
      ctx.beginPath();
      ctx.ellipse(x - r * 0.9, y + r * 0.1, r * 1.3, r * 0.42, 0, 0, 7);
      ctx.fill();
      if (pine) {
        for (let i = 0; i < 4; i++) {
          const [top, half] = [y - r * (3 - i * 0.62), r * (0.42 + i * 0.2)];
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x + half, top + r * 1.05);
          ctx.quadraticCurveTo(x, top + r * 1.35, x - half, top + r * 1.05);
          ctx.fillStyle = linear(x - half, 0, x + half, 0, "#123f3a", "#2c6647", noise(seed) > 0.5 ? "#7d9a3a" : "#5f8a3f");
          ctx.fill();
        }
        return;
      }
      const g = ctx.createRadialGradient(x + r * 0.35, y - r * 1.2, r * 0.1, x, y - r * 0.8, r * 1.15);
      const [light, dark] = [["#c3cf4a", "#4c8a3f"], ["#a9c04a", "#3b7a42"], ["#d8b84a", "#7d8a35"]][Math.floor(noise(seed) * 2.25)];
      g.addColorStop(0, light);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + seed;
        ctx.moveTo(x, y - r * 0.8);
        ctx.arc(x + Math.cos(angle) * r * 0.42, y - r * 0.8 + Math.sin(angle) * r * 0.36, r * 0.62, 0, 7);
      }
      ctx.fill();
    }

    const standing = buildings.map((b) => ({ y: Math.max(...b.base.map(([, y]) => y)), draw: () => building(b) }));
    const pixels = mask.getImageData(0, 0, size.width * SCALE, size.height * SCALE);
    const blocked = (x, y) => pixels.data[(Math.floor(y * SCALE) * pixels.width + Math.floor(x * SCALE)) * 4 + 3] > 0;
    // Pinelands forest thickens toward the edges and wherever nothing is built.
    const openness = (x, y) => {
      const edge = Math.min(x, y, size.width - x, size.height - y);
      const northwest = 330 - (x * 0.42 + y);
      const west = x < 330 && y > 520 && y < 1040 ? 0.8 : 0;
      const middle = x > 430 && x < 620 && y > 520 && y < 740 ? 0.6 : 0;
      const south = y > 990 && x > 330 && x < 700 && y < 1060 ? 0.5 : 0;
      return Math.max(edge < 46 ? 0.95 : 0, northwest > 0 ? 1 : 0, west, middle, south, 0.13);
    };
    for (let i = 0; i < 15000; i++) {
      const [x, y] = [noise(i * 1.37 + 5) * size.width, noise(i * 2.11 + 9) * size.height];
      if (noise(i * 3.7) > openness(x, y) * 0.62 || blocked(x, y) || blocked(x, Math.max(0, y - 12))) continue;
      const dense = openness(x, y) > 0.4;
      standing.push({ y, draw: () => tree(x, y, 6 + noise(i * 7) * 4.5, noise(i * 9) < (dense ? 0.86 : 0.35), i) });
    }
    standing.sort((a, b) => a.y - b.y).forEach((thing) => thing.draw());

    // Warm light from the low sun
    ctx.globalCompositeOperation = "soft-light";
    const glow = ctx.createRadialGradient(size.width, size.height * 0.2, 100, size.width, size.height * 0.2, size.width);
    glow.addColorStop(0, "rgb(255 196 35 / 0.5)");
    glow.addColorStop(1, "rgb(0 42 92 / 0.35)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size.width, size.height);
    return canvas.toDataURL("image/webp", 0.82);
  },
  { map: { size, water, streams, roads, paths, plazas, lots, stadium, fields, buildings }, SCALE },
);
await browser.close();
const file = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
await writeFile(new URL(`../../public/maps/${name}.webp`, import.meta.url), file);
console.log(`public/maps/${name}.webp, ${Math.round(file.length / 1024)} KB`);
