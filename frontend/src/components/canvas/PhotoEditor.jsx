import { Canvas, FabricImage, filters, IText, PencilBrush, Rect } from "fabric";
import { useEffect, useRef, useState } from "react";
import { useAction } from "../../hooks/useAction";
import { Button } from "../ui";

const MAX_SIDE = 1200;

/** Rotate, brighten, draw, add text and boxes, then export a new JPEG. */
export default function PhotoEditor({ file, onSave, busy }) {
  const holder = useRef(null);
  const canvas = useRef(null);
  const photo = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#e11d48");
  const [light, setLight] = useState(0);
  const [grey, setGrey] = useState(false);
  const [run] = useAction();

  const fit = () => {
    const c = canvas.current;
    const { width, height } = photo.current.getBoundingRect();
    c.setDimensions({ width, height });
    photo.current.set({ originX: "center", originY: "center", left: width / 2, top: height / 2 });
    photo.current.setCoords();
    // Shrink on screen only; the exported picture keeps its full size.
    c.setDimensions({ width: "100%", height: "auto" }, { cssOnly: true });
    c.requestRenderAll();
  };
  useEffect(() => {
    let closed = false;
    const element = document.createElement("canvas");
    holder.current.append(element);
    const c = new Canvas(element, { backgroundColor: "#fff" });
    canvas.current = c;
    const url = URL.createObjectURL(file);
    run(async () => {
      const image = await FabricImage.fromURL(url);
      if (closed) return;
      image.scale(Math.min(1, MAX_SIDE / Math.max(image.width, image.height)));
      image.set({ selectable: false, evented: false, originX: "center", originY: "center" });
      photo.current = image;
      c.add(image);
      fit();
    });
    return () => { closed = true; URL.revokeObjectURL(url); c.dispose(); holder.current?.replaceChildren(); };
  }, [file]);
  useEffect(() => {
    const c = canvas.current;
    c.isDrawingMode = drawing;
    c.freeDrawingBrush = new PencilBrush(c);
    Object.assign(c.freeDrawingBrush, { color, width: Math.max(4, c.width / 120) });
  }, [drawing, color]);
  useEffect(() => {
    if (!photo.current) return;
    photo.current.filters = [...(light ? [new filters.Brightness({ brightness: light })] : []), ...(grey ? [new filters.Grayscale()] : [])];
    photo.current.applyFilters();
    canvas.current.requestRenderAll();
  }, [light, grey]);

  const add = (object) => { setDrawing(false); canvas.current.add(object); canvas.current.setActiveObject(object); };
  const middle = () => ({ left: canvas.current.width / 2, top: canvas.current.height / 2, originX: "center", originY: "center" });
  const save = () => {
    const c = canvas.current;
    c.discardActiveObject();
    c.renderAll();
    c.lowerCanvasEl.toBlob((blob) => onSave(new File([blob], `${file.name.replace(/\.\w+$/, "")}.jpg`, { type: "image/jpeg" })), "image/jpeg", 0.88);
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button variant={drawing ? "dark" : "outline"} small aria-pressed={drawing} onClick={() => setDrawing(!drawing)}>Draw</Button>
        <Button variant="outline" small onClick={() => add(new IText("Your text", { ...middle(), fill: color, fontFamily: "sans-serif", fontWeight: "bold", fontSize: canvas.current.width / 14 }))}>Text</Button>
        <Button variant="outline" small onClick={() => add(new Rect({ ...middle(), width: canvas.current.width / 3, height: canvas.current.height / 4, fill: "transparent", stroke: color, strokeWidth: canvas.current.width / 150 }))}>Box</Button>
        <Button variant="outline" small onClick={() => { photo.current.rotate(photo.current.angle + 90); fit(); }}>Rotate</Button>
        <Button variant="outline" small onClick={() => { const o = canvas.current.getActiveObject(); if (o && !o.isEditing) canvas.current.remove(o); }}>Delete selected</Button>
        <label className="flex items-center gap-2 text-xs font-bold">Colour <input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-xs font-bold">Brightness <input type="range" min="-0.5" max="0.5" step="0.05" value={light} onChange={(e) => setLight(Number(e.target.value))} /></label>
        <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={grey} onChange={(e) => setGrey(e.target.checked)} /> Black and white</label>
      </div>
      <div ref={holder} className="mx-auto max-w-xl overflow-hidden rounded-xl border border-slate-200" />
      <Button className="mt-4" busy={busy} onClick={save}>Save and upload</Button>
    </div>
  );
}
