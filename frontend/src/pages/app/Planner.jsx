import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import { Badge, Button, Empty, Field, Input, PageHeader, Select, Spinner, Textarea } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";

const blank = { title: "", description: "", priority: "Normal" };
const TONES = { High: "rose", Normal: "slate", Low: "green" };

/** Berry's original Workspace, now saved in Firestore so it follows the user to every device. */
export function Planner() {
  const { uid } = useAuth().profile;
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [run, busy] = useAction();
  const { data, loading, error } = useLive(() => query(collection(db, "tasks"), where("userId", "==", uid), orderBy("createdAt", "desc"), limit(200)), [uid]);
  const reset = () => { setForm(blank); setEditing(null); };
  const submit = async (e) => {
    e.preventDefault();
    const fields = { ...form, title: form.title.trim(), description: form.description.trim() };
    const ok = await run(() => (editing ? updateDoc(doc(db, "tasks", editing), fields)
      : addDoc(collection(db, "tasks"), { ...fields, done: false, userId: uid, createdAt: serverTimestamp() })), editing ? "Task updated." : "Task added.");
    if (ok) reset();
  };
  const tasks = (data || []).filter((t) => `${t.title} ${t.description}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <PageHeader title="Study planner">Keep track of homework and revision between lessons.</PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
        <form onSubmit={submit} className="card space-y-4">
          <h2 className="font-black">{editing ? "Edit task" : "Add a task"}</h2>
          <Field label="Title"><Input required maxLength={70} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Priority" as="div"><Select aria-label="Priority" isSearchable={false} options={["High", "Normal", "Low"].map((v) => ({ value: v, label: v }))} value={form.priority} onChange={(priority) => setForm({ ...form, priority })} /></Field>
          <Field label="Details"><Textarea rows={3} maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex gap-2"><Button type="submit" busy={busy}>{editing ? "Save changes" : "Add task"}</Button>{editing && <Button variant="ghost" onClick={reset}>Cancel</Button>}</div>
        </form>
        <div>
          <Input aria-label="Search tasks" type="search" placeholder="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="mt-4">
            {loading ? <Spinner /> : error ? <Empty title="Tasks could not be loaded">Please refresh the page.</Empty> : tasks.length === 0 ? <Empty title={search ? "No tasks match" : "Nothing planned yet"} /> : (
              <ul className="space-y-3">{tasks.map((t) => (
                <li key={t.id} className="card flex items-start gap-3">
                  <input type="checkbox" aria-label={`Done: ${t.title}`} checked={t.done} onChange={() => run(() => updateDoc(doc(db, "tasks", t.id), { done: !t.done }))} className="mt-1 h-5 w-5 accent-rose-600" />
                  <div className="min-w-0 flex-1"><p className={`break-words font-bold ${t.done ? "text-slate-500 line-through" : ""}`}>{t.title} <Badge tone={TONES[t.priority]}>{t.priority}</Badge></p>
                    {t.description && <p className="mt-1 break-words text-sm text-slate-500">{t.description}</p>}</div>
                  <Button variant="ghost" small onClick={() => { setEditing(t.id); setForm({ title: t.title, description: t.description, priority: t.priority }); }}>Edit</Button>
                  <Button variant="ghost" small onClick={() => run(async () => { await deleteDoc(doc(db, "tasks", t.id)); if (editing === t.id) reset(); }, "Task deleted.")}>Delete</Button>
                </li>))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
