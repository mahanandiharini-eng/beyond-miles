# Architecture
```mermaid
flowchart LR
 Browser[React / Vite] -->|Axios + JWT| API[FastAPI]
 API -->|owner filter| ORM[SQLAlchemy]
 ORM --> SQL[(MySQL or local SQLite)]
 API -->|background task| Graph[LangGraph]
 Graph -->|agent events and plan| ORM
 Graph -->|optional| Gemini
 Graph --> Weather[Open-Meteo]
 API --> PDF[ReportLab]
 API --> Providers[Nominatim / OSRM / Frankfurter]
 Browser --> Tiles[OSM tiles]
```
Each request gets a scoped session. A new trip commits before its job starts. Graph workers open independent sessions for events. The final version, preparation items and ready status commit together. Changes require the current revision. Account deletion uses cascading foreign keys.

An in-process job can be interrupted on restart. Retry by duplicating the trip. Move runs to a durable queue before multi-worker deployment. The local session token lives in sessionStorage. Review content security policy and session storage for hosting.

