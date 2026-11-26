import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import agent, engines, jobs, predict

app = FastAPI(title="Nox API", version="0.2.0")

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "NOX_ALLOWED_ORIGINS",
        "http://127.0.0.1:3000,http://localhost:3000",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(jobs.router)
app.include_router(predict.router)
if os.getenv("NOX_ENABLE_CHROMATOGRAPHY", "1").lower() not in ("0", "false", "no"):
    from api.routes import chromatography

    app.include_router(chromatography.router)
app.include_router(agent.router)
app.include_router(engines.router)
if os.getenv("NOX_ENABLE_LIBRARY", "1").lower() not in ("0", "false", "no"):
    from api.routes import library

    app.include_router(library.router)
