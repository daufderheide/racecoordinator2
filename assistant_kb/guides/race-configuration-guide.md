# Race Configuration Guide (Assistant Reference)

Use this guide when helping users understand or configure races on **Race Editor** (`race-editor`).

## Core Mental Model & Workspace
- A **Race** defines rules, heat schedule, scoring, fuel simulation, pit options, tech inspection rules, and race-level images/audio, and links to a **Track** (`track_entity_id`).
- If a user wants to change physical lane count, lane colors, pins, relays, or pit sensors, guide them to **Track Editor** (`track-editor`).
- If a user wants to choose which drivers are racing right now and start a race, guide them to **Race Day Setup** (`raceday-setup`).
- In **Race Editor**:
  - **Left Column**: Race selector, Name input, and collapsible **Section Menu** with **Find an option** search across six groups: **Race** (General, Heats, Groups, Teams, Crash and Learn), **Start and scoring** (Start Method, Scoring), **Points** (Points Scoring, Season Points), **Fuel** (Analog Fuel, Digital Fuel, Pit Options [Preview]), **Images & Audio** (Images, Audio, Driver Audio Overrides), and **Extras** (Tech Inspection Flags).
  - **Right Column**: Stacked collapsible section cards plus the live **Heat Preview** table at the bottom of **Heats**.
  - **Read-Only vs. Edit Mode**: Opens locked in Read-Only mode; click **Edit** (`edit_track_btn` / pencil) to edit. Edits auto-save continuously until clicking **Done Editing** (`checkmark`). Toolbar also supports **Duplicate**, **Add**, **Import Config** (`.rccfg.zip` / `.rccfg.json`), **Export Config** (`.rccfg.zip`), Undo/Redo, and Delete.

## General Settings (`general-section`)
- `name`: Display name of the race.
- `track_entity_id`: Linked track entity ID (determines Analog vs. Digital fuel capability and per-lane relay support).
- `layout_entity_id`: Default Raceday screen layout ID for this race.
- `min_lap_time`: Number in seconds (filters out false double-triggers; typical 1.0–2.5s).
- `auto_yellow_on_min_lap_time`: Boolean (triggers a track call / Racing Yellow when a crossing is faster than `min_lap_time`).
- `drift_time`: Number in seconds (coasting window after power cut during Paused, HeatOver, or RaceOver; default `0.5s`, set `0` if track has no power relays).
- `adjust_drift_laps`: Boolean (`true` = exclude Drift Laps and paused/carryover laps from driver/heat/race/track records while still crediting lap count).
- `practice`: Boolean (`true` = Practice mode: allows placeholder `Lane N` drivers, mid-heat lane swaps/resets, unranked standings, `0s` unlimited Timed heats, and defaults `exclude_from_rankings` to `true`).
- `exclude_from_rankings`: Boolean (`true` excludes race results from ELO driver rankings; can be toggled retro-actively).

## Heats & Warmup/Cooldown (`heats-section`)
- `heat_rotation_type`:
  - `RoundRobin` (every driver races on every lane)
  - `FriendlyRoundRobin` (lowest-seeded driver re-enters first)
  - `EuropeanRoundRobin` (odd lanes up, then even lanes down)
  - `CustomRoundRobin` (explicit comma-separated `custom_lane_sequence`, `0` = sit out)
  - `SingleHeat` (fewest heats, 1 run per driver)
  - `SingleHeatSolo` (1 driver per heat on lane 1)
  - `SingleHeatSoloAllLanes` (1 driver at a time across every lane)
  - `SingleHeatSoloAllLanesAccumulate` (accumulates laps across all lanes per solo heat)
  - `Custom` (references `custom_rotation_asset_id` created in **Custom Rotation Editor**)
