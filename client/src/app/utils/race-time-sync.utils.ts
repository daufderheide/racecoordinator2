import { ChangeDetectorRef, NgZone } from "@angular/core";
import { Subscription } from "rxjs";
import { RaceState } from "@app/proto/antigravity";
import { RaceTimeService } from "@app/services/race-time.service";

export interface LiveRaceTimeSyncOptions {
  raceTimeService?: RaceTimeService | null;
  cdr: ChangeDetectorRef;
  ngZone?: NgZone | null;
  includeAuthoritative?: boolean;
  isActive: () => boolean;
  onUpdate: (formattedTime: string) => boolean;
}

/**
 * Subscribes to RaceTimeService clock updates outside Angular's NgZone and
 * triggers local ChangeDetectorRef.detectChanges() only when onUpdate reports
 * a rendered change while isActive() is true.
 */
export function subscribeLiveRaceTime(
  options: LiveRaceTimeSyncOptions,
): Subscription {
  const {
    raceTimeService,
    cdr,
    ngZone,
    includeAuthoritative = false,
    isActive,
    onUpdate,
  } = options;
  const sub = new Subscription();
  if (!raceTimeService) {
    return sub;
  }

  let destroyed = false;
  sub.add(() => {
    destroyed = true;
  });

  const handleValue = (val: string) => {
    if (destroyed) {
      return;
    }
    if (val === "--" && raceTimeService.raceState === RaceState.UNKNOWN_STATE) {
      return;
    }
    if (!onUpdate(val) || !isActive()) {
      return;
    }
    try {
      if (!(cdr as any)?.destroyed) {
        cdr.detectChanges();
      }
    } catch {
      // Ignore detectChanges errors if view is detached or destroyed
    }
  };

  const attach = () => {
    if (includeAuthoritative && raceTimeService.formattedTime$) {
      sub.add(raceTimeService.formattedTime$.subscribe(handleValue));
    }
    if (raceTimeService.interpolatedFormattedTime$) {
      sub.add(
        raceTimeService.interpolatedFormattedTime$.subscribe(handleValue),
      );
    }
  };

  if (ngZone?.runOutsideAngular) {
    ngZone.runOutsideAngular(attach);
  } else {
    attach();
  }

  return sub;
}
