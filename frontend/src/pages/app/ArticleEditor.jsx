import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RichEditor } from "../../components/RichEditor";
import { Button, Empty, Field, Input, PageHeader, Select, Spinner } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useAction } from "../../hooks/useAction";
import { useCategories } from "../../hooks/useCategories";

export function ArticleEditor() {
  const { id } = useParams();
  const isNew = id === "new";
  const { profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(isNew ? { title: "", html: "", categoryId: "" } : null);
  const [missing, setMissing] = useState(false);
  const { categories, options } = useCategories();
  const [run, busy] = useAction();
  useEffect(() => {
    if (isNew) return;
    getDoc(doc(db, "articles", id)).then(
      (s) => (s.exists() ? setForm({ title: s.get("title"), html: s.get("html"), categoryId: s.get("categoryId") }) : setMissing(true)), () => setMissing(true));
  }, [id, isNew]);
  if (missing) return <Empty title="Article not found" />;
  if (!form) return <Spinner />;
  const save = (e) => {
    e.preventDefault();
    const status = e.nativeEvent.submitter?.value || "draft";
    if (!form.categoryId) return toast("Choose a subject.", "error");
    if (!form.html) return toast("Write something first.", "error");
    const fields = { ...form, title: form.title.trim(), status, categoryName: categories.find((c) => c.id === form.categoryId)?.name || "", updatedAt: serverTimestamp() };
    run(async () => {
      if (isNew) await addDoc(collection(db, "articles"), { ...fields, authorId: profile.uid, authorName: profile.displayName, createdAt: serverTimestamp() });
      else await updateDoc(doc(db, "articles", id), fields);
      navigate("/app/articles");
    }, status === "published" ? "Article published." : "Draft saved.");
  };
  return (
    <>
      <PageHeader title={isNew ? "Write an article" : "Edit article"} />
      <form onSubmit={save} className="card space-y-5">
        <Field label="Title"><Input required minLength={5} maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Subject" as="div"><Select aria-label="Subject" options={options} value={form.categoryId} onChange={(categoryId) => setForm({ ...form, categoryId })} /></Field>
        <Field label="Content" as="div"><RichEditor initialValue={form.html} onChange={(html) => setForm((f) => ({ ...f, html }))} /></Field>
        <div className="flex gap-3"><Button type="submit" value="published" busy={busy}>Publish</Button><Button type="submit" value="draft" variant="outline" busy={busy}>Save as draft</Button></div>
      </form>
    </>
  );
}
