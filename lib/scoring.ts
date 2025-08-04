/**
 * Scoring utilities for stargazing planner
 * Implements the exact scoring algorithm for evaluating viewing conditions
 */

import * as suncalc from 'suncalc';

/**
 * Clamp value between 0 and 1
 */
function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Calculate darkness score based on Bortle scale
 * @param bortle - Bortle scale value (1-9, lower is darker)
 * @returns Score 0-1 (higher is better)
 */
export function darknessScore(bortle: number): number {
  return clamp01((10 - bortle) / 9);
}

/**
 * Calculate moon penalty based on altitude and illumination
 * @param altDeg - Moon altitude in degrees
 * @param illum - Moon illumination fraction (0-1)
 * @returns Penalty 0-1 (higher is worse)
 */
export function moonPenalty(altDeg: number, illum: number): number {
  if (altDeg <= 0) return 0; // Moon below horizon
  return illum * Math.min(1, altDeg / 45);
}

/**
 * Calculate drive penalty
 * @param driveMin - Drive time in minutes
 * @param maxDriveMin - Maximum allowed drive time
 * @returns Penalty 0-0.2 (higher is worse)
 */
export function drivePenalty(driveMin: number, maxDriveMin: number): number {
  return Math.min(1, driveMin / maxDriveMin) * 0.2;
}

/**
 * Calculate total score for stargazing conditions
 * @param cloudFrac - Cloud fraction (0-1)
 * @param darkness - Darkness score (0-1)
 * @param moonPen - Moon penalty (0-1)
 * @param drivePen - Drive penalty (0-0.2)
 * @returns Total score 0-1
 */
export function totalScore(
  cloudFrac: number,
  darkness: number,
  moonPen: number,
  drivePen: number
): number {
  return (
    0.45 * (1 - cloudFrac) +
    0.30 * darkness -
    0.15 * moonPen -
    0.10 * drivePen
  );
}

export interface HourlyData {
  time: Date;
  cloudFrac: number;
  moonAltDeg: number;
  moonIllum: number;
}

export interface Window {
  startTime: Date;
  endTime: Date;
  avgCloudFrac: number;
  avgMoonAltDeg: number;
  avgMoonIllum: number;
  score: number;
  whyString: string;
  localStartStr?: string;
  localEndStr?: string;
}

export interface Site {
  id: string;
  name: string;
  lat: number;
  lon: number;
  bortle: number;
  driveMin: number;
}

/**
 * Build hourly series with cloud and moon data
 * @param timesUTC - Array of UTC times
 * @param cloudFrac - Array of cloud fractions
 * @param lat - Site latitude
 * @param lon - Site longitude
 * @returns Array of hourly data points
 */
export function buildHourlySeries(
  timesUTC: Date[],
  cloudFrac: number[],
  lat: number,
  lon: number
): HourlyData[] {
  return timesUTC.map((time, i) => {
    const moonIllum = suncalc.getMoonIllumination(time).fraction;
    const moonPos = suncalc.getMoonPosition(time, lat, lon);
    const moonAltDeg = moonPos.altitude * 180 / Math.PI;

    return {
      time,
      cloudFrac: cloudFrac[i],
      moonAltDeg,
      moonIllum
    };
  });
}

/**
 * Generate why string for a window
 * @param cloudPercent - Cloud coverage percentage
 * @param moonAltDeg - Moon altitude in degrees
 * @param bortle - Bortle scale value
 * @param driveMin - Drive time in minutes
 * @returns Human-readable reason string
 */
function generateWhyString(
  cloudPercent: number,
  moonAltDeg: number,
  bortle: number,
  driveMin: number
): string {
  const parts = [];

  // Cloud conditions
  if (cloudPercent <= 20) parts.push('clear skies');
  else if (cloudPercent <= 40) parts.push('low clouds');
  else if (cloudPercent <= 60) parts.push('moderate clouds');
  else parts.push('high clouds');

  // Moon conditions
  if (moonAltDeg <= 0) parts.push('moon below horizon');
  else if (moonAltDeg <= 15) parts.push('moon low');
  else if (moonAltDeg <= 45) parts.push('moon moderate');
  else parts.push('moon high');

  // Light pollution
  parts.push(`Bortle ${bortle}`);

  // Drive time
  if (driveMin > 0) parts.push(`${driveMin} min drive`);

  return parts.join(' · ');
}

/**
 * Calculate windows for a site
 * @param site - Site information
 * @param hourlyData - Hourly weather and moon data
 * @param windowMinutes - Window duration in minutes
 * @param stepMinutes - Step size in minutes
 * @param maxDriveMin - Maximum drive time for penalty calculation
 * @returns Top 3 windows for the site
 */
export function windowsForSite(
  site: Site,
  hourlyData: HourlyData[],
  windowMinutes: number,
  stepMinutes: number,
  maxDriveMin: number
): Window[] {
  const windows: Window[] = [];
  const windowHours = windowMinutes / 60;
  const stepHours = stepMinutes / 60;

  // Generate windows
  for (let i = 0; i <= hourlyData.length - windowHours; i += stepHours) {
    const windowData = hourlyData.slice(i, i + windowHours);
    
    // Calculate averages
    const avgCloudFrac = windowData.reduce((sum, d) => sum + d.cloudFrac, 0) / windowData.length;
    const avgMoonAltDeg = windowData.reduce((sum, d) => sum + d.moonAltDeg, 0) / windowData.length;
    const avgMoonIllum = windowData.reduce((sum, d) => sum + d.moonIllum, 0) / windowData.length;

    // Calculate scores
    const darkness = darknessScore(site.bortle);
    const moonPen = moonPenalty(avgMoonAltDeg, avgMoonIllum);
    const drivePen = drivePenalty(site.driveMin, maxDriveMin);
    const score = totalScore(avgCloudFrac, darkness, moonPen, drivePen);

    // Generate why string
    const cloudPercent = Math.round(avgCloudFrac * 100);
    const whyString = generateWhyString(cloudPercent, avgMoonAltDeg, site.bortle, site.driveMin);

    windows.push({
      startTime: windowData[0].time,
      endTime: windowData[windowData.length - 1].time,
      avgCloudFrac,
      avgMoonAltDeg,
      avgMoonIllum,
      score,
      whyString
    });
  }

  // Sort by score and return top 3
  return windows
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}