- `heat_times_through`: Integer >= 1 (full cycles through the rotation).
- `infinite_times_through`: Boolean (`true` repeats rotation endlessly until race is ended manually).
- `reverse_heats`: Boolean (reverses scheduled heat order).
- `auto_start_time`: Seconds countdown before automatically starting the next heat (`0` = manual).
- `auto_start_warmup_time`: Powered warmup seconds at the **start** of Auto-Start (`<= auto_start_time`).
- `auto_advance_time`: Seconds countdown after heat end before automatically advancing (`0` = manual).
- `auto_advance_warmup_time`: Powered cooldown seconds at the **end** of Auto-Advance (`<= auto_advance_time`). Combining Cooldown and Warmup creates one continuous powered practice span across heat transitions.
- `allow_warmup_lap_counting`: Boolean (default `true`; warmup/cooldown laps update heat display only and never count toward heat score, overall standings, or records).
- `cars_stay_in_lanes`: Boolean (IROC mode—cars remain in their lane while drivers rotate).
- `driver_lane_selection`: Boolean (opens Modify Heats in Lane Choice mode for drivers to pick lanes/sit-outs in seed order).

## Groups (`group_options`, `group-section`)
- `group_options.enabled`: Boolean (turns group division and group standings on or off).
- `group_options.max_groups`: Integer >= 1 (maximum groups for algorithmic rotations).
- `group_options.min_advancing`: Integer >= 0 (minimum top finishers per group forced to top of overall standings).
- `group_options.balance`: Boolean (distributes seeded drivers evenly across groups).
- `group_options.allow_empty_lanes`: Boolean (permits unoccupied lanes when dividing drivers into groups).
- `group_options.force_multiple_of_max`: Boolean (forces heat count to divide `max_groups` evenly).
- `group_options.rotate_group_heats`: Boolean (interleaves heats across groups).
- `group_options.names`: Optional array of custom group labels (e.g., Pro, Am).
- **Custom Rotation Set behavior (`heat_rotation_type = "Custom"`)**: When using a Custom Rotation Set, the rotation asset defines heat groups, lane assignments, empty lanes, and heat order. Therefore `max_groups`, `balance`, `allow_empty_lanes`, `force_multiple_of_max`, and `rotate_group_heats` are disabled in Race Editor and ignored by the heat builder, while `group_options.enabled`, `group_options.min_advancing`, and `group_options.names` remain active.

## Teams (`team_options`, `team-options-section`)
- Configure teams in **Team Editor** (`team-editor`).
- `team_options.heat_lap_limit`: Max laps per driver per heat (`0` = unlimited).
- `team_options.heat_time_limit`: Max seconds per driver per heat (`0` = unlimited).
- `team_options.overall_lap_limit`: Max total laps per driver across the whole race (`0` = unlimited).
- `team_options.overall_time_limit`: Max total driving seconds per driver across the whole race (`0` = unlimited).
- `team_options.require_pit_stop_change_driver`: Boolean (`true` requires the team car to be in the pit lane to swap drivers on Race Day).

## Crash and Learn (`crash_and_learn_options`, `crash-and-learn-section`)
- `enabled`: Master switch for crash/deslot tracking.
- `auto_crash_time`: Seconds threshold for automatic crash detection if no lap completes (`0` = disabled).
- `max_crashes`: Allowed crashes before Disqualification (`DQ`).
- `pause_on_crash`: Triggers yellow pause on crash.
- `allow_multiple_crashes_per_lap`: Allows counting multiple crashes within a single lap.
- `reset_crashes_each_heat` / `reset_dq_each_heat`: Reset crash counts / DQ flags between heats.
- `heat_crash_lap_penalty` / `heat_time_penalty`: Laps deducted or seconds added per crash.
- `dq_heat_score_pct`: Percentage (`0–100`, default `100`) of completed laps retained when disqualified (DQ drivers rank below non-DQ drivers).

## Start Method (`start-method-section`)
- `start_time` / `restart_time`: Green-light countdown duration in seconds at heat start / resume.
- `start_randomizer` / `restart_randomizer`: Random extra delay (seconds) added to countdown.
- `restart_on_false_start`: Halts and restarts countdown on jump start.
- `false_start_lap_penalty` / `false_start_time_penalty`: Penalties assessed on false start.
- `racing_yellow_enabled`: Enables rolling caution mode (timer/laps keep running while under caution instead of hard power-cut pause).
- `racing_yellow_restart_time`: Countdown seconds back to green from Racing Yellow (`0` = instant green).
- `start_behind_sensor`: First sensor pass starts timing rather than crediting lap 1.
- `start_at_current`: Resumes partial lap timing from cars' on-track positions across heat pauses or multi-heat carryovers.
- `hot_start`: Keeps track power ON during start countdown.

