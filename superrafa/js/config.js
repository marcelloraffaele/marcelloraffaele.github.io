(function (SR) {
  'use strict';

  // Unità: 1 = un blocco. Tempi in secondi.
  SR.config = {
    step: 1 / 120,
    lives: 3,
    maxLives: 5,
    levelTime: 30,

    player: {
      width: 0.7,
      height: 1.3,
      walkSpeed: 5,
      runSpeed: 8.5,
      groundAccel: 50,
      airAccel: 35,
      friction: 45,
      jumpVelocity: 15.5,
      runJumpVelocity: 16.4,
      gravity: 38,
      shortJumpGravity: 2.2,
      maxFall: 18,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      stompBounce: 10,
      stompBounceHeld: 14,
    },

    ice: { accel: 12, friction: 4 },
    mud: { speed: 0.55, jump: 0.85 },
    crumbleDelay: 0.45,
    movingPlatform: { width: 2.4, period: 4.5, rangeX: 2.5, rangeY: 3 },

    // Gli animali a terra si muovono solo quando Rafa è abbastanza vicino
    activationRange: 16,
    wolf: { width: 1.1, height: 0.8, speed: 2.2 },
    cat: { width: 0.8, height: 0.65, sight: 4.5, warn: 0.35, pounceSpeed: 6.5, pounceJump: 11, cooldown: 1.3 },
    piglet: { width: 0.85, height: 0.6, speed: 2, range: 2.5, sight: 7, chargeSpeed: 6, chargeTime: 1.4, rest: 0.8 },
    sheep: {
      width: 1.2,
      height: 0.9,
      bounce: 19,
      bounceHeld: 22,
      fluffyBounce: 22,
      fluffyBounceHeld: 25,
      fluffyTime: 6,
      wetTime: 1.2,
    },
    cow: { width: 1.7, height: 1.1, speed: 0.8, range: 2, hurryTime: 1.2, hurryFactor: 4, hop: 9, hopEvery: 2.2 },
    eagle: {
      width: 1.1,
      height: 0.6,
      patrolRange: 2.5,
      sightRange: 5,
      warnTime: 0.4,
      diveSpeed: 8,
      returnSpeed: 4,
      cooldown: 1.6,
    },

    water: { ammo: 8, speed: 14, gravity: 5, cooldown: 0.25, life: 0.8, size: 0.3 },

    score: { coin: 100, stomp: 200, splashKill: 200, secondLeft: 50 },
  };
})(globalThis.SR);
