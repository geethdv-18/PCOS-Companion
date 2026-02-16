# PCOS Buddy

A premium health tracking mobile app for women with Polycystic Ovary Syndrome (PCOS).

## Features

- **Daily Tracking**: Sleep, mood, water, food, and supplements.
- **AI Food Analysis**: Take photos of meals to get nutritional estimates and PCOS-specific ratings (Powered by Google Gemini).
- **Cat Companion**: An interactive virtual cat that responds to your daily progress.
- **Cycle Logging**: Simple period tracking designed for the irregular cycles common with PCOS.
- **Medical Reports**: Generate PDF summaries of your data to share with your doctor.
- **Streak Tracking**: Stay motivated with daily streaks and grace days.

## Tech Stack

- **Frontend**: React Native (Expo Router)
- **Backend**: Express.js
- **Database**: PostgreSQL with Drizzle ORM
- **AI**: Google Gemini API

## Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up environment variables:
   - `DATABASE_URL`: PostgreSQL connection string
   - `GEMINI_API_KEY`: Google Gemini API key
   - `SESSION_SECRET`: JWT signing secret

3. Run the project:
   - Backend: `npm run server:dev`
   - Frontend: `npm run expo:dev`
