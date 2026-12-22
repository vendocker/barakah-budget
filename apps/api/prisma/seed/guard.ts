const DEMO_ALLOWED = new Set(['development', 'staging', 'test']);

/** Demo data must never reach production: allow only an exact, known non-production APP_ENV. */
export function assertDemoAllowed(appEnv: string | undefined): void {
  if (!appEnv || !DEMO_ALLOWED.has(appEnv)) {
    throw new Error(
      `Refusing to run the demo seed with APP_ENV=${JSON.stringify(appEnv ?? null)}. ` +
        'The demo seed only runs in development, staging or test.',
    );
  }
}
