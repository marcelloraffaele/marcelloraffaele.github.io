(function (SR) {
  'use strict';

  const SOLID = new Set(['#', 'B', '?']);
  const ENTITIES = new Set(['P', 'F', 'W', 'E', 'G', 'o']);
  const KNOWN = new Set([...SOLID, ...ENTITIES, '-', '.', ' ']);

  // Unisce i segmenti in orizzontale: ogni segmento è un elenco di righe (la prima è la più alta)
  function joinSegments(segments) {
    if (!segments || !segments.length) throw new Error('Livello senza segmenti');
    const height = segments[0].length;
    const rows = new Array(height).fill('');
    segments.forEach((segment, index) => {
      if (segment.length !== height) {
        throw new Error(`Segmento ${index}: attese ${height} righe, trovate ${segment.length}`);
      }
      const width = Math.max(...segment.map((r) => r.length));
      segment.forEach((row, i) => {
        rows[i] += row.padEnd(width, '.');
      });
    });
    return rows;
  }

  function parseLevel(def) {
    const rows = joinSegments(def.segments);
    const height = rows.length;
    const width = rows[0].length;
    const level = {
      width,
      height,
      tiles: [],
      start: null,
      flag: null,
      coins: [],
      wolves: [],
      eagles: [],
      guns: [],
    };

    for (let y = 0; y < height; y++) level.tiles.push(new Array(width).fill('.'));

    rows.forEach((row, rowIndex) => {
      const y = height - 1 - rowIndex;
      for (let x = 0; x < width; x++) {
        const c = row[x];
        if (!KNOWN.has(c)) throw new Error(`Carattere sconosciuto "${c}" in ${def.id} (${x},${rowIndex})`);
        if (SOLID.has(c) || c === '-') level.tiles[y][x] = c;
        else if (c === 'P') level.start = { x: x + 0.5, y };
        else if (c === 'F') level.flag = { x: x + 0.5, y };
        else if (c === 'o') level.coins.push({ x: x + 0.5, y: y + 0.5 });
        else if (c === 'W') level.wolves.push({ x: x + 0.5, y });
        else if (c === 'E') level.eagles.push({ x: x + 0.5, y });
        else if (c === 'G') level.guns.push({ x: x + 0.5, y });
      }
    });

    if (!level.start) throw new Error(`Manca la partenza "P" in ${def.id}`);
    if (!level.flag) throw new Error(`Manca il traguardo "F" in ${def.id}`);
    return level;
  }

  SR.parseLevel = parseLevel;
})(globalThis.SR);
