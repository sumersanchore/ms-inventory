import type { Logger } from "./logger";

export interface PollerOptions {
  enabled: boolean;
  intervalMs: number;
  logger: Logger;
  onTick?: () => Promise<void>;
}

interface PollerState {
  running: boolean;
  draining: boolean;
  timer: ReturnType<typeof setInterval> | null;
  inFlight: Promise<void> | null;
}

const globalForPoller = globalThis as typeof globalThis & {
  __msInventoryPoller?: PollerState;
};

function getState(): PollerState {
  if (!globalForPoller.__msInventoryPoller) {
    globalForPoller.__msInventoryPoller = {
      running: false,
      draining: false,
      timer: null,
      inFlight: null,
    };
  }
  return globalForPoller.__msInventoryPoller;
}

export function startJobPoller(options: PollerOptions): { started: boolean } {
  const state = getState();
  if (!options.enabled) {
    options.logger.info("poller.disabled", { reason: "JOB_POLLER_ENABLED=false" });
    return { started: false };
  }
  if (state.running) {
    return { started: false };
  }

  state.running = true;
  state.draining = false;

  const tick = async () => {
    if (state.draining || state.inFlight) {
      return;
    }
    state.inFlight = (async () => {
      try {
        if (options.onTick) {
          await options.onTick();
        }
      } catch (err) {
        options.logger.error("poller.tick_failed", { error: err });
      } finally {
        state.inFlight = null;
      }
    })();
    await state.inFlight;
  };

  state.timer = setInterval(() => {
    void tick();
  }, options.intervalMs);
  state.timer.unref?.();

  options.logger.info("poller.started", { intervalMs: options.intervalMs });
  return { started: true };
}

export async function stopJobPoller(logger?: Logger): Promise<void> {
  const state = getState();
  if (!state.running) {
    return;
  }
  state.draining = true;
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
  if (state.inFlight) {
    await state.inFlight;
  }
  state.running = false;
  logger?.info("poller.stopped");
}

export function isPollerRunning(): boolean {
  return getState().running;
}

export function bindPollerShutdownSignals(logger: Logger): void {
  const globalForSignals = globalThis as typeof globalThis & {
    __msInventorySignalsBound?: boolean;
  };
  if (globalForSignals.__msInventorySignalsBound) {
    return;
  }
  globalForSignals.__msInventorySignalsBound = true;
  const shutdown = () => {
    void stopJobPoller(logger);
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
