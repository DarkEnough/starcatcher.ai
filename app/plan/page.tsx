'use client';

import { useState } from 'react';
import { buildRadialCandidates } from '@/lib/geo';
import { Site } from '@/lib/scoring';

interface ZipData {
  lat: number;
  lon: number;
  city: string;
  state: string;
}

interface Window {
  startTime: string;
  endTime: string;
  score: number;
  avgCloudFrac: number;
  avgMoonAltDeg: number;
  avgMoonIllum: number;
  whyString: string;
}

interface WindowWithSite extends Window {
  site: Site;
}

interface Recommendation {
  site: Site;
  improvement: number;
  extraDrive: number;
  value: number;
  bestWindow: Window;
}

interface PlanResults {
  topOverall: WindowWithSite[];
  bySite: Record<string, { site: Site; windows: Window[] }>;
  recommendations: Recommendation[];
}

export default function PlanPage() {
  const [zip, setZip] = useState('');
  const [maxDrive, setMaxDrive] = useState(30);
  const [horizonHours, setHorizonHours] = useState(48);
  const [windowMinutes, setWindowMinutes] = useState(120);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [zipData, setZipData] = useState<ZipData | null>(null);
  const [results, setResults] = useState<PlanResults | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const formatLocalTime = (isoString: string, includeDate = false) => {
    const date = new Date(isoString);
    const options: Intl.DateTimeFormatOptions = includeDate
      ? { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
      : { hour: 'numeric', minute: '2-digit' };
    return new Intl.DateTimeFormat('en-US', options).format(date);
  };

  const formatTimeRange = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const startStr = formatLocalTime(start, true);
    const endStr = formatLocalTime(end, false);
    return `${startStr} - ${endStr}`;
  };

  const formatScore = (score: number) => {
    return (score * 100).toFixed(0);
  };

  const formatMoonInfo = (altDeg: number, illum: number) => {
    if (altDeg <= 0) return 'below horizon';
    const percent = Math.round(illum * 100);
    return `${percent}% @ ${Math.round(altDeg)}°`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResults(null);

    try {
      // Step 1: Geocode ZIP
      const zipResponse = await fetch(`/api/zip?zip=${encodeURIComponent(zip)}`);
      const zipResult = await zipResponse.json();

      if (!zipResult.ok) {
        throw new Error(zipResult.error || 'Failed to geocode ZIP');
      }

      setZipData(zipResult);

      // Step 2: Build sites
      const homeSite: Site = {
        id: 'home',
        name: `Home (${zipResult.city}, ${zipResult.state})`,
        lat: zipResult.lat,
        lon: zipResult.lon,
        bortle: 5,
        driveMin: 0
      };

      const radialSites = buildRadialCandidates(
        zipResult.lat,
        zipResult.lon,
        maxDrive
      );

      const sites = [homeSite, ...radialSites];

      // Step 3: Get plan
      const planResponse = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          centerLat: zipResult.lat,
          centerLon: zipResult.lon,
          maxDriveMin: maxDrive,
          horizonHours,
          windowMinutes,
          stepMinutes: 60,
          sites
        })
      });

      const planResult = await planResponse.json();

      if (!planResult.ok) {
        throw new Error(planResult.error || 'Failed to generate plan');
      }

      setResults(planResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const getCalendarLink = (window: WindowWithSite) => {
    const params = new URLSearchParams({
      summary: `Stargazing at ${window.site.name}`,
      start: window.startTime,
      end: window.endTime,
      desc: `Score: ${formatScore(window.score)}/100. ${window.whyString}`,
      location: `${window.site.lat},${window.site.lon}`
    });
    return `/api/ics?${params.toString()}`;
  };

  const getDirectionsLink = (site: Site) => {
    if (!zipData) return '#';
    return `https://www.google.com/maps/dir/${zipData.lat},${zipData.lon}/${site.lat},${site.lon}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Stargazing Planner</h1>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="space-y-4">
            <div>
              <label htmlFor="zip" className="block text-sm font-medium text-gray-700 mb-1">
                ZIP Code
              </label>
              <input
                type="text"
                id="zip"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                placeholder="e.g., 80202"
                pattern="^\d{5}(-\d{4})?$"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-describedby="zip-help"
              />
              <p id="zip-help" className="mt-1 text-sm text-gray-500">
                US ZIP code (5 digits or ZIP+4)
              </p>
            </div>

            <div>
              <label htmlFor="maxDrive" className="block text-sm font-medium text-gray-700 mb-1">
                Max Drive Time
              </label>
              <select
                id="maxDrive"
                value={maxDrive}
                onChange={(e) => setMaxDrive(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value={0}>Stay home</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
              </select>
            </div>

            {/* Advanced Options */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="text-sm text-blue-600 hover:text-blue-800"
                aria-expanded={showAdvanced}
              >
                {showAdvanced ? '− Hide' : '+ Show'} Advanced Options
              </button>
              
              {showAdvanced && (
                <div className="mt-3 space-y-3 p-3 bg-gray-50 rounded">
                  <div>
                    <label htmlFor="horizon" className="block text-sm font-medium text-gray-700 mb-1">
                      Forecast Hours (max 72)
                    </label>
                    <input
                      type="number"
                      id="horizon"
                      value={horizonHours}
                      onChange={(e) => setHorizonHours(Math.min(72, Number(e.target.value)))}
                      min={24}
                      max={72}
                      step={24}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="window" className="block text-sm font-medium text-gray-700 mb-1">
                      Window Duration (minutes)
                    </label>
                    <input
                      type="number"
                      id="window"
                      value={windowMinutes}
                      onChange={(e) => setWindowMinutes(Number(e.target.value))}
                      min={60}
                      max={240}
                      step={30}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Finding best times...' : 'Find Best Times'}
            </button>
          </div>
        </form>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6" role="alert">
            <p className="font-medium">Error</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* Results */}
        {results && zipData && (
          <div className="space-y-8">
            {/* Location Info */}
            <section className="bg-white rounded-lg shadow p-4">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Search Location</h2>
              <div className="text-sm text-gray-600">
                <p>{zipData.city}, {zipData.state} {zip}</p>
                <p className="text-xs text-gray-400">{zipData.lat.toFixed(4)}, {zipData.lon.toFixed(4)}</p>
              </div>
              
              {/* Home Site Best Score */}
              {results.bySite['home'] && results.bySite['home'].windows[0] && (
                <div className="mt-3 pt-3 border-t">
                  <p className="text-sm font-medium text-gray-700">Home Site Best Score</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {formatScore(results.bySite['home'].windows[0].score)}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {formatTimeRange(
                      results.bySite['home'].windows[0].startTime,
                      results.bySite['home'].windows[0].endTime
                    )}
                  </p>
                </div>
              )}
            </section>

            {/* Top Overall Windows */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">Top Overall</h2>
              <div className="space-y-3">
                {results.topOverall.map((window, idx) => (
                  <div key={idx} className="bg-white rounded-lg shadow p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      {/* Time Range */}
                      <div className="sm:col-span-3">
                        <div className="font-medium text-gray-900">
                          {formatTimeRange(window.startTime, window.endTime)}
                        </div>
                      </div>
                      
                      {/* Score */}
                      <div className="sm:col-span-1 text-center">
                        <div className="font-semibold text-lg">
                          {formatScore(window.score)}
                        </div>
                        <div className="text-xs text-gray-500">Score</div>
                      </div>
                      
                      {/* Clouds */}
                      <div className="sm:col-span-1 text-center">
                        <div className="font-medium">
                          {Math.round(window.avgCloudFrac * 100)}%
                        </div>
                        <div className="text-xs text-gray-500">Clouds</div>
                      </div>
                      
                      {/* Moon */}
                      <div className="sm:col-span-2 text-center">
                        <div className="font-medium text-sm">
                          {window.avgMoonAltDeg <= 0 ? 'below horizon' : `${Math.round(window.avgMoonIllum * 100)}% @ ${Math.round(window.avgMoonAltDeg)}°`}
                        </div>
                        <div className="text-xs text-gray-500">Moon</div>
                      </div>
                      
                      {/* Bortle */}
                      <div className="sm:col-span-1 text-center">
                        <div className="font-medium">
                          {window.site.bortle}
                        </div>
                        <div className="text-xs text-gray-500">Bortle</div>
                      </div>
                      
                      {/* Drive */}
                      <div className="sm:col-span-1 text-center">
                        <div className="font-medium">
                          {window.site.driveMin}
                        </div>
                        <div className="text-xs text-gray-500">min</div>
                      </div>
                      
                      {/* Site Name */}
                      <div className="sm:col-span-3">
                        <div className="text-sm text-gray-600">
                          {window.site.name}
                        </div>
                        <div className="text-xs text-gray-400">
                          {window.site.lat.toFixed(4)}, {window.site.lon.toFixed(4)}
                        </div>
                      </div>
                    </div>
                    
                    {/* Why this wins */}
                    <div className="mt-2 text-sm text-gray-500">
                      Why this wins: {window.whyString}
                    </div>
                    
                    <div className="mt-3 flex gap-3 text-sm">
                      <a
                        href={getCalendarLink(window)}
                        className="text-blue-600 hover:text-blue-800"
                        download="stargazing.ics"
                      >
                        Add to Calendar
                      </a>
                      {window.site.driveMin > 0 && (
                        <>
                          <span className="text-gray-300">•</span>
                          <a
                            href={getDirectionsLink(window.site)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800"
                          >
                            Open route
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Better Nearby Recommendations */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">Better Nearby</h2>
              {results.recommendations.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {results.recommendations.map((rec, idx) => (
                    <div key={idx} className="bg-white rounded-lg shadow p-4">
                      <h3 className="font-medium text-gray-900">{rec.site.name}</h3>
                      <p className="text-xs text-gray-400">{rec.site.lat.toFixed(4)}, {rec.site.lon.toFixed(4)}</p>
                      
                      <div className="mt-3 space-y-2">
                        <div className="text-lg font-semibold text-green-600">
                          +{(rec.improvement * 100).toFixed(0)} vs home • +{rec.extraDrive} min drive
                        </div>
                        
                        <div className="text-sm text-gray-500 pt-2 border-t">
                          Best window: {formatTimeRange(rec.bestWindow.startTime, rec.bestWindow.endTime)}
                        </div>
                        
                        <div className="text-sm text-gray-500">
                          Score: {formatScore(rec.bestWindow.score)}
                        </div>
                      </div>
                      
                      <a
                        href={getDirectionsLink(rec.site)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 block w-full text-center py-2 px-3 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
                      >
                        Open route
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-gray-50 rounded-lg p-6 text-center text-gray-600">
                  <p>Nowhere nearby beats home tonight—try a longer drive or another night.</p>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}