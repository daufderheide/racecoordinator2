import { HwArtLight } from "./hw-art.component";

export type ArduinoBoardVariant = "uno" | "mega";

export interface ArduinoPinCoord {
  /** Canonical pin name matching HwArtLight.label, e.g. "D2", "A0". */
  pin: string;
  /** Pin socket circle center X. */
  cx: number;
  /** Pin socket circle center Y. */
  cy: number;
  /** Label text X. */
  tx: number;
  /** Label text Y. */
  ty: number;
  /** SVG text-anchor. */
  anchor: "middle" | "start" | "end";
}

export interface ArduinoLitPin extends ArduinoPinCoord {
  label: string;
  color: string;
  title?: string;
}

function buildUnoPins(): ArduinoPinCoord[] {
  const pins: ArduinoPinCoord[] = [];
  // Top digital header: D13..D8, then D7..D2, then D1..D0 (RX/TX).
  for (let i = 0; i < 6; i++) {
    const pin = 13 - i;
    const cx = 98 + i * 12;
    pins.push({
      pin: `D${pin}`,
      cx,
      cy: 32,
      tx: cx,
      ty: pin % 2 === 0 ? 45 : 54,
      anchor: "middle",
    });
  }
  for (let i = 0; i < 8; i++) {
    const pin = 7 - i;
    const cx = 178 + i * 12;
    pins.push({
      pin: `D${pin}`,
      cx,
      cy: 32,
      tx: cx,
      ty: pin % 2 === 0 ? 45 : 54,
      anchor: "middle",
    });
  }
  // Bottom analog header: A0..A5.
  for (let i = 0; i < 6; i++) {
    const cx = 188 + i * 12;
    pins.push({
      pin: `A${i}`,
      cx,
      cy: 168,
      tx: cx,
      ty: i % 2 === 0 ? 159 : 150,
      anchor: "middle",
    });
  }
  return pins;
}

function buildMegaPins(): ArduinoPinCoord[] {
  const pins: ArduinoPinCoord[] = [];
  // Top digital PWM header: D13..D8, then D7..D2, then D1..D0 (TX0/RX0).
  for (let i = 0; i < 6; i++) {
    const pin = 13 - i;
    const cx = 50 + i * 10;
    pins.push({
      pin: `D${pin}`,
      cx,
      cy: 24,
      tx: cx,
      ty: pin % 2 === 0 ? 36 : 45,
      anchor: "middle",
    });
  }
  for (let i = 0; i < 6; i++) {
    const pin = 7 - i;
    const cx = 112 + i * 10;
    pins.push({
      pin: `D${pin}`,
      cx,
      cy: 24,
      tx: cx,
      ty: pin % 2 === 0 ? 36 : 45,
      anchor: "middle",
    });
  }
  for (let i = 0; i < 2; i++) {
    const pin = 1 - i;
    const cx = 171 + i * 9;
    pins.push({
      pin: `D${pin}`,
      cx,
      cy: 24,
      tx: cx,
      ty: pin % 2 === 0 ? 36 : 45,
      anchor: "middle",
    });
  }
  // Top communication header: D14..D21.
  for (let i = 0; i < 8; i++) {
    const pin = 14 + i;
    const cx = 192 + i * 10;
    pins.push({
      pin: `D${pin}`,
      cx,
      cy: 24,
      tx: cx,
      ty: pin % 2 === 0 ? 36 : 45,
      anchor: "middle",
    });
  }
  // Bottom analog headers: A0..A7, then A8..A15.
  for (let i = 0; i < 8; i++) {
    const cx = 98 + i * 10;
    pins.push({
      pin: `A${i}`,
      cx,
      cy: 174,
      tx: cx,
      ty: i % 2 === 0 ? 165 : 156,
      anchor: "middle",
    });
  }
  for (let i = 0; i < 8; i++) {
    const pin = 8 + i;
    const cx = 192 + i * 10;
    pins.push({
      pin: `A${pin}`,
      cx,
      cy: 174,
      tx: cx,
      ty: pin % 2 === 0 ? 165 : 156,
      anchor: "middle",
    });
  }
  // Right-edge dual-row digital header: D22..D53 (16 rows x 2 columns).
  for (let pin = 22; pin <= 53; pin++) {
    const row = Math.floor((pin - 22) / 2);
    const isOdd = pin % 2 === 1;
    const cy = 24 + row * 10;
    pins.push({
      pin: `D${pin}`,
      cx: isOdd ? 308 : 296,
      cy,
      tx: isOdd ? 314 : 290,
      ty: cy + 2.3,
      anchor: isOdd ? "start" : "end",
    });
  }
  return pins;
}

export const UNO_PIN_SOCKETS: readonly ArduinoPinCoord[] = buildUnoPins();
export const MEGA_PIN_SOCKETS: readonly ArduinoPinCoord[] = buildMegaPins();

const UNO_PIN_MAP = new Map<string, ArduinoPinCoord>(
  UNO_PIN_SOCKETS.map((p) => [p.pin, p]),
);
const MEGA_PIN_MAP = new Map<string, ArduinoPinCoord>(
  MEGA_PIN_SOCKETS.map((p) => [p.pin, p]),
);

/**
 * Returns the physical socket coordinates for all pins on the selected Arduino board.
 */
export function getArduinoPinSockets(
  variant: ArduinoBoardVariant,
): readonly ArduinoPinCoord[] {
  return variant === "mega" ? MEGA_PIN_SOCKETS : UNO_PIN_SOCKETS;
}

/**
 * Maps every active pin light onto its physical header position on the Uno or Mega board.
 */
export function resolveArduinoLitPins(
  variant: ArduinoBoardVariant,
  lights: readonly HwArtLight[],
): ArduinoLitPin[] {
  const map = variant === "mega" ? MEGA_PIN_MAP : UNO_PIN_MAP;
  const resolved: ArduinoLitPin[] = [];
  for (const light of lights) {
    const key = light.label.trim().toUpperCase();
    const coord = map.get(key);
    if (!coord) continue;
    resolved.push({
      ...coord,
      label: light.label,
      color: light.color,
      title: light.title,
    });
  }
  return resolved;
}
