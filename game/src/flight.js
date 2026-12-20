// flight.js — the aeroplane as a small honest model: throttle feeds
// thrust, bank makes the turn, pitch trades speed for height, fuel
// burns with throttle squared, and arrivals are judged, not forgiven.
// Damage is per part; a bent part changes how the plane behaves.

import { PARTS, clamp } from "./data.js";
import { groundHeight } from "./world.js";

export function newFlight(plane, upgrades) {
  const has = (i) => upgrades.includes(i);
  return {
    x: 0, z: -260, y: 4, heading: 0, bank: 0, pitch: 0,
    speed: 0, throttle: 0, vy: 0, airborne: false, landed: false, crashed: "",
    fuel: 100 * plane.tank * (has(1) || has(2) ? 1.35 : 1),
    fuelMax: 100 * plane.tank * (has(1) || has(2) ? 1.35 : 1),
    parts: Object.fromEntries(PARTS.map((p) => [p, 100])),
    crate: null, crates: 2, wind: 0, gust: 0, gLoad: 1, stall: false,
    plane, upgrades: [...upgrades],
  };
}

export const hullOf = (f) =>
  PARTS.reduce((sum, p) => sum + f.parts[p], 0) / PARTS.length;

function hurt(f, part, amount, scale) {
  f.parts[part] = clamp(f.parts[part] - amount * scale, 0, 100);
}

// input: {throttle:-1..1, bank:-1..1, pitch:-1..1}; env: {wind, damageScale}
export function stepFlight(f, input, dt, env) {
  const p = f.plane;
  const engineHealth = 0.45 + 0.55 * (f.parts.engine / 100);
  const wingHealth = 0.7 + 0.3 * ((f.parts["left wing"] + f.parts["right wing"]) / 200);

  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);
  if (f.fuel <= 0) f.throttle = Math.max(0, f.throttle - dt * 0.4);
  // Full throttle empties a standard tank in ~2.5 min; a 0.7 cruise
  // stretches past 4 min, so the lever stays a real decision.
  f.fuel = Math.max(0, f.fuel - dt * (0.05 + 0.58 * f.throttle * f.throttle) / p.tank);

  const authority = clamp(f.speed / 26, 0, 1) * wingHealth;
  const targetBank = input.bank * 0.85 * authority;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 3.2);
  f.pitch += (input.pitch * 0.42 * authority - f.pitch) * Math.min(1, dt * 2.6);

  const thrust = f.throttle * 15.5 * p.speed * engineHealth;
  const drag = 0.011 * f.speed * f.speed + Math.abs(f.bank) * 2.2;
  const gravityTrade = -Math.sin(f.pitch) * 9.2;
  f.speed = clamp(f.speed + (thrust - drag + gravityTrade) * dt, 0, 68 * p.speed);

  const stallSpeed = (f.upgrades.includes(2) && p.id === "sparrow" ? 15 : 19);
  f.stall = f.airborne && f.speed < stallSpeed;
  if (f.stall) f.pitch -= dt * 0.7; // nose drops on its own

  if (f.airborne) {
    const turn = Math.tan(f.bank) * 9.81 / Math.max(14, f.speed);
    f.heading += turn * dt;
    f.gLoad = 1 / Math.max(0.45, Math.cos(f.bank));
    if (f.gLoad > 2.1) hurt(f, "left wing", dt * 2.4, env.damageScale);
    if (f.speed > 60 * p.speed) hurt(f, "propeller", dt * 1.6, env.damageScale);
  }

  f.gust = Math.sin(performance.now() / 1400 + f.z * 0.002) * env.wind * 0.45;
  const drift = (env.wind + f.gust) * (f.airborne ? 1 : 0.15);
  f.x += (Math.sin(f.heading) * f.speed + drift) * dt;
  f.z += Math.cos(f.heading) * f.speed * dt;

  const ground = groundHeight(f.x, f.z) + 3;
  if (!f.airborne) {
    f.y = ground;
    f.vy = 0;
    if (f.speed > 24 && f.pitch > 0.08) { f.airborne = true; f.vy = 2.2; }
  } else {
    const lift = clamp((f.speed - stallSpeed) / 16, -0.6, 1.25);
    f.vy = Math.sin(f.pitch) * f.speed * 0.62 * p.climb * lift
         + (lift > 0 ? 1.1 : -6.5 * (1 - lift));
    f.y += f.vy * dt;
    if (f.y <= ground) touchDown(f, ground, env);
  }

  if (f.crate && !f.crate.done) {
    const c = f.crate;
    c.vy = Math.max(c.vy - dt * 7, -6.5); // parachute terminal sink
    c.x += (c.vx + drift * 0.7) * dt;
    c.z += c.vz * dt;
    c.y += c.vy * dt;
    if (c.y <= groundHeight(c.x, c.z) + 1) { c.done = true; c.y = groundHeight(c.x, c.z) + 1; }
  }
  return f;
}

function touchDown(f, ground, env) {
  const sink = -f.vy;
  const sideways = Math.abs(Math.sin(f.heading));
  const onStrip = Math.abs(f.x) < 46 && (Math.abs(f.z) < 460 || Math.abs(f.z - 5800) < 460);
  f.y = ground;
  if (sink > 7.5 || (sideways > 0.55 && f.speed > 26)) {
    f.crashed = sink > 7.5 ? "Arrived like a dropped piano — sink rate too high."
                           : "Ground-looped: touched down sideways at speed.";
    hurt(f, "gear", 70, env.damageScale); hurt(f, "propeller", 55, env.damageScale);
    hurt(f, "engine", 40, env.damageScale);
  } else {
    if (sink > 3.2) { hurt(f, "gear", (sink - 3.2) * 9, env.damageScale); }
    if (!onStrip) { hurt(f, "gear", 14, env.damageScale); hurt(f, "tail", 6, env.damageScale); }
    if (Math.abs(f.bank) > 0.35) hurt(f, f.bank > 0 ? "right wing" : "left wing", 16, env.damageScale);
    f.landed = true;
    f.touchQuality = sink < 1.4 && onStrip ? "greased" : sink < 3.2 ? "firm" : "heavy";
    f.onStrip = onStrip;
  }
  f.airborne = false;
  f.vy = 0;
}

export function dropCrate(f) {
  if (!f.airborne || f.crates <= 0 || (f.crate && !f.crate.done)) return false;
  f.crates--;
  f.crate = { x: f.x, z: f.z, y: f.y - 2, vx: Math.sin(f.heading) * f.speed * 0.55,
              vz: Math.cos(f.heading) * f.speed * 0.55, vy: -1, done: false };
  return true;
}

export function repairCost(f) {
  return Math.round(PARTS.reduce((s, p) => s + (100 - f.parts[p]), 0) * 2.4);
}
export function repairAll(f) { for (const p of PARTS) f.parts[p] = 100; }
