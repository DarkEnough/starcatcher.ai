/**
 * Open-Meteo API client for weather data
 * Fetches hourly cloud cover forecasts
 */

interface CloudData {
    timesUTC: Date[];
    cloudFrac: number[];
  }
  
  /**
   * Fetch hourly cloud cover data from Open-Meteo
   * @param lat - Latitude
   * @param lon - Longitude
   * @param hours - Number of hours to fetch (max 72)
   * @returns Arrays of UTC times and cloud fractions (0-1)
   */
  export async function getHourlyClouds(
    lat: number,
    lon: number,
    hours: number
  ): Promise<CloudData> {
    // Cap at 72 hours (3 days)
    const cappedHours = Math.min(hours, 72);
    const forecastDays = Math.ceil(cappedHours / 24);
  
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', lat.toString());
    url.searchParams.set('longitude', lon.toString());
    url.searchParams.set('hourly', 'cloudcover');
    url.searchParams.set('forecast_days', forecastDays.toString());
    url.searchParams.set('timezone', 'UTC');
  
    try {
      const response = await fetch(url.toString());
      
      if (!response.ok) {
        throw new Error(`Open-Meteo API error: ${response.status}`);
      }
  
      const data = await response.json();
      
      // Extract hourly data
      const times = data.hourly.time as string[];
      const cloudcover = data.hourly.cloudcover as number[];
  
      // Convert to required format, truncate to requested hours
      const timesUTC = times
        .slice(0, cappedHours)
        .map(timeStr => new Date(timeStr + 'Z')); // Ensure UTC
  
      const cloudFrac = cloudcover
        .slice(0, cappedHours)
        .map(percent => percent / 100); // Convert % to fraction
  
      return { timesUTC, cloudFrac };
    } catch (error) {
      console.error('Error fetching cloud data:', error);
      throw new Error('Failed to fetch weather data');
    }
  }