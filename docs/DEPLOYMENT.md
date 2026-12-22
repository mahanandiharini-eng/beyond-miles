# Staging checklist

1. Use a private MySQL 8 database with encrypted connections, backups, separate migration and runtime users and a tested restore procedure. Keep credentials in hosting secrets. See the root README for local SQL.
2. In a Python 3.12 environment install backend/requirements.txt. Set DATABASE_URL and JWT_SECRET. Apply alembic upgrade head once from backend before starting traffic.
3. Run `python -m uvicorn app:app --host 127.0.0.1 --port 8000` behind an HTTPS reverse proxy. Use one process until the queue, throttles and provider limits are shared.
4. In frontend run `npm ci` and `npm run build` with VITE_API_URL=/api. Serve dist as static assets. Route browser deep links back to index.html. Proxy /api/ to the backend with the prefix stripped. See nginx.location.conf for an example inside an existing TLS server block.
5. Keep Gemini variables unset until model access, usage limits and provider data handling have been approved. Review map attribution, tile traffic and geocoder terms. Use a dedicated provider for production traffic.
6. Verify /api/health, account isolation, revision conflicts, PDF output and API timeouts in staging. Restrict interactive docs on public hosts. Add request limits, log redaction, monitoring, HTTPS security headers and a verified privacy and deletion process before launch.
7. Preserve the previous static release and database backup. Stop writes before a rollback that changes schema. Test recovery in staging.

No deployment, public repository, provider accounts or paid services were created.