## Heat Scoring & Overall Scoring (`scoring-section`)
- `heat_scoring.finish_method`: `"Lap"` or `"Timed"` (`0` seconds allowed when `practice = true`).
- `heat_scoring.finish_value`: Target laps or heat seconds (`180` = 3 min).
- `heat_scoring.heat_ranking`: `"LAP_COUNT"`, `"FASTEST_LAP"`, or `"TOTAL_TIME"`.
- `heat_scoring.heat_ranking_tiebreaker`: `"FIRST_TO_SET_TIME"`, `"SECOND_BEST_LAP_TIME"`, `"AVERAGE_LAP_TIME"`, or `"MEDIAN_LAP_TIME"`.
- `heat_scoring.allow_finish`: `"None"`, `"Allow"`, `"SingleLap"`, `"NoneAutoSegments"`, or `"SingleLapAutoSegments"`.
- `heat_scoring.allow_finish_dnf_time`: Seconds timeout during Allow Finish (`0` = disabled) so stalled cars cannot hang a heat.
- `overall_scoring.ranking_method`: `"LAP_COUNT"`, `"FASTEST_LAP"`, `"TOTAL_TIME"`, `"AVERAGE_LAP"`, or `"POINTS"`.
- `overall_scoring.tiebreaker`: `"LAP_COUNT"`, `"FASTEST_LAP_TIME"`, `"MEDIAN_LAP_TIME"`, or `"AVERAGE_LAP_TIME"`.
- `overall_scoring.dropped_heats`: Integer >= 0 (worst heats dropped per driver).
- `overall_scoring.step_up_count`: Integer >= 0 (`S > 0` builds progressive ladder heats advancing top `S` drivers per step).

## Points Scoring & Season Points (`points-scoring-section`, `season-points-section`)
- **Points Scoring** (`heat_points`, active only when `overall_scoring.ranking_method = "POINTS"`): configures per-position heat points, `overall_bonuses` / `heat_bonuses` (`fastest_lap`, `fastest_lap_per_lane`, `led_a_lap`, `most_laps_led`, `carryover_pct`, `one_bonus_limit`), and tiebreakers.
- **Season Points** (`season_points`): configures championship overall position points, heat position points, overall bonuses, and heat bonuses used when the race is assigned to a Season.

## Analog & Digital Fuel (`fuel_options` / `digital_fuel_options`)
- Fuel simulation requires the selected Track to support analog or digital fuel hardware (enabling Digital Fuel locks Analog Fuel on that track).
- Common fields: `enabled`, `usage_type` (`"LINEAR"`, `"QUADRATIC"`, `"CUBIC"`, `"CUSTOM_CURVE"`), `capacity` (default `100`), `start_level` (default `100`), `refuel_rate` (%/s in pit), `pit_stop_delay` (seconds), `reset_fuel_at_heat_start` (boolean).
- **Analog Fuel specifics**: deducts per completed lap using `fastest_time`, `slowest_time`, `max_usage`, `min_usage` (subtracting accumulated pit refuel time from racing lap time). `out_of_fuel_action`: `"DO_NOT_COUNT_LAPS"`, `"END_HEAT"`, `"POWER_STUTTER"`, or `"POWER_STUTTER_DO_NOT_COUNT_LAPS"` (last two require per-lane power relays and use `power_stutter_on_time` / `power_stutter_off_time`).
- **Digital Fuel specifics**: deducts continuously per telemetry packet using `usage_rate` (units/s at 100% throttle). `out_of_fuel_action`: `"DO_NOT_COUNT_LAPS"` or `"END_HEAT"`.

