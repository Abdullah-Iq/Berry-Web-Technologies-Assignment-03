import { useEffect, useState } from "react";
import { api } from "../../config/api";

/** Chat files are private: the server checks who is asking, then returns a link that soon expires. */
export function Attachment({ file }) {
  const [state, setState] = useState({});
  useEffect(() => {
    let current = true;
    api.get(`/uploads/${file.id}/url`).then((d) => current && setState({ url: d.url }), () => current && setState({ failed: true }));
    return () => { current = false; };
  }, [file.id]);
  if (state.failed) return <p className="mt-2 text-xs italic">“{file.name}” could not be opened.</p>;
  if (!state.url) return <p className="mt-2 text-xs italic">Loading {file.name}…</p>;
  return (
    <a href={state.url} target="_blank" rel="noreferrer" className="mt-2 block text-sm underline">
      {file.isImage ? <img src={state.url} alt={file.name} className="max-h-64 rounded-xl" /> : `📄 ${file.name}`}
    </a>
  );
}
