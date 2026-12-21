// Extras layer: wingman radio, dynamic events, daily seed, replay card.
export function dailyEvents(date = new Date()) {
  const seed = date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const kinds = ["wildfire", "rescue call", "lost hiker"];
  return [0, 1, 2].map(i => ({
    kind: kinds[Math.floor(rnd() * 3)],
    at: 30 + Math.floor(rnd() * 170) + i * 55,
    reward: 250 + Math.floor(rnd() * 150),
  })).sort((a, b) => a.at - b.at);
}

export function radioLine(f, sortie) {
  if (f.fuel < 25) return "Fuel is thin — wrap this one up.";
  if (f.thermal) return `Nice, riding the ${f.thermal.name}.`;
  if (Math.abs(f.bank) > 0.62) return "Steep turn, watching your wing.";
  if (sortie.wind > 3.4) return "Crosswind is biting on this leg.";
  if (f.split < -4) return "Mara is pulling away — push the throttle.";
  if (f.split > 4) return "You have Mara covered. Clean flying.";
  return null;
}

export class Replay {
  constructor() { this.frames = []; this.maxSpeed = 0; this.distance = 0; }
  record(f, dt) {
    this.frames.push({ z: f.z, y: f.y, speed: f.speed });
    if (this.frames.length > 3600) this.frames.shift();
    this.maxSpeed = Math.max(this.maxSpeed, f.speed);
    this.distance += f.speed * dt;
  }
  summary() {
    return {
      seconds: this.frames.length / 60,
      km: this.distance / 1000,
      topKmh: Math.round(this.maxSpeed * 3.6),
    };
  }
}
