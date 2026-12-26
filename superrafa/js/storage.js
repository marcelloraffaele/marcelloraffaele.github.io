(function (SR) {
  'use strict';

  const KEY = 'superrafa.v1';

  function emptyData() {
    return { unlocked: 1, records: {} };
  }

  function load() {
    try {
      const data = JSON.parse(globalThis.localStorage.getItem(KEY));
      if (data && data.records && data.unlocked >= 1) return data;
    } catch {
      // archivio non disponibile o corrotto: si riparte da zero
    }
    return emptyData();
  }

  function save(data) {
    try {
      globalThis.localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // senza archivio il gioco funziona comunque, solo senza record
    }
  }

  // Ogni primato (punti, tempo, monete, stelle) è tenuto separatamente
  function mergeResult(data, levelId, levelIndex, result) {
    const old = data.records[levelId];
    const record = old
      ? {
          score: Math.max(old.score, result.score),
          time: Math.min(old.time, result.time),
          coins: Math.max(old.coins, result.coins),
          stars: Math.max(old.stars, result.stars),
        }
      : { ...result };
    return {
      unlocked: Math.max(data.unlocked, levelIndex + 2),
      records: { ...data.records, [levelId]: record },
    };
  }

  SR.storage = { load, save, mergeResult };
})(globalThis.SR);
