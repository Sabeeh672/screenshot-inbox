import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const TYPES = ["all", "bill", "event", "recipe", "shopping", "other"];
const COLORS = {
  bill: "bg-rose-200", event: "bg-violet-200", recipe: "bg-emerald-200",
  shopping: "bg-sky-200", other: "bg-slate-200",
};

function downloadIcs(card) {
  const day = card.due_date.replaceAll("-", "");
  const title = card.title.replace(/[\\,;]/g, "\\$&").replace(/\r?\n/g, " ");
  const text = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ScreenshotInbox//EN",
    "BEGIN:VEVENT", `UID:${card.id}`, `DTSTAMP:${day}T000000Z`,
    `DTSTART;VALUE=DATE:${day}`, `SUMMARY:${title}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  link.download = "reminder.ics";
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function CardList({ refresh }) {
  const [cards, setCards] = useState([]);
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API}/cards`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setCards)
      .catch(() => setError("Cards load nahi hue"));
  }, [refresh]);

  async function toggle(card) {
    const res = await fetch(`${API}/cards/${card.id}?done=${!card.done}`, { method: "PATCH" });
    if (!res.ok) return setError("Update nahi hua");
    const updated = await res.json();
    setCards((old) => old.map((c) => (c.id === updated.id ? updated : c)));
  }

  const shown = cards.filter(
    (c) =>
      (type === "all" || c.category === type) &&
      c.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="space-y-4">
      <input aria-label="Search" className="w-full rounded-lg border border-slate-300 bg-white p-2.5" placeholder="Search cards" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <button key={t} onClick={() => setType(t)} className={`rounded-full px-4 py-1.5 text-sm capitalize ${type === t ? "bg-ink text-white" : "bg-white"}`}>
            {t}
          </button>
        ))}
      </div>

      {error && <p className="text-red-700">{error}</p>}
      {shown.length === 0 && <p className="py-10 text-center text-slate-500">Koi card nahi. Screenshot add karein.</p>}

      {shown.map((c) => {
        const date = c.due_date && new Date(c.due_date + "T00:00");
        return (
          <article key={c.id} className={`flex overflow-hidden rounded-2xl bg-white ${c.done ? "opacity-50" : ""}`}>
            <div className={`flex w-24 shrink-0 flex-col items-center justify-center p-3 ${COLORS[c.category]}`}>
              {date ? (
                <>
                  <span className="font-display text-3xl">{date.getDate()}</span>
                  <span className="text-sm">{date.toLocaleString("en", { month: "short", year: "2-digit" })}</span>
                </>
              ) : (
                <span className="text-sm capitalize">{c.category}</span>
              )}
            </div>
            <div className="min-w-0 flex-1 p-4">
              <label className="flex items-start gap-2 font-semibold">
                <input type="checkbox" className="mt-1 size-4 accent-ink" checked={c.done} onChange={() => toggle(c)} />
                <span className={c.done ? "line-through" : ""}>{c.title}</span>
              </label>
              {c.total_amount != null && (
                <p className="font-display mt-1 text-2xl">{c.currency} {c.total_amount.toLocaleString()}</p>
              )}
              <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                {c.checklist.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
              {date && (
                <button className="mt-2 text-sm font-semibold underline" onClick={() => downloadIcs(c)}>
                  Add to calendar
                </button>
              )}
            </div>
          </article>
        );
      })}
    </main>
  );
}