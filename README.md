# Yuva Tourism
React, Vite, JavaScript, Tailwind CSS, Framer Motion and Supabase.

## Setup
1. `npm install`
2. Copy `.env.example` to `.env` and add your Project URL and publishable key. Never use a secret or service-role key.
3. In the Supabase SQL Editor run `supabase/yuva_schema.sql` once. It creates a separate `yuva` schema. The files in `supabase/migrations` are for empty projects only, so do not run them here.
4. In the Supabase API settings (Data API), add `yuva` to Exposed schemas and save.
5. The app is set to use the `yuva` schema in `src/lib/supabaseClient.js`.
6. Supabase, Authentication, URL Configuration: set Site URL to `http://localhost:5173` and add redirect URLs `http://localhost:5173/dashboard` and `http://localhost:5173/reset-password`. Add your Vercel URLs after deploying.
7. `npm run dev`

## Photographs
`pip install requests pillow` then `python scripts/download_photos.py`. It saves licensed Wikimedia Commons photos to `public/images/destinations`, writes `src/data/imageMap.js` and `ATTRIBUTION.csv`. Check every photo shows the right place, and keep the author and licence credit visible when you publish.

## Tests
`npm test` (planner and password rules). `tests/db.sh` (security rules, needs local PostgreSQL 16).

## Deploy to Vercel
Build `npm run build`, output `dist`, and add the two `VITE_` variables.

## Not built yet
Photo galleries, interactive map, storage buckets, contact and about pages, region and category pages, destination descriptions, more than 4 places per state.
"# YUVAAA" 
