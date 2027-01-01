import { collection, doc, getDocs, limit, orderBy, query, startAfter, where } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ReportButton } from "../../components/ReportButton";
import { RichText } from "../../components/RichText";
import { Badge, Button, Empty, PageHeader, Select, Spinner } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAction } from "../../hooks/useAction";
import { useCategories } from "../../hooks/useCategories";
import { useLive } from "../../hooks/useLive";
import { formatDate } from "../../utils/format";

const PAGE = 6;
export function Articles() {
  const [category, setCategory] = useState("");
  const [items, setItems] = useState(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const cursor = useRef(null);
  const latest = useRef(0);
  const { options } = useCategories();
  const [run, busy] = useAction();

  // where() + orderBy() + startAfter() + limit(): only one page is read at a time.
  const load = async (first) => {
    const request = ++latest.current;
    const snap = await getDocs(query(
      collection(db, "articles"), where("status", "==", "published"), ...(category ? [where("categoryId", "==", category)] : []),
      orderBy("createdAt", "desc"), ...(first || !cursor.current ? [] : [startAfter(cursor.current)]), limit(PAGE),
    ));
    if (request !== latest.current) return;
    cursor.current = snap.docs.at(-1) || null;
    setMore(snap.size === PAGE);
    setItems((old) => [...(first ? [] : old), ...snap.docs.map((d) => ({ id: d.id, ...d.data() }))]);
  };
  useEffect(() => {
    setItems(null);
    setFailed(false);
    run(() => load(true)).then((ok) => ok || setFailed(true));
  }, [category]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHeader title="Learn for free" action={<div className="w-56"><Select aria-label="Subject" isClearable placeholder="All subjects" options={options} value={category} onChange={setCategory} /></div>}>Short lessons and advice written by Berry tutors.</PageHeader>
      {failed ? <Empty title="Articles could not be loaded">Please refresh the page.</Empty> : !items ? <Spinner /> : items.length === 0 ? <Empty title="No articles here yet">Try another subject.</Empty> : (
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {items.map((a) => (
            <li key={a.id} className="py-5"><Badge tone="violet">{a.categoryName}</Badge>
              <h2 className="mt-2 text-xl font-bold"><Link to={`/articles/${a.id}`} className="hover:text-rose-600">{a.title}</Link></h2>
              <p className="mt-1 text-sm text-slate-500">{a.authorName}, {formatDate(a.createdAt)}</p></li>
          ))}
        </ul>
      )}
      {more && <div className="mt-6 text-center"><Button variant="outline" busy={busy} onClick={() => run(() => load(false))}>Load more</Button></div>}
    </div>
  );
}

export function ArticleDetail() {
  const { id } = useParams();
  const { data: a, loading } = useLive(() => doc(db, "articles", id), [id]);
  if (loading) return <Spinner />;
  if (!a) return <div className="mx-auto max-w-xl px-4 py-20"><Empty title="This article is not available" action={<Link to="/articles" className="font-bold text-rose-700">See all articles</Link>} /></div>;
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Badge tone="violet">{a.categoryName}</Badge>
      <h1 className="mt-4 text-4xl font-black">{a.title}</h1>
      <p className="mt-3 flex items-center gap-3 text-sm text-slate-500">{a.authorName}, {formatDate(a.createdAt)} <ReportButton targetType="article" targetId={a.id} targetName={a.title} /></p>
      <div className="mt-8 text-lg"><RichText html={a.html} /></div>
    </article>
  );
}
