// Robots that open the site (Vercel screenshots of each deployment, search
// engines, Lighthouse, headless browsers...) must not count in the metrics.
// Shared by the site (apps/web/src/lib/analytics.ts), which does not send
// events from them, and by the API (POST /api/analytics/events), which drops
// events whose User-Agent matches.
// Vercel's screenshot robot identifies itself as "vercel-screenshot/1.0" or
// "vercel-screenshot-bot"; headless Chrome as "HeadlessChrome".
export const BOT_USER_AGENT_PATTERN =
  /bot|crawler|spider|headless|lighthouse|vercel|screenshot/i;

export const isBotUserAgent = (userAgent: string | null | undefined) =>
  Boolean(userAgent && BOT_USER_AGENT_PATTERN.test(userAgent));
