export type PitScope = "PER_HEAT" | "ENTIRE_RACE";

export type PitWindowBasis =
  | "ELAPSED_TIME"
  | "REMAINING_TIME"
  | "COMPLETED_LAPS";

export type PitPenaltyType =
  | "NONE"
  | "WARNING"
  | "TIME"
  | "LAP"
  | "LANE_POWER"
  | "DISQUALIFY";

export interface PitWindow {
  open_value: number;
  close_value: number;
}

export class PitOptions {
  scope: PitScope = "PER_HEAT";
  pit_window_enabled: boolean = false;
  window_basis: PitWindowBasis = "ELAPSED_TIME";
  windows: PitWindow[] = [];
  enforce_window_on_refuel: boolean = false;
  allow_active_stop_to_finish: boolean = true;
  stop_refuel_on_race_timer_zero: boolean = false;
  window_advance_warning_seconds: number = 0;
  notification_duration_seconds: number = 5;
  min_laps_before_refuel: number = 0;
  min_elapsed_time_before_refuel: number = 0;
  recovery_fuel_pct: number = 0;
  cps_enabled: boolean = false;
  required_stops: number = 1;
  cps_per_window: boolean = false;
  cps_min_stationary_seconds: number = 0;
  cps_min_fuel_added: number = 0;
  cps_min_fuel_added_is_pct: boolean = false;
  cps_require_window: boolean = true;
  cps_penalty_type: PitPenaltyType = "WARNING";
  cps_penalty_value: number = 0;
  outside_window_penalty_type: PitPenaltyType = "NONE";
  outside_window_penalty_value: number = 0;

  constructor(init?: Partial<PitOptions>) {
    if (init) {
      Object.assign(this, init);
      if (Array.isArray(init.windows)) {
        this.windows = init.windows.map((w) => ({
          open_value: Number(w?.open_value ?? 0),
          close_value: Number(w?.close_value ?? 0),
        }));
      }
    }
  }
}
