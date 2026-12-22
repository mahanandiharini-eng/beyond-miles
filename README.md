# Beyond Miles
**From your first thought to your final destination.**

Beyond Miles is a multi-agent travel planning and journey management portfolio MVP. It brings a scattered itinerary, packing list, cost estimates and travel journal into a single versioned workspace. Travelers can review proposed changes before saving them.

## Trip Autopilot
On Dashboard, try “Chennai to Jaipur for 4 days, 2 people, ₹30k, train, history”. Local pattern matching fills a draft. If no start is given with a duration, the wizard proposes next week. Optional Gemini extraction sends the entered text only when selected.

Open a trip and choose Autopilot → Automation settings. Displaying a ready trip or its dashboard summary registers local monitoring. A FastAPI background task checks enabled trips about once a minute while the server runs, even if the tab closes. Save settings to use your device's current UTC offset. Re-save if you change time zones. Each trip records up to 12 recent changes. Alerts are in-app only.

- Local checks cover upcoming departure, return, overdue activities, long days, packing, daily allowance, reserve and recap. Before departure, over-budget trips are compared against 20 sample transport and lodging combinations. A cheaper option opens a new draft.
- Weather watch separately authorizes sending the destination to Open-Meteo even if LIVE_DATA is false. It uses cached forecasts from six days before departure through the last day. Optional automatic packing adds weather items once. Proposed rain changes require approval.
- Daily Gemini is off by default. With a configured model it attempts one briefing per local date per enabled trip during that window. It shares destination, duration, day and unfinished stop names. Verify quota and costs first.
- Run one backend process. The worker uses process-local locks and a database checkpoint, not a distributed scheduler. The app cannot deliver reminders when the backend is stopped.

See [automation preview](docs/automation.png). Apply Alembic migrations before starting an older checkout.

## Try the local project
Use two PowerShell terminals in this workspace. The local virtual environment, npm dependencies and SQLite migrations have already been prepared here.

```powershell
Set-Location backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

```powershell
Set-Location frontend
npm.cmd run dev
```

Open [Beyond Miles](http://localhost:5173), [API health](http://127.0.0.1:8000/health) or [Swagger](http://127.0.0.1:8000/docs). The Vite proxy strips /api. The React app and API use the same origin in the browser.

## Fresh installation
Use Python 3.12 and Node 24. In PowerShell at the repository root run

```powershell
& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm.cmd ci --prefix frontend
Copy-Item backend\.env.example backend\.env
```

Only copy the template on a fresh checkout. Use the startup commands above after configuring the database. The explicit Python path avoids the Microsoft Store alias on this machine.

## Configuration
On Windows double-click **Connect AI.cmd** in the project root. Use a free-tier project without billing. The masked setup dialog checks a structured response before saving an encrypted credential in backend/.gemini.key using Windows DPAPI. Run the backend under the same Windows login. Return to Dashboard or AI Studio to check status. New trips automatically request Gemini suggestions once configured. Trip Autopilot needs a separate opt-in for daily requests.

Nonempty GEMINI_API_KEY in the backend environment takes priority over local storage. The default model is gemini-3.1-flash-lite. To disable the stored key, set DISABLE_LOCAL_KEY=1 and leave GEMINI_API_KEY empty before restarting. The setup is for a trusted local installation. Other signed-in users on a shared server can consume the same project quota. Never put a key in frontend files or chat.

All backend settings live in backend/.env or process variables. Never commit secrets. The SQLite default uses a random signing key on each startup and therefore requires a fresh login after restart.

|Variable|Purpose|
|---|---|
|DATABASE_URL|Defaults to sqlite:///trips.db. Set a mysql+pymysql URL for MySQL 8.|
|JWT_SECRET|Generate a unique random secret of at least 32 bytes. Required for MySQL.|
|GEMINI_API_KEY, GEMINI_MODEL|Set both to enable Gemini sight suggestions. Select an available model with structured output and tool calling from the [official model catalog](https://ai.google.dev/gemini-api/docs/models). Confirm free quota and billing settings first.|
|LIVE_DATA|Set true to request Open-Meteo weather during planning and refresh.|
|CONTACT_EMAIL|Contact for the identifying Nominatim request header. Searches disabled if absent.|
|VITE_API_URL|Frontend only. Defaults to /api. Never store secrets in Vite settings.|

With Gemini disabled the application executes the real LangGraph graph with a **demo catalog and deterministic rules**. With Gemini enabled, destination, interests and pace are sent to Gemini for suggestions. The companion sends the question only when the user selects Gemini routing. Avoid entering personal identifiers. Map tiles, selected search terms, confirmed routing coordinates and currency queries go to their respective providers when used. Review [Nominatim usage](https://operations.osmfoundation.org/policies/nominatim/) and [OSM tiles](https://operations.osmfoundation.org/policies/tiles/) before hosting.

## MySQL 8
Use the modern client on this machine. Authenticate interactively as an administrator to create an empty database and a dedicated account. Run only on a server you control.

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe' -u root -p
```
```sql
CREATE DATABASE beyond_miles CHARACTER SET utf8mb4;
CREATE USER 'beyond_miles'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL PRIVILEGES ON beyond_miles.* TO 'beyond_miles'@'localhost';
```
Store the generated password securely. Set DATABASE_URL=mysql+pymysql://beyond_miles:URL_ENCODED_PASSWORD@localhost:3306/beyond_miles?charset=utf8mb4 and JWT_SECRET in backend/.env. Generate a signing value privately with `.\.venv\Scripts\python.exe -c "import secrets;print(secrets.token_urlsafe(48))"` from backend. Apply migrations using the startup instructions. Switching databases does not transfer local demo data. Use separate migration and least-privileged runtime accounts for hosting.

