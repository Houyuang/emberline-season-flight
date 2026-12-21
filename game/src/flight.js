// Flight model: arcade energy, crosswind gusts, thermal lift, rival pace.
import { THERMALS, RIVAL } from "./missions.js";
import { groundHeight } from "./terrain.js";

export function newFlight(aircraft, difficulty) {
  return {
    x: 0, y: 320, z: 0, vx: 0, vy: 0, speed: 68 * aircraft.speed,
    throttle: 0.62, bank: 0, pitch: 0, fuel: 100 * aircraft.fuel,
    t: 0, rivalZ: -60, split: 0, thermal: null, gustPhase: Math.random() * 9,
    diff: difficulty, // {wind, pay, damage, name}
  };
}

export function thermalLift(f) {
  for (const th of THERMALS) {
    const dx = f.x - th.x, dz = (f.z % 8600) - th.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 260 * 260) {
      const core = 1 - Math.sqrt(d2) / 260;
      return { name: th.name, lift: 8 * core * core + 1.5 * core };
    }
  }
  return null;
}

export function stepFlight(f, input, sortie, aircraft, dt) {
  f.t += dt;
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0.15, 1);
  const targetSpeed = (38 + f.throttle * 78) * aircraft.speed;
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.8);
  f.bank += ((input.roll * 0.85) - f.bank) * Math.min(1, dt * 5);
  f.pitch += ((input.pitch * 0.6) - f.pitch) * Math.min(1, dt * 4);

  const gust = Math.sin(f.t * 0.9 + f.gustPhase) * sortie.gust * f.diff.wind
    + Math.sin(f.t * 2.7) * sortie.gust * 0.35 * f.diff.wind;
  const windPush = (sortie.wind * 1.6 + gust * 3.2) * f.diff.wind;

  f.vx = f.bank * f.speed * 0.55 + windPush;
  const lift = thermalLift(f);
  f.thermal = lift;
  f.vy = f.pitch * f.speed * 0.42 + (lift ? lift.lift : 0) - (f.speed < 46 ? 9 : 1.2);

  f.x = clamp(f.x + f.vx * dt, -1150, 1150);
  f.y = clamp(f.y + f.vy * dt, 24, 980);
  f.z += f.speed * dt;
  f.fuel = Math.max(0, f.fuel - dt * (0.55 + f.throttle * 0.9) / aircraft.fuel);

  // Live rival flies the same route at her own pace; split is seconds.
  f.rivalZ += f.speed * RIVAL.pace * (1 + Math.sin(f.t * 0.23) * 0.05) * dt;
  f.split = (f.z - f.rivalZ) / Math.max(30, f.speed);

  const ground = groundHeight(f.x, f.z % 8600) + 26;
  return { ground, crashed: f.y <= ground && f.vy < -14, landed: f.y <= ground + 4 };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
