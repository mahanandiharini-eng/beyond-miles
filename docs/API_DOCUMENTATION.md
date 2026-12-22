# API reference
Open /docs for exact fields and /openapi.json for the schema. Register or log in and supply the returned token as a Bearer token. Paths below omit the frontend proxy prefix /api.

|Method and path|Result|
|---|---|
|GET /health, /destinations|Database connectivity or demo catalog|
|POST /auth/register, /auth/login|Email and password return a signed token|
|GET, PUT, DELETE /me|Read or update profile, delete account|
|POST /logout|Invalidate outstanding tokens|
|GET, POST /trips|List owned trips or submit Preferences for a 202 response|
|GET, DELETE /trips/{id}|Read current snapshot including execution events, or remove trip|
|PUT /trips/{id}/expenses or /items|Create a record, or update with ?rid=number|
|DELETE /trips/{id}/{kind}/{rid}|Remove expense or preparation item|
|PUT /trips/{id}/journal|Save notes|
|POST /trips/{id}/assistant|Ask with question, day and optional use_ai|
|POST /trips/{id}/versions|Save approved activities, reason and revision|
|GET /trips/{id}/live/{kind}|weather, fx or map with q query|
|POST /trips/{id}/route|2–10 confirmed latitude/longitude pairs in points|
|GET /trips/{id}/pdf|PDF itinerary or ?expenses=true|

Invalid payloads return 422. Missing or unauthorized trips return 404. A stale revision returns 409. Limits return 429. The UI polls while status is running. Failure retains the input for retry.
## Automation endpoints
- POST /quick-plan accepts text and optional ai. It returns draft fields without saving.
- POST /trips/{id}/autopilot opens local monitoring or reads a recent snapshot. Pass force=true for a fresh evaluation. External forecast caching still applies.
- PUT /trips/{id}/autopilot replaces the settings for one owned trip. Set enabled to false to pause. Weather, auto_pack and daily_ai default to off.
- GET /studio reports model configuration. POST /trips/{id}/studio provides selected day ideas.


