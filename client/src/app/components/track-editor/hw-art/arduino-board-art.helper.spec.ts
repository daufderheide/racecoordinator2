import {
  getArduinoPinSockets,
  MEGA_PIN_SOCKETS,
  resolveArduinoLitPins,
  UNO_PIN_SOCKETS,
} from "./arduino-board-art.helper";
import { HwArtLight } from "./hw-art.component";

describe("arduino-board-art.helper", () => {
  it("defines physical sockets for Uno (D0-D13, A0-A5) and Mega (D0-D53, A0-A15)", () => {
    expect(UNO_PIN_SOCKETS.length).toBe(20);
    expect(MEGA_PIN_SOCKETS.length).toBe(70);
    expect(getArduinoPinSockets("uno")).toBe(UNO_PIN_SOCKETS);
    expect(getArduinoPinSockets("mega")).toBe(MEGA_PIN_SOCKETS);
  });

  it("places digital pins on the top header and analog pins on the bottom header for Uno", () => {
    const lit = resolveArduinoLitPins("uno", [
      { label: "D2", color: "#ef4444" },
      { label: "A0", color: "#22c55e" },
    ]);
    expect(lit.length).toBe(2);
    expect(lit[0].cy).toBe(32);
    expect(lit[1].cy).toBe(168);
    expect(lit[0].ty).toBeGreaterThan(lit[0].cy);
    expect(lit[1].ty).toBeLessThan(lit[1].cy);
  });

  it("places Mega D22-D53 on the right dual-row header with even left and odd right", () => {
    const lit = resolveArduinoLitPins("mega", [
      { label: "D22", color: "#2dd4bf" },
      { label: "D23", color: "#22c55e" },
      { label: "D52", color: "#ef4444" },
      { label: "D53", color: "#a78bfa" },
      { label: "A15", color: "#ec4899" },
    ]);
    expect(lit.length).toBe(5);
    expect(lit[0]).toEqual(
      jasmine.objectContaining({ pin: "D22", cx: 296, cy: 24, anchor: "end" }),
    );
    expect(lit[1]).toEqual(
      jasmine.objectContaining({
        pin: "D23",
        cx: 308,
        cy: 24,
        anchor: "start",
      }),
    );
    expect(lit[2]).toEqual(
      jasmine.objectContaining({ pin: "D52", cx: 296, cy: 174, anchor: "end" }),
    );
    expect(lit[3]).toEqual(
      jasmine.objectContaining({
        pin: "D53",
        cx: 308,
        cy: 174,
        anchor: "start",
      }),
    );
    expect(lit[4]).toEqual(
      jasmine.objectContaining({ pin: "A15", cy: 174, anchor: "middle" }),
    );
  });

  it("does not cap pins at 12 and resolves all 18 Uno and 68 Mega configurable pins", () => {
    const unoLights: HwArtLight[] = [
      ...Array.from({ length: 12 }, (_, i) => ({
        label: `D${i + 2}`,
        color: "#ef4444",
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        label: `A${i}`,
        color: "#ec4899",
      })),
    ];
    expect(resolveArduinoLitPins("uno", unoLights).length).toBe(18);

    const megaLights: HwArtLight[] = [
      ...Array.from({ length: 52 }, (_, i) => ({
        label: `D${i + 2}`,
        color: "#ef4444",
      })),
      ...Array.from({ length: 16 }, (_, i) => ({
        label: `A${i}`,
        color: "#ec4899",
      })),
    ];
    expect(resolveArduinoLitPins("mega", megaLights).length).toBe(68);
  });

  it("keeps same-tier adjacent labels separated so they do not collide", () => {
    const allMega: HwArtLight[] = [
      ...Array.from({ length: 52 }, (_, i) => ({
        label: `D${i + 2}`,
        color: "#ef4444",
      })),
      ...Array.from({ length: 16 }, (_, i) => ({
        label: `A${i}`,
        color: "#ec4899",
      })),
    ];
    const lit = resolveArduinoLitPins("mega", allMega);
    const coords = new Set(lit.map((p) => `${p.cx},${p.cy}`));
    expect(coords.size).toBe(68);
    const labelPositions = new Set(
      lit.map((p) => `${p.tx},${p.ty},${p.anchor}`),
    );
    expect(labelPositions.size).toBe(68);
  });
});
