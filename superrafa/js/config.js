(function (SR) {
  'use strict';

  // Unità: 1 = un blocco. Tempi in secondi.
  SR.config = {
    step: 1 / 120,
    lives: 3,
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

    wolf: { width: 1.1, height: 0.8, speed: 2.2, activationRange: 16 },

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
