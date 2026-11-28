# TASK REWARDS — Full source restore

This archive restores the full React/Vite frontend from the saved TASK REWARDS project. The esbuild dependency is updated to ^0.28.0 to match the Vite 8.x dependency resolution used in the current Cloudflare build.

## Important Cloudflare note
Cloudflare Pages can build and serve the Vite frontend, but the included `server.ts` is an Express/Node server and is NOT started by a static Pages deployment. API routes under `/api/*` will not work until the backend is separately hosted or migrated to Cloudflare Pages Functions/Workers. Do not assume the app is fully functional just because `npm run build` succeeds.

## Supabase safety
The existing Supabase URL and publishable key are used by the client. Never commit a Supabase service-role key or other private credentials. Do not run `supabase/schema_update.sql` against the existing database without reviewing it and explicitly deciding to apply it.

## Offer and ad sections
Keep third-party offers/ads disabled until the provider's age requirements and content restrictions are verified. Do not enable age-restricted or prohibited offers.
