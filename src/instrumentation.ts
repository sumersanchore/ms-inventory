export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const [{ getAppLogger, getOptionalServerEnv }, { bindPollerShutdownSignals, startJobPoller }] =
    await Promise.all([import("./server/runtime"), import("@/server")]);

  const logger = getAppLogger();
  const config = getOptionalServerEnv();

  if (!config.ok) {
    logger.warn("runtime.env_unconfigured", { message: config.message });
    return;
  }

  startJobPoller({
    enabled: config.env.JOB_POLLER_ENABLED && process.env.VERCEL !== "1",
    intervalMs: config.env.JOB_POLLER_INTERVAL_MS,
    logger,
    onTick: async () => {
      // Phase 00: poller lifecycle guard verified; job claims are wired in Phase 01+.
    },
  });

  bindPollerShutdownSignals(logger);
}
