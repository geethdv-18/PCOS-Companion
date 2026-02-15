# PCOS Buddy

## Overview

PCOS Buddy is a mobile health tracking app designed for women with Polycystic Ovary Syndrome (PCOS). It provides daily tracking of sleep, mood, water intake, food/nutrition, supplements, and menstrual cycles. The app features AI-powered food photo analysis, a virtual cat companion that reacts to daily completion progress, streak tracking, and PDF report generation for doctor visits.

The project is a full-stack application with a React Native (Expo) frontend and an Express.js backend, both running from the same Replit project. The mobile app communicates with the backend API over HTTPS.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (React Native + Expo)
- **Framework:** React Native with Expo SDK 54 (managed workflow)
- **Navigation:** Expo Router with file-based routing. The app has a root layout with auth screens (`login`, `register`, `onboarding`) and a tab-based main interface (`(tabs)/`)
- **Tab screens:** Home (daily overview + cat companion), Track (food/supplements/water), Cycle (period calendar), Profile (settings + PDF export)
- **State management:** React Query (`@tanstack/react-query`) for server state, React Context for auth state (`AuthContext`)
- **Local storage:** `@react-native-async-storage/async-storage` for JWT token persistence and offline caching
- **Design system:** Minimal, premium aesthetic defined in `constants/tokens.ts`. Muted rose accent color (#C4848E) with neutral backgrounds. Typography and color tokens are centralized — always use these constants, never hardcode colors or font styles
- **Cat companion:** SVG-based animated cat component (`components/Cat.tsx`) with states: sleeping, sleepy, curious, playful, purring — driven by daily completion percentage

### Backend (Express.js)
- **Runtime:** Node.js with Express v5, TypeScript compiled with `tsx` (dev) or `esbuild` (prod)
- **Entry point:** `server/index.ts` sets up CORS, JSON parsing, static file serving, and route registration
- **Routes:** Defined in `server/routes.ts` — REST API endpoints under `/api/` prefix
- **Auth:** JWT-based authentication using `jsonwebtoken`. Tokens are generated on login/register and sent as Bearer tokens. Auth middleware in `server/middleware/auth.ts` validates tokens and attaches `userId` to requests
- **Password hashing:** `bcryptjs` with 10 salt rounds
- **Storage layer:** `server/storage.ts` provides a data access layer over Drizzle ORM — all database queries go through this module

### Database (PostgreSQL + Drizzle ORM)
- **ORM:** Drizzle ORM with PostgreSQL dialect
- **Schema:** Defined in `shared/schema.ts` — shared between frontend and backend
- **Tables:**
  - `users` — email, password hash, name, PCOS status, water goal, cat preference, onboarding status
  - `supplement_configs` — user's configured supplements with time-of-day
  - `daily_logs` — daily entries for sleep quality/hours, mood, energy, water total, completion percentage (unique constraint on user+date)
  - `water_entries` — individual water intake logs
  - `food_entries` — meal logs with nutrition data and PCOS rating
  - `supplement_logs` — daily supplement taken/not-taken tracking
  - `period_entries` — menstrual cycle tracking with flow levels
  - `streaks` — user streak tracking
- **Migrations:** Use `drizzle-kit push` to sync schema to database (configured in `drizzle.config.ts`)
- **Validation:** Zod schemas generated from Drizzle schemas via `drizzle-zod`, plus custom schemas (`registerSchema`, `loginSchema`) in shared schema file

### API Structure
All API routes are prefixed with `/api/`:
- `POST /api/auth/register` — create account
- `POST /api/auth/login` — authenticate
- `GET /api/auth/me` — get current user (requires auth)
- `PUT /api/user/onboarding` — complete onboarding flow
- `GET/PUT /api/user/supplements` — manage supplement configs
- Daily tracking endpoints for sleep, mood, water, food, supplements
- `GET /api/cycle/calendar/:year/:month` — period calendar data
- `GET /api/cycle/history` — period history
- Food analysis endpoint that accepts base64 images
- Export/summary endpoint for PDF generation

### Key Design Patterns
- **Shared schema:** `shared/schema.ts` is imported by both server and client-side code for type safety
- **API helper functions:** `lib/api.ts` provides `apiGet`, `apiPost`, `apiPut`, `apiDelete` helpers that automatically attach auth tokens
- **Completion calculation:** `server/services/completion.ts` calculates daily completion percentage from 5 tasks (sleep, supplements, food, water, mood) — each worth 20%
- **Auth flow:** Index screen checks auth state and redirects to login, onboarding, or main tabs accordingly

### Build & Development
- **Dev mode:** Run Expo dev server (`expo:dev`) and Express server (`server:dev`) concurrently
- **Production build:** Static web export via custom build script (`scripts/build.js`), server bundled with esbuild
- **Environment variables:** `EXPO_PUBLIC_DOMAIN` for API URL, `DATABASE_URL` for PostgreSQL, `GEMINI_API_KEY` for AI, `SESSION_SECRET` for JWT signing

## External Dependencies

### Database
- **PostgreSQL** — primary data store, connected via `DATABASE_URL` environment variable, accessed through `pg` Pool + Drizzle ORM

### AI Service
- **Google Gemini API** (`gemini-2.5-flash` model) — used for food photo analysis. Accepts base64 JPEG images and returns structured JSON with nutritional estimates and PCOS-specific ratings. Requires `GEMINI_API_KEY` environment variable

### Key NPM Packages
- `expo-image-picker` — camera/gallery access for food photos
- `expo-print` + `expo-sharing` — PDF generation and sharing for doctor summaries
- `expo-haptics` — tactile feedback
- `expo-location` — location services (available but usage unclear)
- `react-native-gesture-handler` — gesture support
- `react-native-keyboard-controller` — keyboard-aware scroll views
- `react-native-svg` — SVG rendering for cat companion and water ring visualizations
- `patch-package` — applies patches to dependencies on install