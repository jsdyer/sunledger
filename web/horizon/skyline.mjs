// One site, one complete circle. The day and solar path never change the terrain.
export function skyline(place, retrieved) {
  return {
    format: "sunledger-skyline-v1",
    latitude: place.lat, longitude: place.lon, timeZone: place.zone,
    elevationM: place.elevation, name: place.name,
    model: place.id ? "PVGIS" : "Mapzen",
    retrieved,
    credit: place.id
      ? "Data and calculations based on PVGIS – © European Union, Joint Research Centre"
      : "Mapzen Terrain Tiles on AWS · https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
    ...(place.id ? { source: place.source } : { radiusKm: place.radius }),
    bearings: "degrees-clockwise-from-true-north",
    heights: "degrees-above-horizontal",
    samples: place.angles.map((height, i) => [360 * i / place.angles.length, height]),
  };
}

// Only public presets travel by URL. Local file transfer keeps custom sites private.
export function orionLink(place, retrieved, day) {
  if (!place.id) return "https://coolcode.ca/skygeometry/#terrain";
  // Use the same early-evening solar hour for each longitude, independent of DST.
  const evening = Date.parse(day + "T18:30:00Z") - Math.round(place.lon / 15) * 3600000;
  const params = new URLSearchParams({
    lat: place.lat, lon: place.lon, zone: place.zone,
    at: new Date(evening).toISOString(),
    ra: 5.588139, dec: -5.391111, name: "Orion Nebula",
    skyline: JSON.stringify(skyline(place, retrieved)),
  });
  return "https://coolcode.ca/skygeometry/#" + params;
}
