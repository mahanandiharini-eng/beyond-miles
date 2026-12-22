export function validate(p) {
  if (
    !p.origin.trim() ||
    !p.destination.trim() ||
    p.origin.trim().toLowerCase() === p.destination.trim().toLowerCase()
  )
    return "Choose two distinct places";
  const span = (Date.parse(p.end) - Date.parse(p.start)) / 86400000;
  if (!(span >= 1 && span <= 29)) return "Choose a trip of 2–30 days";
  if (!(p.budget > 0 && p.travelers >= 1 && p.travelers <= 50))
    return "Check budget and traveler count";
  return "";
}
