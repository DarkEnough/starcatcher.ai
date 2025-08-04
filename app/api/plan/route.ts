/**
 * Planning API endpoint
 * Orchestrates site analysis and recommendations
 */

import { NextRequest, NextResponse } from 'next/server';
import { planBestWindows } from '@/lib/plan';
import { Site } from '@/lib/scoring';

interface PlanRequest {
  centerLat: number;
  centerLon: number;
  maxDriveMin: number;
  horizonHours?: number;
  windowMinutes?: number;
  stepMinutes?: number;
  sites: Site[];
}

interface Recommendation {
  site: Site;
  improvement: number;
  extraDrive: number;
  value: number;
  bestWindow: {
    startTime: string;
    endTime: string;
    score: number;
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: PlanRequest = await request.json();

    // Validate required fields
    if (!body.centerLat || !body.centerLon || body.maxDriveMin === undefined || !body.sites) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate horizonHours if provided
    if (body.horizonHours && body.horizonHours > 72) {
      body.horizonHours = 72;
    }

    // Get planning results
    const results = await planBestWindows(body);

    // NearbyRecommender - Calculate recommendations
    const recommendations: Recommendation[] = [];
    
    // Find home site and its best window
    const homeSite = body.sites.find(s => s.driveMin === 0);
    if (homeSite && results.bySite[homeSite.id]) {
      const homeTop = results.bySite[homeSite.id].windows[0];
      
      if (homeTop) {
        // Evaluate each site for recommendations
        for (const site of body.sites) {
          if (site.id === homeSite.id) continue; // Skip home
          
          const siteData = results.bySite[site.id];
          if (!siteData || !siteData.windows[0]) continue;
          
          const siteTop = siteData.windows[0];
          const improvement = siteTop.score - homeTop.score;
          const extraDrive = Math.max(0, site.driveMin - 0);
          const value = improvement / Math.max(1, extraDrive);
          
          // Include if improvement >= 0.10 and within drive limit
          if (improvement >= 0.10 && extraDrive <= body.maxDriveMin) {
            recommendations.push({
              site,
              improvement,
              extraDrive,
              value,
              bestWindow: {
                startTime: siteTop.startTime.toISOString(),
                endTime: siteTop.endTime.toISOString(),
                score: siteTop.score
              }
            });
          }
        }
        
        // Sort by value, then by score
        recommendations.sort((a, b) => {
          if (Math.abs(a.value - b.value) < 0.001) {
            return b.bestWindow.score - a.bestWindow.score;
          }
          return b.value - a.value;
        });
        
        // Keep top 3
        recommendations.splice(3);
      }
    }

    // Format response
    const response = {
      ok: true,
      topOverall: results.topOverall.map(w => ({
        site: w.site,
        startTime: w.startTime.toISOString(),
        endTime: w.endTime.toISOString(),
        score: w.score,
        avgCloudFrac: w.avgCloudFrac,
        avgMoonAltDeg: w.avgMoonAltDeg,
        avgMoonIllum: w.avgMoonIllum,
        whyString: w.whyString
      })),
      bySite: Object.fromEntries(
        Object.entries(results.bySite).map(([id, data]) => [
          id,
          {
            site: data.site,
            windows: data.windows.map(w => ({
              startTime: w.startTime.toISOString(),
              endTime: w.endTime.toISOString(),
              score: w.score,
              avgCloudFrac: w.avgCloudFrac,
              avgMoonAltDeg: w.avgMoonAltDeg,
              avgMoonIllum: w.avgMoonIllum,
              whyString: w.whyString
            }))
          }
        ])
      ),
      recommendations
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Plan API error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate plan' },
      { status: 500 }
    );
  }
}