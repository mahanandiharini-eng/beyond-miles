import { test, expect } from "vitest";
import { validate } from "./rules";
const p = {
  origin: "Delhi",
  destination: "Jaipur",
  start: "2027-02-10",
  end: "2027-02-13",
  budget: 3000,
  travelers: 1,
};
test("valid input", () => expect(validate(p)).toBe(""));
test("invalid preferences", () => {
  for (const changes of [
    { end: p.start },
    { origin: "Jaipur" },
    { budget: -1 },
    { travelers: 0 },
  ])
    expect(validate({ ...p, ...changes })).toBeTruthy();
});
