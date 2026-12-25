/** The camera follows the cat by itself, so walking takes one hand. */
export interface FollowInput { /** Seconds since the player last moved the camera. */ idle: number; speed: number; /** Keys, not a joystick. */ keys: boolean; calm: boolean }
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const WAIT = 1.1;
export function followYaw(yaw: number, catYaw: number, f: FollowInput, dt: number): number {
  if (f.idle < WAIT || f.speed < 0.3) return yaw;
  const d = wrap(catYaw + Math.PI - yaw), a = Math.abs(d); if (a < 0.03) return yaw;
  // A joystick is read against the camera all the time, so swinging round would make the cat run in circles.
  if (!f.keys && a > 2.3) return yaw;
  const ease = Math.min(1, (f.idle - WAIT) / 0.5), rate = Math.min((f.keys ? 2.4 : 1.3) * (f.calm ? 0.5 : 1), a * 2.4) * ease * Math.min(1, f.speed / 1.2);
  return yaw + Math.sign(d) * Math.min(a, rate * dt);
}
/** Turns keys or a joystick into a direction in the room. A cat walking towards the screen
 *  keeps its heading while the camera swings round behind it, or it would run in circles. */
export class Steer {
  private basis = 0; private held = '';
  move(x: number, y: number, camYaw: number, keys: string): { x: number; z: number } {
    if (!keys || y > -0.1 || keys !== this.held) this.basis = camYaw; this.held = keys;
    const l = Math.hypot(x, y), k = l > 1 ? 1 / l : 1, s = Math.sin(this.basis), c = Math.cos(this.basis);
    return { x: (-s * y + c * x) * k, z: (-c * y - s * x) * k };
  }
  /** The player turned the camera, so a held key turns with it. */
  look(by: number): void { this.basis += by; }
}
