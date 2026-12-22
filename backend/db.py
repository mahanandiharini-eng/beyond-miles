import os, secrets
from datetime import datetime, timezone
from dotenv import load_dotenv
from sqlalchemy import create_engine, ForeignKey, JSON, String, DateTime, event
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    mapped_column,
    relationship,
    sessionmaker,
)

load_dotenv(".env")
url = os.getenv("DATABASE_URL", "sqlite:///trips.db")
secret = os.getenv("JWT_SECRET") or secrets.token_hex(32)
if len(secret) < 32 or (not url.startswith("sqlite") and not os.getenv("JWT_SECRET")):
    raise RuntimeError("Configure a strong JWT_SECRET")
engine = create_engine(url, pool_pre_ping=True)
if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def fk(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


Session = sessionmaker(engine, expire_on_commit=False)


def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    id: Mapped[int] = mapped_column(primary_key=True)
    created: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


class User(Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password: Mapped[str] = mapped_column(String(255))
    generation: Mapped[int] = mapped_column(default=0)
    profile: Mapped[dict] = mapped_column(JSON, default=dict)
    trips: Mapped[list["Trip"]] = relationship(passive_deletes=True)


class Trip(Base):
    __tablename__ = "trips"
    owner: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    prefs: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(32), default="draft")
    notes: Mapped[str] = mapped_column(String(4000), default="")
    revision: Mapped[int] = mapped_column(default=1, nullable=False)
    __mapper_args__ = {"version_id_col": revision}


class Child(Base):
    __abstract__ = True
    trip: Mapped[int] = mapped_column(
        ForeignKey("trips.id", ondelete="CASCADE"), index=True
    )
    data: Mapped[dict] = mapped_column(JSON)


class Version(Child):
    __tablename__ = "itinerary_versions"
    days: Mapped[list["Day"]] = relationship(
        order_by="Day.number", lazy="selectin", cascade="all, delete-orphan"
    )

    def __init__(self, trip, data):
        self.trip = trip
        self.data = {"reason": data["reason"]}
        grouped = {}
        for activity in data["activities"]:
            number = activity["day"]
            if number not in grouped:
                grouped[number] = Day(number=number)
            grouped[number].activities.append(
                Stop(**{k: v for k, v in activity.items() if k != "day"})
            )
        self.days = list(grouped.values())

    def snapshot(self):
        if "activities" in self.data:
            return self.data
        return {
            **self.data,
            "activities": [
                dict(day=day.number, **stop.payload())
                for day in self.days
                for stop in day.activities
            ],
        }


from sqlalchemy import UniqueConstraint, Numeric


class Day(Base):
    __tablename__ = "itinerary_days"
    __table_args__ = (UniqueConstraint("version", "number"),)
    version: Mapped[int] = mapped_column(
        ForeignKey("itinerary_versions.id", ondelete="CASCADE")
    )
    number: Mapped[int]
    activities: Mapped[list["Stop"]] = relationship(
        order_by="Stop.time", lazy="selectin", cascade="all, delete-orphan"
    )


class Stop(Base):
    __tablename__ = "activities"
    __table_args__ = (UniqueConstraint("day_id", "time"),)
    day_id: Mapped[int] = mapped_column(
        ForeignKey("itinerary_days.id", ondelete="CASCADE")
    )
    time: Mapped[str] = mapped_column(String(5))
    title: Mapped[str] = mapped_column(String(300))
    minutes: Mapped[int]
    cost: Mapped[float] = mapped_column(Numeric(14, 2))
    outdoor: Mapped[bool]
    done: Mapped[bool]

    def payload(self):
        return dict(
            title=self.title,
            time=self.time,
            minutes=self.minutes,
            cost=float(self.cost),
            outdoor=self.outdoor,
            done=self.done,
        )


class Run(Child):
    __tablename__ = "agent_events"


class Expense(Child):
    __tablename__ = "expenses"


class Item(Child):
    __tablename__ = "preparation"


class Watch(Base):
    __tablename__ = "trip_automations"
    trip: Mapped[int] = mapped_column(
        ForeignKey("trips.id", ondelete="CASCADE"), unique=True
    )
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
    state: Mapped[dict] = mapped_column(JSON, default=dict)
    enabled: Mapped[bool] = mapped_column(default=True, index=True)
    revision: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": revision}
