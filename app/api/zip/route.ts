/**
 * ZIP code geocoding API endpoint
 * Uses Zippopotam API (no key required)
 */

import { NextRequest, NextResponse } from 'next/server';

// Validate US ZIP code format (5 digits or ZIP+4)
const ZIP_REGEX = /^\d{5}(-\d{4})?$/;

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const zip = searchParams.get('zip');

    if (!zip) {
      return NextResponse.json(
        { ok: false, error: 'ZIP code required' },
        { status: 400 }
      );
    }

    // Validate ZIP format
    if (!ZIP_REGEX.test(zip)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid ZIP code format' },
        { status: 400 }
      );
    }

    // Extract 5-digit ZIP for API call
    const zip5 = zip.substring(0, 5);

    // Call Zippopotam API
    const response = await fetch(`https://api.zippopotam.us/us/${zip5}`);

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json(
          { ok: false, error: 'ZIP code not found' },
          { status: 404 }
        );
      }
      throw new Error(`Zippopotam API error: ${response.status}`);
    }

    const data = await response.json();

    // Extract location data
    const place = data.places[0];
    const result = {
      ok: true,
      lat: parseFloat(place.latitude),
      lon: parseFloat(place.longitude),
      city: place['place name'],
      state: place['state abbreviation']
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('ZIP API error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to geocode ZIP code' },
      { status: 500 }
    );
  }
}