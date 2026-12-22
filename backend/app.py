from fastapi import FastAPI
from db import engine

from contextlib import asynccontextmanager, suppress
import asyncio
from autopilot import worker


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(worker())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title="Beyond Miles", lifespan=lifespan)


@app.get("/health")
def health():
    with engine.connect() as c:
        c.exec_driver_sql("SELECT 1")
    return {"database": engine.dialect.name, "ok": True}


from auth import router

app.include_router(router)
import routes

app.include_router(routes.router)
