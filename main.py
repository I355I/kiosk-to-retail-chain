import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, ConfigDict, Field

from game import SPECIAL, history, initialize, play, snapshot, transaction

ROOT = Path(__file__).parent
DATABASE = os.getenv("GAME_DB", str(ROOT / "game.db"))
templates = Jinja2Templates(directory=ROOT / "templates")


@asynccontextmanager
async def lifespan(app):
    initialize(DATABASE)
    yield


app = FastAPI(lifespan=lifespan)
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


class Command(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    action: str
    shop: int = Field(default=1, ge=1, le=3)
    product: int = Field(default=0, ge=0, le=SPECIAL)
    qty: int = Field(default=1, ge=1, le=1000000)
    threshold: int | None = None


@app.get("/")
def index(request: Request):
    return templates.TemplateResponse(request=request, name="index.html")


@app.post("/play")
def command(cmd: Command):
    try:
        with transaction(DATABASE) as db:
            return {"message": play(db, **cmd.model_dump())}
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


@app.get("/state")
def state(shop: int = Query(1, ge=1, le=3)):
    with transaction(DATABASE, False) as db:
        try:
            return snapshot(db, shop)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc


@app.get("/history")
def report(start: int = Query(1, ge=1, le=10**9), end: int = Query(10**9, ge=1, le=10**9),
           shop: int = Query(0, ge=0, le=3), kind: str = "", search: str = "",
           page: int = Query(1, ge=1, le=10**9)):
    with transaction(DATABASE, False) as db:
        try:
            return history(db, start, end, shop, kind, search, page)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc


@app.get("/events")
def events(shop: int = Query(1, ge=1, le=3), page: int = Query(1, ge=1, le=10**9)):
    with transaction(DATABASE, False) as db:
        return list(map(dict, db.execute(
            "SELECT * FROM events WHERE shop=? ORDER BY id DESC LIMIT 21 OFFSET ?",
            (shop, (page-1)*20))))
