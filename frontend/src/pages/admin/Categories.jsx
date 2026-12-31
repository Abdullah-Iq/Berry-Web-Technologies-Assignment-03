import { useState } from "react";
import { Button, Field, Input, PageHeader } from "../../components/ui";
import { api } from "../../config/api";
import { useAction } from "../../hooks/useAction";
import { useCategories } from "../../hooks/useCategories";

const blank = { name: "", description: "", icon: "📘" };
export function Categories() {
  const { categories } = useCategories();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [run, busy] = useAction();
  const reset = () => { setForm(blank); setEditing(null); };
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => (editing ? api.put(`/admin/categories/${editing}`, form) : api.post("/admin/categories", form)), "Category saved.")) reset();
  };
  return (
    <>
      <PageHeader title="Categories" />
      <form onSubmit={submit} className="card grid items-end gap-4 sm:grid-cols-[80px_1fr_2fr_auto]">
        <Field label="Icon"><Input name="icon" maxLength={8} value={form.icon} onChange={set} /></Field>
        <Field label="Name"><Input name="name" required minLength={2} maxLength={50} value={form.name} onChange={set} /></Field>
        <Field label="Description"><Input name="description" maxLength={200} value={form.description} onChange={set} /></Field>
        <div className="flex gap-2"><Button type="submit" busy={busy}>{editing ? "Save" : "Add"}</Button>{editing && <Button variant="ghost" onClick={reset}>Cancel</Button>}</div>
      </form>
      <ul className="mt-6 space-y-3">{categories.map((c) => (
        <li key={c.id} className="card flex items-center justify-between gap-4"><div><b>{c.icon} {c.name}</b><p className="text-sm text-slate-500">{c.description}</p></div>
          <div className="flex gap-2"><Button variant="outline" small onClick={() => { setEditing(c.id); setForm({ name: c.name, description: c.description, icon: c.icon }); }}>Edit</Button>
            <Button variant="danger" small disabled={busy} onClick={() => window.confirm(`Delete ${c.name}?`) && run(() => api.delete(`/admin/categories/${c.id}`), "Category deleted.")}>Delete</Button></div>
        </li>))}
      </ul>
    </>
  );
}
