/**
 * Geographic utilities for stargazing planner
 * Handles coordinate calculations and site generation
 */

/**
 * Offset a point by distance and bearing using great-circle calculation
 * @param lat - Starting latitude in degrees
 * @param lon - Starting longitude in degrees
 * @param distanceKm - Distance to offset in kilometers
 * @param bearingDeg - Bearing in degrees (0=N, 90=E, 180=S, 270=W)
 * @returns New coordinates
 */
export function offsetPoint(
    lat: number,
    lon: number,
    distanceKm: number,
    bearingDeg: number
  ): { lat: number; lon: number } {
    const R = 6371; // Earth radius in km
    const latRad = lat * Math.PI / 180;
    const lonRad = lon * Math.PI / 180;
    const bearingRad = bearingDeg * Math.PI / 180;
    const distRad = distanceKm / R;
  
    const lat2Rad = Math.asin(
      Math.sin(latRad) * Math.cos(distRad) +
      Math.cos(latRad) * Math.sin(distRad) * Math.cos(bearingRad)
    );
  
    const lon2Rad = lonRad + Math.atan2(
      Math.sin(bearingRad) * Math.sin(distRad) * Math.cos(latRad),
      Math.cos(distRad) - Math.sin(latRad) * Math.sin(lat2Rad)
    );
  
    return {
      lat: lat2Rad * 180 / Math.PI,
      lon: lon2Rad * 180 / Math.PI
    };
  }
  
  /**
   * Approximate driving time based on distance
   * @param distKm - Distance in kilometers
   * @param speedKmh - Average speed (default 65 km/h)
   * @returns Estimated drive time in minutes
   */
  export function approxDriveMin(distKm: number, speedKmh: number = 65): number {
    return Math.round((distKm / speedKmh) * 60);
  }
  
  /**
   * Calculate great circle distance between two points
   * @param lat1 - First point latitude
   * @param lon1 - First point longitude
   * @param lat2 - Second point latitude
   * @param lon2 - Second point longitude
   * @returns Distance in kilometers
   */
  export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }
  
  /**
   * Build radial candidate sites from center point
   * @param centerLat - Center latitude
   * @param centerLon - Center longitude
   * @param maxDriveMin - Maximum drive time in minutes
   * @returns Array of candidate sites (max 8)
   */
  export function buildRadialCandidates(
    centerLat: number,
    centerLon: number,
    maxDriveMin: number
  ): Array<{
    id: string;
    name: string;
    lat: number;
    lon: number;
    bortle: number;
    driveMin: number;
  }> {
    const bearings = [0, 45, 90, 135, 180, 225, 270, 315]; // 8 directions
    const distances = [20, 40, 60, 80]; // km
    const candidates = [];
    const MIN_DISTANCE_KM = 8; // ~5 miles minimum spacing
  
    for (const bearing of bearings) {
      for (const distance of distances) {
        const driveMin = approxDriveMin(distance);
        
        // Skip if exceeds max drive time
        if (driveMin > maxDriveMin) continue;
  
        const { lat, lon } = offsetPoint(centerLat, centerLon, distance, bearing);
        
        // Check minimum distance from existing candidates
        let tooClose = false;
        for (const existing of candidates) {
          const dist = distanceKm(lat, lon, existing.lat, existing.lon);
          if (dist < MIN_DISTANCE_KM) {
            tooClose = true;
            break;
          }
        }
        
        if (tooClose) continue;
        
        // Darkness proxy: bortle=4 if distance >= 40km, else 5
        const bortle = distance >= 40 ? 4 : 5;
  
        candidates.push({
          id: `site-${bearing}-${distance}`,
          name: `Site ${bearing}° ${distance}km`,
          lat,
          lon,
          bortle,
          driveMin
        });
        
        // Stop if we have 8 candidates
        if (candidates.length >= 8) break;
      }
      if (candidates.length >= 8) break;
    }
  
    return candidates;
  }