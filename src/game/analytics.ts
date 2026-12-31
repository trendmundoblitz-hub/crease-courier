export type AnalyticsEvent =
  | "tutorial_complete"
  | "level_start"
  | "level_complete"
  | "level_fail"
  | "ad_view"
  | "purchase";

export interface Analytics {
  track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void;
}

export const analytics: Analytics = {
  track(event, props = {}) {
    const payload = { event, props, t: Date.now() };
    const w = window as Window & { __ccAnalytics?: unknown[] };
    w.__ccAnalytics = w.__ccAnalytics ?? [];
    w.__ccAnalytics.push(payload);
    console.info("[analytics]", event, props);
  },
};
