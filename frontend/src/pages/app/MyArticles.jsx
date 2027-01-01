import { collection, deleteDoc, doc, orderBy, query, where } from "firebase/firestore";
import { Link } from "react-router-dom";
import { Button, buttonClass, Empty, PageHeader, Spinner, Status } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";
import { formatDate } from "../../utils/format";

export function MyArticles() {
  const { uid } = useAuth().profile;
  const { data, loading, error } = useLive(() => query(collection(db, "articles"), where("authorId", "==", uid), orderBy("createdAt", "desc")), [uid]);
  const [run, busy] = useAction();
  return (
    <>
      <PageHeader title="My articles" action={<Link to="/app/articles/new" className={buttonClass()}>Write an article</Link>}>Share free lessons to show students how you teach.</PageHeader>
      {loading ? <Spinner /> : error ? <Empty title="Articles could not be loaded">Please refresh the page.</Empty> : !data?.length ? <Empty title="You have not written anything yet" /> : (
        <ul className="space-y-3">{data.map((a) => (
          <li key={a.id} className="card flex flex-wrap items-center justify-between gap-4">
            <div><p className="font-bold">{a.title}</p><p className="mt-1 flex items-center gap-2 text-sm text-slate-500">{formatDate(a.createdAt)} <Status value={a.status} /></p></div>
            <div className="flex gap-2"><Link to={`/app/articles/${a.id}`} className={buttonClass("outline", true)}>Edit</Link>
              {a.status === "published" && <Link to={`/articles/${a.id}`} className={buttonClass("outline", true)}>View</Link>}
              <Button variant="danger" small disabled={busy} onClick={() => window.confirm(`Delete “${a.title}”?`) && run(() => deleteDoc(doc(db, "articles", a.id)), "Article deleted.")}>Delete</Button></div>
          </li>))}
        </ul>
      )}
    </>
  );
}
