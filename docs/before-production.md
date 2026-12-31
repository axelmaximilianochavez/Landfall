# Before production

What to check before Landfall is open to everyone. The numbers here fit a small group of friends and free plans.

## Limits

| What | Now | Where |
|---|---|---|
| Data one person can save | 5 MB a day, about 8,000 changes | `supabase/migrations/*_saved_today.sql` |
| Address searches and map pictures | 200 a day per person | `supabase/migrations/*_service_calls.sql` |
| Flight lookups | 50 a month per person | `supabase/migrations/*_service_calls.sql` |
| Photos | 300 per event, 900 MB for everyone together | `supabase/migrations/*_photo_storage.sql` |
| Feedback messages | 10 a day per person | `supabase/migrations/*_feedback.sql` |

To change one, add a new migration that replaces the function. Do not edit the old file: it already ran.

## Services

- [ ] **Supabase:** choose a plan for the database size, the photo space and backups.
- [ ] **AeroDataBox:** the free plan is about 200 lookups a month for everyone together.
- [ ] **Google Maps:** set the daily quota again for more people.
- [ ] **Open-Meteo:** free only for non-commercial use. If the app earns money, it needs their paid plan.

## App

- [ ] Send errors to Sentry (see `src/lib/error.ts`).
- [ ] Turn on Play Integrity, once the app is on Google Play.
- [ ] Ask a native speaker to read the Japanese texts.
- [ ] Read the privacy policy again after any change here.
