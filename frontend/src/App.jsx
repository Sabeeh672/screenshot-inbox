import { useEffect, useState } from "react";
import CardList from "./CardList.jsx";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const field = "w-full rounded-lg border border-slate-300 bg-white p-2.5 focus:outline-2 focus:outline-ink";

async function request(path, options) {
  const res = await fetch(API + path, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "Kuch ghalat ho gaya");
  }
  return data;
}

export default function App() {
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(0);

  async function analyze(file) {
    if (!file) return;
    setLoading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      setDraft(await request("/analyze", { method: "POST", body }));
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  useEffect(() => {
    const onPaste = (e) => analyze(e.clipboardData.files[0]);
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  async function save() {
    setError("");
    try {
      await request("/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          due_date: draft.due_date || null,
          total_amount: draft.total_amount === "" ? null : draft.total_amount,
        }),
      });
      setDraft(null);
      setSaved((n) => n + 1);
    } catch (e) {
      setError(e.message);
    }
  }

  const edit = (key, value) => setDraft({ ...draft, [key]: value });

  const pick = (e) => {
    analyze(e.target.files[0]);
    e.target.value = "";
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-8">
        <h1 className="font-display text-4xl sm:text-5xl">Screenshot Inbox</h1>
      </header>

      <div className="grid items-start gap-8 md:grid-cols-[340px_1fr]">
        <aside className="space-y-3">
          <label
            className="block cursor-pointer rounded-2xl bg-ink p-8 text-center text-white focus-within:ring-4 focus-within:ring-marker"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              analyze(e.dataTransfer.files[0]);
            }}
          >
            <span className="font-display block text-2xl">
              {loading ? "Analyzing..." : "Add screenshot"}
            </span>
            <span className="mt-2 block text-sm text-slate-300">
              Drop or Paste (Ctrl + V)
            </span>
            <input type="file" accept="image/*" className="sr-only" onChange={pick} />
          </label>

          <label className="block cursor-pointer rounded-xl bg-marker p-3 text-center font-semibold md:hidden">
            Image
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-red-100 p-3 text-red-800">{error}</p>
          )}

          {draft && (
            <div className="space-y-2 rounded-2xl border-2 border-marker bg-white p-4">
              <h2 className="font-semibold">Check and Save ({draft.category})</h2>
              <input aria-label="Title" className={field} value={draft.title} onChange={(e) => edit("title", e.target.value)} />
              <input aria-label="Due date" type="date" className={field} value={draft.due_date || ""} onChange={(e) => edit("due_date", e.target.value)} />
              <input aria-label="Amount" type="number" placeholder="Amount" className={field} value={draft.total_amount ?? ""} onChange={(e) => edit("total_amount", e.target.value)} />
              <textarea aria-label="Checklist" placeholder="Checklist" rows="4" className={field} value={draft.checklist.join("\n")} onChange={(e) => edit("checklist", e.target.value.split("\n"))} />
              <div className="flex gap-2">
                <button className="flex-1 rounded-lg bg-marker p-2.5 font-semibold" onClick={save}>
                  Save card
                </button>
                <button className="rounded-lg px-4 text-slate-600" onClick={() => setDraft(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </aside>

        <CardList refresh={saved} />
      </div>
    </div>
  );
}