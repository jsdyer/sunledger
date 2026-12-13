import { timeAt } from "./model.mjs";

export function extent(result) {
  const { flat, samples } = result;
  return {
    from: Math.max(0, Math.floor(flat.first ?? 0) - 35),
    to: Math.min(
      samples.length - 1,
      Math.ceil(flat.last ?? samples.length - 1) + 35,
    ),
  };
}
const left = 35,
  right = 18;
export function pickMinute(canvas, x, result) {
  const { from, to } = extent(result);
  const box = canvas.getBoundingClientRect();
  return Math.round(
    from +
      (to - from) *
        Math.min(
          1,
          Math.max(0, (x - box.left - left) / (box.width - left - right)),
        ),
  );
}
export function plot(canvas, result, zone, minute) {
  const { samples, start } = result;
  const { from, to } = extent(result);
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ctx = canvas.getContext("2d"),
    dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);
  const bottom = h - 24,
    top = 12;
  const max = Math.max(
    5,
    ...samples.slice(from, to + 1).map((v) => Math.max(v.top, v.ridge)),
  );
  const tick = max < 14 ? 3 : max < 38 ? 10 : 20;
  const high = Math.ceil((max + 1) / tick) * tick;
  const x = (i) => left + ((w - left - right) * (i - from)) / (to - from);
  const y = (v) => bottom - ((v + high * 0.1) / (1.1 * high)) * (bottom - top);
  const stroke = (color, width = 1) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const line = (x1, y1, x2, y2, c) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    stroke(c);
  };
  const fill = ctx.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, "#deeae5");
  fill.addColorStop(1, "#fff0cb");
  ctx.fillStyle = fill;
  ctx.fillRect(left, top, w - left - right, bottom - top);
  ctx.font = "12px system-ui";
  ctx.textAlign = "right";
  for (let a = 0; a <= high; a += tick) {
    line(left, y(a), w - right, y(a), "#34483d24");
    ctx.fillStyle = "#43564b";
    ctx.fillText(a + "°", left - 5, y(a) + 4);
  }
  const step =
    Math.max(1, Math.ceil(((to - from) * 65) / (w - left - right) / 60)) * 60;
  ctx.textAlign = "center";
  for (let i = Math.ceil(from / step) * step; i <= to; i += step) {
    if (x(i) > w - 21) continue;
    line(x(i), top, x(i), bottom, "#34483d16");
    ctx.fillStyle = "#43564b";
    ctx.fillText(timeAt(start + i * 60000, zone), x(i), h - 6);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, w - right - left, bottom - top);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  for (let i = from; i <= to; i++) ctx.lineTo(x(i), y(samples[i].ridge));
  ctx.lineTo(w - right, bottom);
  ctx.closePath();
  ctx.fillStyle = "#246b65";
  ctx.fill();
  ctx.setLineDash([5, 4]);
  line(left, y(0), w - right, y(0), "#162a23");
  ctx.setLineDash([]);
  for (const clear of [false, true]) {
    ctx.beginPath();
    let prev = false;
    for (let i = from; i <= to; i++) {
      const v = samples[i],
        active = v.clear > 0 === clear;
      if (!active) {
        prev = false;
        continue;
      }
      if (prev) ctx.lineTo(x(i), y(v.top));
      else ctx.moveTo(x(i), y(v.top));
      prev = true;
    }
    if (!clear) ctx.setLineDash([5, 4]);
    stroke(clear ? "#a64820" : "#fae1ac", clear ? 2.6 : 2);
    ctx.setLineDash([]);
  }
  const sun = samples[minute],
    sx = x(minute),
    sy = y(sun.top);
  line(sx, top, sx, bottom, "#1b302acc");
  ctx.beginPath();
  ctx.arc(sx, Math.min(bottom, sy), 7, 0, Math.PI * 2);
  ctx.fillStyle = sun.clear > 0 ? "#ffb332" : "#fdf4d0";
  ctx.fill();
  stroke("#803616", 1.7);
  ctx.restore();
}