## Pit Options & Compulsory Pit Stops (`pit_options`, Preview)
- Shared by **both Analog and Digital fuel** (and works without fuel enabled for standalone CPS). Marked with a **Preview** badge in Race Editor. All fields default off/`0` so legacy refueling behavior is unchanged.
- **General & Early Pit Limits**:
  - `pit_options.scope`: `"PER_HEAT"` or `"ENTIRE_RACE"`.
  - `pit_options.stop_refuel_on_race_timer_zero`: Stops refueling during the **Allow Finish** phase (when timer hits `0:00` in timed heats, or once the leader finishes in lap-based heats).
  - `pit_options.min_laps_before_refuel` / `pit_options.min_elapsed_time_before_refuel`: Delays initial refueling at start of heat/race.
  - `pit_options.recovery_fuel_pct`: Guarantees carry-over starting fuel is raised to at least this tank %.
- **Pit Windows**:
  - `pit_options.pit_window_enabled`: Enables scheduled windows.
  - `pit_options.window_basis`: `"ELAPSED_TIME"`, `"REMAINING_TIME"`, or `"COMPLETED_LAPS"`.
  - `pit_options.windows`: Array of `{ open_value, close_value }` supporting multiple pit windows per heat/race (e.g. 24-hour endurance stints).
  - `pit_options.enforce_window_on_refuel`: Blocks fuel delivery outside open windows.
  - `pit_options.allow_active_stop_to_finish`: Lets cars already refueling when a window closes complete their stop.
  - `pit_options.window_advance_warning_seconds` & `pit_options.notification_duration_seconds`: Closing-soon warning threshold and Raceday flash highlight duration.
  - `pit_options.outside_window_penalty_type` (`"NONE"`, `"WARNING"`, `"TIME"`, `"LAP"`, `"LANE_POWER"`, `"DISQUALIFY"`) & `outside_window_penalty_value`.
  - **Raceday Widget & Warmup Rules**: Add the **Pit Window** (`pit-window`) widget in Layout Editor to see window status, index, and countdown on Race Day (no automatic popup overlay appears without the widget). During Auto-Start / Warmup and Auto-Advance, pit windows do not count down (`OPEN` when warmup refueling is allowed and fuel is enabled, otherwise `CLOSED`), and any fuel gained during warmup resets before the heat starts.
- **Compulsory Pit Stops (CPS)**:
  - `pit_options.cps_enabled`: Enables required pit stops.
  - `pit_options.required_stops`, `pit_options.cps_min_stationary_seconds`, `pit_options.cps_min_fuel_added`, `pit_options.cps_min_fuel_added_is_pct`.
  - `pit_options.cps_require_window`, `pit_options.cps_per_window`.
  - `pit_options.cps_penalty_type` & `pit_options.cps_penalty_value` (evaluated at heat end or race end; Race Directors can manually adjust CPS counts or waive pit penalties in Raceday **Add Laps/Sections**, and add **CPS Completed** / **Pit Penalty** columns in Lane View).

## Images, Audio, & Driver Audio Overrides
- **Images**: Per-race flags (green, yellow pause, racing yellow, heat/race checkered, warmup, cooldown, not started, starting, restarting, one lap to go, penalty, driver finished, DQ), start lamps, and fuel gauge image set. Supports **Copy / Paste Images & Audio** between races.
- **Audio**: Race sound effects / TTS cues (countdown, GO, yellow, auto-start/advance, seconds/halfway/laps left, finish, min lap time, plus 6 pit cues: Pit Window Open/Closing/Closed, Refuel Blocked, CPS Completed, Pit Penalty) and **Set All to None**.
- **Driver Audio Overrides**: Per-race overrides for driver events using precedence **`Driver < Race < Layout`**.

## Tech Inspection Flags (`tech-flags-section`)
- `tech_flag_options.enabled` (off by default) & `show_after_each_heat` (otherwise shown only after race ends).
- Threshold rules: leader ahead of 2nd (`%`), best lap faster than rest (Soft `2.0%`, Medium `1.5%`, Hard `0.75%`, or Custom `%/s`), top group clear (`%`), big gap in top group (`%`), minimum racers needed (`6`), and faster than driver's own 10-race median pace (`%`, minimum earlier races).
- Displays a motorsport meatball **tech flag** badge on Race Results, Driver Results, and optionally the `techInspection` Lane View badge without altering race standings.
