/**
 * PlannerEngine - Main orchestrator for stargazing planning
 * Coordinates weather data fetching, scoring, and recommendations
 */

import { getHourlyClouds } from './openmeteo';
import { buildHourlySeries, windowsForSite, Window, Site } from './scoring';

export interface PlanInput {
  centerLat: number;
  centerLon: number;
  maxDriveMin: number;
  horizonHours?: number;
  windowMinutes?: number;
  stepMinutes?: number;
  sites: Site[];
}

export interface WindowWithSite extends Window {
  site: Site;
}

export interface PlanResult {
  topOverall: WindowWithSite[];
  bySite: {
    [siteId: string]: {
      site: Site;
      windows: Window[];
    };
  };
}

/**
 * Plan best stargazing windows across multiple sites
 * @param input - Planning parameters
 * @returns Top windows overall and by site
 */
export async function planBestWindows(input: PlanInput): Promise<PlanResult> {
  const {
    maxDriveMin,
    horizonHours = 48,
    windowMinutes = 120,
    stepMinutes = 60,
    sites
  } = input;

  // Fetch cloud data for all sites in parallel
  const cloudDataPromises = sites.map(site =>
    getHourlyClouds(site.lat, site.lon, horizonHours)
      .then(data => ({ site, data }))
  );

  const cloudDataResults = await Promise.all(cloudDataPromises);

  const bySite: PlanResult['bySite'] = {};
  const allWindows: WindowWithSite[] = [];

  // Process each site
  for (const { site, data } of cloudDataResults) {
    // Build hourly series with moon data
    const hourlyData = buildHourlySeries(
      data.timesUTC,
      data.cloudFrac,
      site.lat,
      site.lon
    );

    // Calculate windows for this site
    const siteWindows = windowsForSite(
      site,
      hourlyData,
      windowMinutes,
      stepMinutes,
      maxDriveMin
    );

    // Store results
    bySite[site.id] = {
      site,
      windows: siteWindows
    };

    // Add to overall list with site info
    for (const window of siteWindows) {
      allWindows.push({
        ...window,
        site
      });
    }
  }

  // Sort all windows by score and take top 10
  const topOverall = allWindows
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return {
    topOverall,
    bySite
  };
}