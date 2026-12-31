import { Canvas, Circle, IText, Line, PencilBrush, Rect, util } from "fabric";
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { db } from "../../config/firebase";
import { useToast } from "../../context/ToastContext";
import { Button } from "../ui";

const WIDTH = 1200, HEIGHT = 700; // both people share one coordinate system, whatever their screen size
const COLORS = ["#0f172a", "#e11d48", "#2563eb", "#059669", "#d97706"];
// Identifies this browser tab, so it can ignore the echo of its own changes.
const TAB = crypto.randomUUID();

/**
 * Real-time whiteboard. Every shape is its own Firestore document, so people can draw at the
 * same time without overwriting each other. If both move the same shape, the last change wins.
 */
export function Whiteboard({ boardId, uid }) {
  const holder = useRef(null);
  const canvas = useRef(null);
  const actions = useRef({});
  const [tool, setTool] = useState("draw");
  const [color, setColor] = useState(COLORS[0]);
  const [live, setLive] = useState(false);
  const toast = useToast();

  useEffect(() => {
    const element = document.createElement("canvas");
    holder.current.append(element);
    // Moving a group stores positions relative to the group, so shapes are moved one at a time.
    const c = new Canvas(element, { width: WIDTH, height: HEIGHT, backgroundColor: "#ffffff", selection: false });
    canvas.current = c;
    const objects = collection(db, "whiteboards", boardId, "objects");
    const fail = (e) => { console.error(e); toast("The last change was not saved.", "error"); };
    const find = (id) => c.getObjects().find((o) => o.boardId === id);
    const data = (o) => ({ json: JSON.stringify(o.toObject()), tab: TAB, updatedBy: uid, updatedAt: serverTimestamp() });
    const versions = new Map(); // newest change seen per shape, because loading a shape is asynchronous
    let closed = false;

    const save = (o) => {
      if (o.boardId) return updateDoc(doc(objects, o.boardId), data(o)).catch(fail);
      const ref = doc(objects);
      o.boardId = ref.id;
      return setDoc(ref, { ...data(o), createdAt: serverTimestamp() }).catch(fail);
    };
    const drop = (id) => {
      const o = find(id);
      if (!o) return;
      if (c.getActiveObject() === o) c.discardActiveObject();
      c.remove(o);
    };
    c.on("path:created", ({ path }) => save(path));
    c.on("object:modified", ({ target }) => save(target));
    c.on("text:editing:exited", ({ target }) => {
      if (target.text.trim()) return save(target);
      c.remove(target);
      if (target.boardId) deleteDoc(doc(objects, target.boardId)).catch(fail);
    });

    const stop = onSnapshot(query(objects, orderBy("createdAt")), async (snap) => {
      const changes = snap.docChanges().map((change) => {
        const version = (versions.get(change.doc.id) || 0) + 1;
        versions.set(change.doc.id, version);
        return { change, version };
      });
      for (const { change, version } of changes) {
        const { id } = change.doc;
        if (change.type === "removed") { drop(id); continue; }
        const remote = change.doc.data();
        if (remote.tab === TAB && find(id)) continue;
        let shape;
        try {
          [shape] = await util.enlivenObjects([JSON.parse(remote.json)]);
        } catch (e) { console.error("Skipped a damaged shape", e); continue; }
        if (closed) return;
        if (versions.get(id) !== version) continue;
        const position = c.getObjects().indexOf(find(id));
        drop(id);
        shape.boardId = id;
        if (position < 0) c.add(shape); else c.insertAt(position, shape);
      }
      c.requestRenderAll();
      setLive(true);
    }, (e) => { console.error(e); setLive(false); toast("The whiteboard lost its connection. Refresh the page.", "error"); });

    const resize = () => {
      const width = holder.current.clientWidth;
      c.setDimensions({ width, height: (width * HEIGHT) / WIDTH });
      c.setZoom(width / WIDTH);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(holder.current);

    const removeSelected = () => {
      const o = c.getActiveObject();
      if (!o || o.isEditing) return;
      drop(o.boardId);
      deleteDoc(doc(objects, o.boardId)).catch(fail);
    };
    actions.current = {
      add(o) { c.add(o); c.setActiveObject(o); save(o); },
      removeSelected,
      async clear() {
        const ids = c.getObjects().map((o) => o.boardId).filter(Boolean);
        for (let i = 0; i < ids.length; i += 400) {
          const batch = writeBatch(db);
          ids.slice(i, i + 400).forEach((id) => batch.delete(doc(objects, id)));
          await batch.commit().catch(fail);
        }
      },
      download() {
        c.discardActiveObject();
        const link = document.createElement("a");
        link.href = c.toDataURL({ format: "png", multiplier: WIDTH / c.width });
        link.download = "berry-whiteboard.png";
        link.click();
      },
    };
    const onKey = (e) => {
      if (["Delete", "Backspace"].includes(e.key) && !e.target.closest("input, textarea, [contenteditable]")) removeSelected();
    };
    window.addEventListener("keydown", onKey);
    return () => { closed = true; stop(); observer.disconnect(); window.removeEventListener("keydown", onKey); c.dispose(); holder.current?.replaceChildren(); };
  }, [boardId, uid, toast]);

  useEffect(() => {
    const c = canvas.current;
    c.isDrawingMode = tool === "draw";
    c.freeDrawingBrush = new PencilBrush(c);
    Object.assign(c.freeDrawingBrush, { color, width: 4 });
  }, [tool, color, boardId]);

  const place = { left: WIDTH / 2, top: HEIGHT / 2, originX: "center", originY: "center" };
  const outline = { ...place, fill: "transparent", stroke: color, strokeWidth: 4 };
  const add = (shape) => { setTool("select"); canvas.current.isDrawingMode = false; actions.current.add(shape); };
  return (
    <div>
      <div role="toolbar" aria-label="Whiteboard tools" className="mb-3 flex flex-wrap items-center gap-2">
        {[["draw", "✏️ Draw"], ["select", "👆 Select"]].map(([t, label]) => <Button key={t} small variant={tool === t ? "dark" : "outline"} aria-pressed={tool === t} onClick={() => setTool(t)}>{label}</Button>)}
        <Button small variant="outline" onClick={() => add(new IText("Double-click to edit", { ...place, fill: color, fontFamily: "sans-serif", fontSize: 32 }))}>Text</Button>
        <Button small variant="outline" onClick={() => add(new Rect({ ...outline, width: 240, height: 150 }))}>Box</Button>
        <Button small variant="outline" onClick={() => add(new Circle({ ...outline, radius: 80 }))}>Circle</Button>
        <Button small variant="outline" onClick={() => add(new Line([0, 0, 260, 0], { ...outline }))}>Line</Button>
        {COLORS.map((v) => <button key={v} type="button" aria-label={`Colour ${v}`} aria-pressed={color === v} onClick={() => setColor(v)} style={{ background: v }} className={`h-7 w-7 rounded-full ${color === v ? "ring-2 ring-slate-900 ring-offset-2" : ""}`} />)}
        <Button small variant="ghost" onClick={() => actions.current.removeSelected()}>Delete selected</Button>
        <Button small variant="ghost" onClick={() => window.confirm("Clear the board for both of you?") && actions.current.clear()}>Clear</Button>
        <Button small variant="ghost" onClick={() => actions.current.download()}>Download</Button>
        <span role="status" className="ml-auto text-xs font-semibold text-slate-500">{live ? "● Live" : "Connecting…"}</span>
      </div>
      <div ref={holder} className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm" />
    </div>
  );
}
