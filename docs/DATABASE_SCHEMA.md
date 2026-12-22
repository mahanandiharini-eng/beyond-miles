# Relational model
```mermaid
erDiagram
 users ||--o{ trips : owns
 trips ||--o{ itinerary_versions : records
 itinerary_versions ||--o{ itinerary_days : contains
 itinerary_days ||--o{ activities : schedules
 trips ||--o{ expenses : tracks
 trips ||--o{ preparation : lists
 trips ||--o{ agent_events : logs
```
Integer primary keys, timestamps and cascading foreign keys are shared across tables. Email, day per version and time per day are unique. Trip revision supports optimistic concurrency. Profile preferences and favorites, immutable specialist summaries, expense payloads and checklist data use JSON. Notes are attached to trips. Traveler counts avoid storing individual identity data. Catalog and reminders are computed rather than separate tables. Migrations live in backend/alembic/versions.

