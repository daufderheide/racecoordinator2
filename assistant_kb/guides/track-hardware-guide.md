# Track & Hardware Configuration Guide (Assistant Reference)

Use this guide when helping users configure tracks, lanes, and timing hardware on **Track Editor** (`track-editor`).

## Core Mental Model
- A **Track** defines the physical lanes (order, colors, length/sections, scale) and the hardware interfaces connected to the computer.
- Race rules (laps, duration, scoring, rotations) live in **Race Editor** (`race-editor`), not Track Editor.

## Key Track Fields
- `name`: Track name.
- `num_track_sections`: Integer >= 1 (number of track sections / length units used for calculations).
- `track_scale`: Scale ratio (`1.0` = 1:1, `0.03125` = 1:32, `0.04167` = 1:24, `0.015625` = 1:64 / HO, etc.).
- `lanes`: Ordered list of lanes. Each lane has:
  - `foreground_color` (hex color, e.g. `#ef4444`)
  - `background_color` (hex color)
  - `length` (numeric lane length in track units)

## Supported Track Interfaces

In **Track Editor → Interfaces**, Race Coordinator 2 supports the following track interfaces (and lets you combine multiple interfaces on one track):

- **Arduino** (DIY Arduino Uno / Mega / compatible boards and commercial interfaces through **Viasue**)
- **Trackmate** (Trackmate serial/USB timing controllers)
- **Phidget** (Phidgets USB and VINT I/O and relay modules, e.g. `0/16/16`, `8/8/8`, `1014`)
- **DS** (`DS-030`, `DS-200`, `DS-200B`, `DS-300`, and `DS-300RC` timing boxes)

Supported sensors and track peripherals include **IR / optical sensors**, **reed switches**, **dead strips**, **track call buttons**, **per-lane call buttons**, **master and per-lane power relays**, **analog LEDs**, and **addressable RGB LEDs** (`FastLED` via Arduino).

Note: Operating systems (`Windows`, `macOS`, `Linux`) are computer platforms, NOT track interfaces. Never list operating systems when asked which track interfaces RC2 supports.

## Hardware Interface Configuration Details
- **Arduino Uno / Mega / Uno Q**: Connect via USB serial (`comm_port` or auto-detect). Configure digital pins (`digital_ids`) for lap sensors, pit sensors, call buttons, and relay power control, plus `debounce_us` (microseconds, default `200`, quantized in `4 µs` steps under `1000 µs`) and `normally_closed_lanes` / `normally_closed_relays`.
- **Phidgets (1012 / 0/16/16 etc.)**: USB interface board; assign `serial_number`, `digital_ids`, and `analog_ids` (voltage fuel).
- **Trackmate / DS**: Serial-port hardware lap counters; configure `comm_port` and protocol-specific lane mappings.
- **Keyboard Demo Mode**: Built-in simulation for testing without hardware (`Raceday Setup` demo options or keyboard shortcuts).

## Sensor Debounce & Call Button Protection
- **Arduino Debounce Scope**: `debounce_us` applies to all read pins on that Arduino board (distinct from `min_lap_time` in Race Editor, which filters whole laps in seconds). Pick the lowest value that stops noise/bounce for your lap sensor type:
  - **IR / Optical (Phototransistor)**: `200–500 µs` (default `200 µs`). Clean solid-state signal; keep under `1000 µs` so fast cars breaking narrow optical beams are never missed.
  - **Hall-Effect (Magnetic)**: `200–500 µs`. Solid-state output with no mechanical contact bounce.
  - **Photoresistor / LDR**: `500–2000 µs` (`0.5–2 ms`). Slower analog transitions and ambient light flicker can chatter near the threshold.
  - **Reed Switch (Mechanical)**: `1000–5000 µs` (start around `2000 µs`). Physical metal contacts bounce ~0.5–2 ms; under `1000 µs` often double-counts.
  - **Dead Strip (Rail Gap / Braid)**: `2000–5000 µs` (up to `10000 µs` on noisy rails), paired with `min_lap_time` to filter guide-braid chatter and arcing.
- **Trackmate Debounce (Levels 1–4)**: Hardware-enforced levels: `1–2` for fast optical/IR sensors, `2–3` for typical 1:32/1:24 racing, `3–4` for dead strips or reed switches.
- **Call Button Hold Check (20 ms + 1 s Cooldown)**: Raw call-button inputs (Arduino, Phidget) must stay held in the pressed state continuously for **20 ms** before triggering a Track Call or resume, rejecting sub-millisecond EMI spikes without consuming the **1,000 ms (1 s)** post-trigger cooldown. (Trackmate's `0x57` call-button byte is already hardware-debounced.)

## Common Pitfalls
- **Missed laps or double-counting**: Check `min_lap_time` in Race Editor (set to ~1.5s–2.0s) and `debounce_us` on Arduino in Track Editor (match your sensor type above).
- **Random pauses / unexpected Track Calls**: Check that Arduino `debounce_us` is not `0` (set to at least `200–1000 µs`), route call-button wires away from track power rails, and consider an external `1–4.7 kΩ` pull-up resistor + `0.1 µF` capacitor to ground.
- **Analog Fuel disabled in Race Editor**: Track must have fuel/pit sensors or `has_digital_fuel` / analog voltage pins configured, or analog fuel enabled in Track hardware.
