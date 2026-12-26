(function (SR) {
  'use strict';

  const EPS = 1e-4;
  const SOLID = new Set(['#', 'B', '?', 'U', 'i', 'm', 'C']);

  function tileAt(world, tx, ty) {
    if (ty < 0 || ty >= world.height) return '.';
    // I bordi laterali del livello sono muri
    if (tx < 0 || tx >= world.width) return '#';
    return world.tiles[ty][tx];
  }

  function isSolid(world, tx, ty) {
    return SOLID.has(tileAt(world, tx, ty));
  }

  function isSupport(world, tx, ty) {
    return isSolid(world, tx, ty) || tileAt(world, tx, ty) === '-';
  }

  function isHazard(world, tx, ty) {
    return tileAt(world, tx, ty) === 'X';
  }

  // I corpi hanno x al centro e y alla base
  function overlaps(a, b) {
    return (
      Math.abs(a.x - b.x) * 2 < a.w + b.w &&
      a.y < b.y + b.h &&
      b.y < a.y + a.h
    );
  }

  function moveX(world, body, dx) {
    if (!dx) return false;
    body.x += dx;
    const dir = Math.sign(dx);
    const edge = body.x + (dir * body.w) / 2;
    const tx = Math.floor(edge - dir * EPS);
    const y0 = Math.floor(body.y + EPS);
    const y1 = Math.floor(body.y + body.h - EPS);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolid(world, tx, ty)) {
        body.x = dir > 0 ? tx - body.w / 2 : tx + 1 + body.w / 2;
        return true;
      }
    }
    return false;
  }

  // Restituisce { floor, ceil }: ceil è la cella urtata con la testa
  function moveY(world, body, dy) {
    const result = { floor: false, ceil: null };
    if (!dy) return result;
    const prevBottom = body.y;
    body.y += dy;
    const x0 = Math.floor(body.x - body.w / 2 + EPS);
    const x1 = Math.floor(body.x + body.w / 2 - EPS);

    if (dy < 0) {
      const ty = Math.floor(body.y);
      for (let tx = x0; tx <= x1; tx++) {
        const oneWay = tileAt(world, tx, ty) === '-' && prevBottom >= ty + 1 - EPS;
        if (isSolid(world, tx, ty) || oneWay) {
          body.y = ty + 1;
          result.floor = true;
          break;
        }
      }
    } else {
      const ty = Math.floor(body.y + body.h - EPS);
      let best = null;
      for (let tx = x0; tx <= x1; tx++) {
        if (isSolid(world, tx, ty) && (!best || Math.abs(tx + 0.5 - body.x) < Math.abs(best.x + 0.5 - body.x))) {
          best = { x: tx, y: ty };
        }
      }
      if (best) {
        body.y = ty - body.h;
        result.ceil = best;
      }
    }
    return result;
  }

  SR.physics = { tileAt, isSolid, isSupport, isHazard, overlaps, moveX, moveY };
})(globalThis.SR);
