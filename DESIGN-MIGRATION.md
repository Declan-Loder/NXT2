# NXT design migration — phase 1

## Scope completed
- Rebuilt the homepage presentation using the supplied Lovable design as the visual reference.
- Kept the existing static HTML/CSS/JS architecture.
- Kept existing homepage integration hooks: `initHomePage()`, `#home-tournaments`, and `#home-creators`.
- Kept current NXT destinations and existing account, tournament, creator, community, shop, and partnership links.
- Added `lovable-theme.css` as a separate visual layer instead of overwriting the functional stylesheet.
- Preserved the previous homepage as `index.before-lovable-migration.html`.

## Not changed
- `app.js`, `data.js`, `/api/*`, `lib/*`, `supbase/*`, authentication, database, permissions, and PayFast processing.
- No Supabase schema or production environment changes.

## Notes
- The Lovable ZIP contains asset manifests pointing to Lovable-hosted asset URLs, but not the actual hero image binaries. The homepage therefore uses the existing NXT logo asset in a CSS-built hero composition rather than referencing unavailable Lovable-hosted paths.
- This is phase 1 (homepage). Other pages should be migrated in controlled groups after visual and functional QA.