## Project map
```text
backend/
  app.py             FastAPI entry point and health
  auth.py            Argon2, JWT sessions, throttling, profiles
  schema.py          Pydantic requests and activity validation
  db.py              SQLAlchemy models and engine
  routes.py          protected endpoints, graph execution and snapshots
  agents.py          planning rules, model tools and calculations
  workflow.py        LangGraph coordination and correction
  providers.py       bounded HTTP clients and cache
  reports.py         ReportLab PDF exports
  alembic.ini, alembic/versions/   schema migrations
  test_api.py, test_core.py, requirements.txt, .env.example
frontend/
  index.html, vite.config.js, package.json, package-lock.json, .env.example
  public/coast.svg   original local illustration
  src/main.jsx       routes, account, discovery, dashboard and wizard
  src/Trip.jsx       trip workspace and approval flow
  src/Budget.jsx, src/MapView.jsx   charts and Leaflet
  src/service.js, src/rules.js, src/rules.test.js, src/style.css
  smoke.mjs          isolated Edge test
docs/                design, API, schema, workflow, delivery and interview notes
```
## Verify
```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
.\.venv\Scripts\alembic.exe check
Set-Location ..\frontend
npm.cmd test
npm.cmd run build
node smoke.mjs
```
The browser test uses installed Edge, ports 8101 and 5181, a separate temporary database and demo mode. It requires local socket access. Capture real screenshots with Windows Snipping Tool after following [the walkthrough](docs/INTERVIEW_GUIDE.md). Exclude account information.

## Architecture and release
React 19, Vite 8, Tailwind 4, React Router, Axios, Motion, Lucide, Recharts and Leaflet connect to FastAPI, Pydantic, SQLAlchemy, Alembic, HTTPX, LangGraph, Google GenAI and ReportLab. See [architecture](docs/ARCHITECTURE.md), [agent graph](docs/AGENT_WORKFLOW.md), [schema](docs/DATABASE_SCHEMA.md), [endpoints](docs/API_DOCUMENTATION.md) and [test record](docs/DEVELOPMENT_PROGRESS.md).

For staging use the [deployment guide](docs/DEPLOYMENT.md). No accounts, purchases, public repository or deployment are required for the demo.

## Limits and next work
- The curated catalog has seven example destinations. Prices, fixed currency factors, airport transfers and travel blocks are samples. Confirm transport feasibility, hours, accessibility, allergens and entry rules externally. There are no reservations or emergency-number claims.
- Specialist nodes mostly use deterministic functions. Model suggestions and tool selection are optional. The UI polls stored events. A fast run may already be complete at first render.
- Routing is user-driven per day. Search results can be ambiguous. Updated weather does not automatically overwrite saved plans. Request a rain alternative in Companion.
- The budget chart uses the initial sample allocation. Manual stop costs do not recalculate the estimate. Activity amounts of zero can indicate unpriced stops. Journal is text-only. PDF font coverage is limited.
- SQLite is for development. MySQL, Gemini and OSRM need live verification. Before scaling, add durable workers, distributed throttling, observability, pagination, comprehensive accessibility testing and trained review of privacy controls. Further work includes editable quote-based budgets, document upload safety, verified destination content and schedule-aware provider integrations.

