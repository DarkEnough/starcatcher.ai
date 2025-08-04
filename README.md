# 🌟 Starcatcher.ai - Stargazing Planner

A sophisticated stargazing planner that helps you find the perfect times and locations for astronomical observations based on weather conditions, moon phases, and light pollution levels.

## ✨ Features

- **Weather Integration**: Real-time cloud cover forecasts from Open-Meteo API
- **Astronomical Calculations**: Moon position and illumination using SunCalc
- **Location Scoring**: Intelligent scoring based on Bortle scale, weather, and driving distance
- **Site Recommendations**: Automatically generates candidate dark sky sites within your driving range
- **Calendar Export**: Export stargazing sessions to your calendar via ICS files
- **ZIP Code Geocoding**: Easy location input using ZIP codes

## 🏗️ Architecture

```
starcatcher.ai/
├── app/
│   ├── plan/
│   │   └── page.tsx              # Main planner UI page
│   └── api/
│       ├── zip/
│       │   └── route.ts          # GET endpoint for ZIP geocoding
│       ├── plan/
│       │   └── route.ts          # POST endpoint for planning
│       └── ics/
│           └── route.ts          # GET endpoint for calendar export
│
└── lib/
    ├── geo.ts                    # Geographic calculations
    ├── openmeteo.ts              # Weather API client
    ├── scoring.ts                # Scoring algorithm & windowing
    └── plan.ts                   # Planning orchestrator
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/starcatcher.ai.git
cd starcatcher.ai
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

## 🎯 How It Works

1. **Enter your ZIP code** - The app geocodes your location
2. **Set your drive time limit** - How far you're willing to travel
3. **Get recommendations** - The system:
   - Generates candidate sites in all directions from your location
   - Fetches weather forecasts for each site
   - Calculates moon position and illumination
   - Scores each time window based on conditions
   - Recommends the best times and locations

## 📊 Scoring Algorithm

The scoring system considers:
- **Cloud Cover (45%)** - Clear skies are essential
- **Light Pollution (30%)** - Darker sites score higher (Bortle scale)
- **Moon Interference (15%)** - Lower moon altitude and illumination preferred
- **Drive Time (10%)** - Closer sites get slight preference

## 🛠️ Tech Stack

- **Next.js 14** - React framework with App Router
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first styling
- **SunCalc** - Astronomical calculations
- **Open-Meteo API** - Weather data (free tier)
- **Zippopotam API** - ZIP code geocoding (free)

## 📡 API Endpoints

- `GET /api/zip?zip={zipcode}` - Geocode ZIP code to coordinates
- `POST /api/plan` - Generate stargazing plan for multiple sites
- `GET /api/ics` - Export stargazing session to calendar

## 🌙 Example Usage

```typescript
// Generate candidate sites
const sites = buildRadialCandidates(lat, lon, maxDriveMin);

// Get planning results
const results = await planBestWindows({
  centerLat: lat,
  centerLon: lon,
  maxDriveMin: 120,
  sites
});
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License.

## 🔗 Links

- [Open-Meteo API](https://open-meteo.com/) - Weather data
- [SunCalc](https://github.com/mourner/suncalc) - Astronomical calculations
- [Bortle Scale](https://en.wikipedia.org/wiki/Bortle_scale) - Light pollution measurement