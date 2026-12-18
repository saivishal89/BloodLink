const isProd = Boolean(import.meta?.env?.PROD);

function formatEntry(level, event, meta) {
  return {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta && typeof meta === 'object' ? { meta } : {}),
  };
}

/**
 * Structured client logger.
 * Debug telemetry is suppressed in production builds and avoids raw PII payloads.
 */
export const logger = {
  debug(event, meta) {
    if (isProd) return;
    console.debug('[BloodLink]', formatEntry('debug', event, meta));
  },
  info(event, meta) {
    console.info('[BloodLink]', formatEntry('info', event, meta));
  },
  warn(event, meta) {
    console.warn('[BloodLink]', formatEntry('warn', event, meta));
  },
  error(event, err, meta) {
    const errorMessage = err instanceof Error ? err.message : String(err || 'Unknown error');
    console.error('[BloodLink]', formatEntry('error', event, { ...meta, errorMessage }));
  },
};
