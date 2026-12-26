(function (SR) {
  'use strict';

  // Caratteri che restano nella griglia; 'X' è un ostacolo che ferisce ma non blocca
  const TILES = new Set(['#', 'B', '?', '-', 'i', 'm', 'C', 'X']);
  const ANIMALS = { W: 'wolf', E: 'eagle', K: 'cat', O: 'piglet', S: 'sheep', V: 'cow' };
  const PLATFORMS = { '>': 'x', '^': 'y' };
  const ITEMS = new Set(['P', 'F', 'G', 'o', 'H', '.', ' ']);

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
      animals: [],
      platforms: [],
      guns: [],
      hearts: [],
    };

    for (let y = 0; y < height; y++) level.tiles.push(new Array(width).fill('.'));

    rows.forEach((row, rowIndex) => {
      const y = height - 1 - rowIndex;
      for (let x = 0; x < width; x++) {
        const c = row[x];
        const at = { x: x + 0.5, y };
        if (TILES.has(c)) level.tiles[y][x] = c;
        else if (ANIMALS[c]) level.animals.push({ type: ANIMALS[c], ...at });
        else if (PLATFORMS[c]) level.platforms.push({ axis: PLATFORMS[c], ...at });
        else if (!ITEMS.has(c)) throw new Error(`Carattere sconosciuto "${c}" in ${def.id} (${x},${rowIndex})`);
        else if (c === 'P') level.start = at;
        else if (c === 'F') level.flag = at;
        else if (c === 'o') level.coins.push({ x: x + 0.5, y: y + 0.5 });
        else if (c === 'G') level.guns.push(at);
        else if (c === 'H') level.hearts.push(at);
      }
    });

    if (!level.start) throw new Error(`Manca la partenza "P" in ${def.id}`);
    if (!level.flag) throw new Error(`Manca il traguardo "F" in ${def.id}`);
    return level;
  }

  SR.parseLevel = parseLevel;
})(globalThis.SR);
