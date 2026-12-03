export const MAX_DAYS = 21;
export const dayCount = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
export function tripError(t) {
  const days = dayCount(t.start, t.end);
  if (!(days >= 1)) return "Choose an end date on or after the start date.";
  if (days > MAX_DAYS) return `Keep the trip to ${MAX_DAYS} days or fewer.`;
  if (!(Number.isInteger(+t.travelers) && t.travelers >= 1 && t.travelers <= 30)) return "Enter 1 to 30 travellers.";
  if ([t.budget, t.stay, t.food, t.transport, t.tickets].some((n) => !(+n >= 0))) return "Costs cannot be negative.";
  if (!t.places.length) return "Pick at least one place.";
  return "";
}
export function buildPlan(t) {
  const days = dayCount(t.start, t.end), people = +t.travelers;
  const costs = {
    Stay: (days - 1) * Math.ceil(people / 2) * t.stay,
    Food: days * people * t.food,
    Transport: days * t.transport,
    Tickets: days * people * t.tickets,
  };
  const total = Object.values(costs).reduce((a, b) => a + b, 0);
  const queue = [...t.places];
  const itinerary = Array.from({ length: days }, (_, i) => {
    const place = queue.shift();
    const d = {
      date: new Date(Date.parse(t.start) + i * 864e5).toISOString().slice(0, 10),
      morning: place ? `Travel to ${place}` : "Free morning",
      afternoon: place ? `Explore ${place}` : "Revisit a favourite or rest",
      evening: "Local food and an easy evening",
    };
    if (i === days - 1 && days > 1) d.evening = "Pack up and head home";
    return d;
  });
  return { itinerary, costs, total, left: t.budget - total, unplaced: queue };
}
export const rupees = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
