from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Input(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        str_max_length=300,
        allow_inf_nan=False,
        extra="forbid",
    )


class Preferences(Input):
    origin: str = Field(min_length=2, max_length=100)
    destination: str = Field(min_length=2, max_length=100)
    start: date
    end: date
    travelers: int = Field(ge=1, le=50)
    group: Literal["Solo", "Couple", "Family", "Friends", "Group"] = "Solo"
    budget: float = Field(gt=0, le=1e9)
    currency: Literal["INR", "USD", "EUR", "GBP"] = "INR"
    transport: Literal["Train", "Flight", "Bus", "Car"] = "Train"
    stay: Literal["Hotel", "Hostel", "Guesthouse", "Homestay", "Resort"] = "Hotel"
    interests: str = "Culture"
    diet: str = ""
    access: str = ""
    special: str = ""
    pace: Literal["Relaxed", "Balanced", "Full"] = "Balanced"
    reserve: int = Field(10, ge=0, le=50)

    @model_validator(mode="after")
    def dates(self):
        if not 1 <= (self.end - self.start).days <= 29:
            raise ValueError("Choose 2 to 30 days")
        if self.origin.lower() == self.destination.lower():
            raise ValueError("Choose a different destination")
        return self


class Activity(Input):
    day: int = Field(ge=1, le=30)
    time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    minutes: int = Field(ge=1, le=1440)
    title: str = Field(min_length=1)
    done: bool = False
    outdoor: bool = False
    cost: float = Field(0, ge=0, le=1e9)


class Change(Input):
    revision: int
    activities: list[Activity] = Field(max_length=500)
    reason: str = Field(min_length=1)


class Money(Input):
    category: Literal["Transport", "Stay", "Meals", "Activities", "Local", "Other"]
    amount: float = Field(gt=0, le=1e9, multiple_of=0.01)
    date: date
    note: str = ""


class Check(Input):
    label: str = Field(min_length=1)
    done: bool = False


class Request(Input):
    use_ai: bool = False
    question: str = Field(min_length=2)
    day: int = Field(1, ge=1, le=30)


class Journal(BaseModel):
    notes: str = Field(max_length=4000)
