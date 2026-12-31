import { AudioService } from "@app/services/audio.service";
import { LoggerService } from "@app/services/logger.service";
import {
  interpolate,
  mockTTSContext,
  releaseUtterance,
  retainUtterance,
} from "@app/utils/audio";

import { AssetView, sortAudioSetEntries } from "./asset-manager.utils";

export class AssetTtsPlayer {
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private ttsSafetyTimeout: any = null;

  stop(): void {
    if (this.ttsSafetyTimeout) {
      clearTimeout(this.ttsSafetyTimeout);
      this.ttsSafetyTimeout = null;
    }
    if (this.activeUtterance) {
      this.activeUtterance.onend = null;
      this.activeUtterance.onerror = null;
      releaseUtterance(this.activeUtterance);
      this.activeUtterance = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }
    }
  }

  playTTS(
    text: string | undefined,
    audioService: AudioService | null | undefined,
    skipCancel = false,
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!text || typeof window === "undefined" || !window.speechSynthesis) {
        resolve();
        return;
      }
      if (
        !skipCancel &&
        (window.speechSynthesis.speaking || window.speechSynthesis.pending)
      ) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      const interpolatedText = interpolate(text, mockTTSContext());
      if (!interpolatedText || !interpolatedText.trim()) {
        resolve();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(interpolatedText);
      this.activeUtterance = utterance;
      retainUtterance(utterance);
      audioService?.applyTtsSettingsToUtterance(utterance);

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        releaseUtterance(utterance);
        if (this.ttsSafetyTimeout) {
          clearTimeout(this.ttsSafetyTimeout);
          this.ttsSafetyTimeout = null;
        }
        if (this.activeUtterance === utterance) {
          this.activeUtterance = null;
        }
        resolve();
      };

      utterance.onend = () => done();
      utterance.onerror = () => done();

      const wordCount = interpolatedText.trim().split(/\s+/).length;
      const dynamicTimeout = Math.max(3000, wordCount * 500 + 2000);
      this.ttsSafetyTimeout = setTimeout(() => done(), dynamicTimeout);

      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    });
  }

  async playAudioSet(
    asset: AssetView,
    isActive: () => boolean,
    playUrl: (url: string | undefined) => Promise<void>,
    audioService: AudioService | null | undefined,
    logger: LoggerService,
  ): Promise<void> {
    if (!asset?.audioEntries || asset.audioEntries.length === 0) {
      return;
    }
    const sortedEntries = sortAudioSetEntries(asset.audioEntries);
    for (const entry of sortedEntries) {
      if (!isActive()) break;
      try {
        const entryType = entry.type || "preset";
        if (entryType === "preset") {
          await playUrl(entry.url || undefined);
        } else if (entryType === "tts") {
          await this.playTTS(entry.text || undefined, audioService, true);
        }
      } catch (e) {
        logger.error("Error playing audio set entry", e);
      }
    }
  }
}
