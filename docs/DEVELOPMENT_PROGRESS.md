# Implementation plan
Empty workspace. Python 3.12.4 via explicit path, pip 24, Node 24.19, npm 11.17, Git 2.55, MySQL80 running (legacy CLI first). Project dependencies absent. DATABASE_URL and GEMINI_API_KEY unset.
1. Bootstrap and health
2. Persistence and auth
3. Graph orchestration
4. Providers and specialists
5. Scheduling and revisions
6. React planning experience
7. Journey and spending
8. Reports and polish
9. Integration checks
10. Deployment and demo guide
Phase 1. Local npm install and pip install completed. pip check clean. Scoped dotenv to backend after parent configuration interference. Phase 2. alembic upgrade head applied on SQLite. MySQL integration pending credentials.
Phases 3–5. python -m pytest -q (2 passed). Parallel graph, specialist outputs, reserve arithmetic, rain substitution and conflict detection exercised. Estimates are illustrative. Live providers unverified.
Phases 6–8. React wizard, history, live journey, charts, maps, PDF, preparation and companion connected. npm.cmd test passed 2 tests. npm.cmd run build succeeded with dependency directive warnings. Phase 9. python -m pytest -q -p no:cacheprovider passed 5 tests after aligning SQLite foreign keys, serializing event writes and isolating test data. Restricted Windows sockets stalled the original sandbox run.

## Final MVP verification
- Phase 9 rerun. python -m pytest -q -p no:cacheprovider passed 8 tests. Covered authentication, access isolation, cascading deletes, version checks, PDF exports, expenses, packing, graph retries, correction and offline providers. Restored explicit weather export after linting regression.
- npm.cmd test passed 2 form tests. npm.cmd run build passed. Lazy-loaded charts and map reduced the entry JS to about 477 KB. Dependency module directive warnings are non-blocking.
- node smoke.mjs passed in headless Edge with a separate SQLite database. Registration, creation, manual revision approval, mobile packing update and itinerary PDF download worked.
- alembic upgrade head applied both revisions on SQLite. alembic check clean. pip check clean.
- Live example calls returned Open-Meteo weather for Jaipur and Frankfurter INR rates dated 2026-12-18 after fixing a trailing header space.
- Phase 10. Added README, API and architecture references, ER and graph diagrams, proxy template, demo and interview guides. No deployment performed.
- Open items include MySQL credentials, Gemini configuration, contact identification for Nominatim, real routing verification, richer specialists, full itinerary feasibility and production hardening. See README for limits.
Dashboard update. Added illustrated dashboard, animated shortcuts, trip filters, mood presets and eight day-specific Studio tools. GET /studio reports Gemini availability. POST /trips/{tid}/studio accepts tool, day, ai and optional focus. Local planner is the default. 9 backend tests and 2 frontend tests passed. Headless Edge verified dashboard, Photo scout, version approval, mobile checklist and PDF download. Gemini remains unverified without credentials.
Trip Autopilot. Alembic added trip_automations to local SQLite. 12 pytest tests, 2 Vitest tests, production build and Edge smoke passed. Checked quick planning, permissions, opt-in weather packing, reserve protection, pause, cheaper drafts and daily AI limits. Weather and Gemini responses mocked for automation tests. No live Gemini key configured.
Animated dashboard. Added coastal sunset, moonlight and alpine scenes, persistent motion controls and responsive planner layout. Production build, two Vitest tests and headless Edge smoke passed including scene changes, pause and dynamic reduced motion.
AI Studio repair. Added Windows encrypted setup, status and structured generation test, automatic local results, cancellation of stale requests and labeled fallback. Corrected SDK budget schema incompatibility. Backend 14 passed including mock HTTP contracts, frontend 2 passed, build and Edge smoke passed. Live Gemini activation requires a user key.
Live Gemini verification with sample inputs passed for quick planning, companion routing, sight suggestions, Photo Scout and an isolated Autopilot daily briefing. Fixed rejection of descriptions over 210 characters. Added bounded-length regression test. Backend suite passed 15 tests. No user trip settings changed.
Dashboard voice input. English dictation, edit, cancel, undo and typed fallback. 19 backend tests, 2 frontend tests and production build passed. Edge smoke passed with simulated speech. Real microphone recognition depends on browser permissions and speech service availability.
