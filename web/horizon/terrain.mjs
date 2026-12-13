// Public Mapzen Terrain Tiles in Terrarium format, only for custom points.
// https://github.com/tilezen/joerd/blob/master/docs/formats.md
const R = 6371008.8,
  D = Math.PI / 180;

export function gridFor(lat, lon, z) {
  const n = 2 ** z,
    scale = (R * 2 * Math.PI * Math.cos(lat * D)) / n;
  const x = ((lon + 180) * n) / 360,
    y = ((1 - Math.asinh(Math.tan(lat * D)) / Math.PI) * n) / 2;
  const col = Math.floor(x),
    row = Math.floor(y);
  const urls = Array.from({ length: 9 }, (_, i) => {
    const a = (col + (i % 3) - 1 + n) % n,
      b = row + Math.floor(i / 3) - 1;
    if (b < 0 || b >= n) throw Error("No polar tile available.");
    return (
      "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" +
      z +
      "/" +
      a +
      "/" +
      b +
      ".png"
    );
  });
  return {
    x: (x - col + 1) * 256 - 0.5,
    y: (y - row + 1) * 256 - 0.5,
    metres: scale / 256,
    urls,
  };
}

export function decode(r, g, b) {
  return r * 256 + g + b / 256 - 32768;
}
async function tile(url, signal) {
  const res = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!res.ok) throw Error("Terrain tile unavailable.");
  const img = await createImageBitmap(await res.blob(), {
    colorSpaceConversion: "none",
  });
  if (img.width !== 256 || img.height !== 256)
    throw Error("Unexpected tile size.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  img.close();
  const pixels = ctx.getImageData(0, 0, 256, 256).data;
  return Float32Array.from({ length: 65536 }, (_, i) =>
    decode(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]),
  );
}

export function surface(grid, tiles) {
  function cell(a, b) {
    return tiles[Math.floor(b / 256) * 3 + Math.floor(a / 256)][
      (b % 256) * 256 + (a % 256)
    ];
  }
  return (east, south) => {
    let x = grid.x + east / grid.metres,
      y = grid.y + south / grid.metres;
    const a = Math.floor(x),
      b = Math.floor(y);
    x -= a;
    y -= b;
    return (
      (1 - y) * ((1 - x) * cell(a, b) + x * cell(a + 1, b)) +
      y * ((1 - x) * cell(a, b + 1) + x * cell(a + 1, b + 1))
    );
  };
}

export function scan(near, far, step) {
  const elevation = near(0, 0),
    angles = [];
  for (let bearing = 0; bearing < 360; bearing++) {
    let high = 0;
    const dx = Math.sin(bearing * D),
      dy = -Math.cos(bearing * D);
    for (let i = 1; i <= 496; i++) {
      const d = i * step * 0.5;
      const height = near(dx * d, dy * d);
      high = Math.max(high, (height - elevation - 2 - (d * d) / (2 * R)) / d);
    }
    for (let i = 125; i <= 496; i++) {
      const d = i * step * 2;
      const height = far(dx * d, dy * d);
      high = Math.max(high, (height - elevation - 2 - (d * d) / (2 * R)) / d);
    }
    if (!Number.isFinite(high)) throw Error("Terrain samples incomplete.");
    angles.push(Math.atan(high) / D);
  }
  return {
    elevation: Math.round(elevation),
    angles,
    radius: Math.round((step * 992) / 1000),
  };
}

export async function custom(lat, lon, signal) {
  if (
    !Number.isFinite(lat) ||
    Math.abs(lat) > 80 ||
    !Number.isFinite(lon) ||
    Math.abs(lon) > 180
  )
    throw Error("Choose a longitude within ±180° and a latitude within ±80°.");
  const zoom = 10 + Math.floor(Math.log2(Math.cos(lat * D)) + 0.5);
  const fine = gridFor(lat, lon, zoom + 2),
    coarse = gridFor(lat, lon, zoom);
  const queue = [...fine.urls, ...coarse.urls],
    tiles = [];
  let next = 0;
  async function run() {
    while (next < queue.length) {
      const i = next++;
      tiles[i] = await tile(queue[i], signal);
    }
  }
  await Promise.all([run(), run(), run(), run()]);
  return {
    lat,
    lon,
    ...scan(
      surface(fine, tiles.slice(0, 9)),
      surface(coarse, tiles.slice(9)),
      fine.metres,
    ),
  };
}
