import jwt, time
from collections import defaultdict
from threading import Lock
from fastapi import Depends, HTTPException, APIRouter
from fastapi.security import HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy import select
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from pydantic import BaseModel, Field
from db import User, Session, secret

router = APIRouter()
ph = PasswordHasher()


def session():
    with Session() as s:
        yield s


def current(token=Depends(HTTPBearer()), s=Depends(session)):
    try:
        data = jwt.decode(token.credentials, secret, algorithms=["HS256"])
        u = s.get(User, data["uid"])
        if u and u.generation == data["g"]:
            return u
    except jwt.InvalidTokenError:
        pass
    raise HTTPException(401, "Sign in again")


class Login(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=128)


class Profile(BaseModel):
    name: str = Field("", max_length=80)
    preferences: str = Field("", max_length=500)
    favorites: list[str] = Field(default_factory=list, max_length=50)


limits = defaultdict(list)
lock = Lock()


def limit(key, n=10):
    with lock:
        t = time.monotonic()
        limits[key] = [x for x in limits[key] if t - x < 60]
        if len(limits[key]) >= n:
            raise HTTPException(429, "Try again in a minute")
        limits[key].append(t)


@router.post("/auth/{action}")
def login(action: str, p: Login, s=Depends(session)):
    email = p.email.lower()
    limit(email)
    if action == "register":
        u = User(email=email, password=ph.hash(p.password))
        s.add(u)
        try:
            s.commit()
        except IntegrityError:
            raise HTTPException(409, "Email already registered")
    elif action == "login":
        u = s.scalar(select(User).filter_by(email=email))
        try:
            if not u or not ph.verify(u.password, p.password):
                raise HTTPException(401, "Invalid credentials")
        except VerifyMismatchError:
            raise HTTPException(401, "Invalid credentials")
    else:
        raise HTTPException(404)
    return {
        "token": jwt.encode(
            {"uid": u.id, "g": u.generation, "exp": int(time.time()) + 28800},
            secret,
            algorithm="HS256",
        )
    }


@router.get("/me")
def me(u=Depends(current)):
    return {**u.profile, "email": u.email}


@router.put("/me")
def update(p: Profile, u=Depends(current), s=Depends(session)):
    u.profile = p.model_dump()
    s.commit()
    return me(u)


@router.post("/logout")
def logout(u=Depends(current), s=Depends(session)):
    u.generation += 1
    s.commit()


@router.delete("/me")
def delete(u=Depends(current), s=Depends(session)):
    s.delete(u)
    s.commit()
