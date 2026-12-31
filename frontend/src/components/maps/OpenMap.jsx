import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { useAction } from "../../hooks/useAction";
import { Button, buttonClass } from "../ui";
import { directionsUrl, locate, PAKISTAN } from "./shared";

const pin = (symbol) => L.divIcon({ className: "", html: `<span style="font-size:30px;line-height:1">${symbol}</span>`, iconSize: [30, 30], iconAnchor: [15, 30] });

export default function OpenMap({ markers, onSelect, onPick, directions }) {
  const element = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const handlers = useRef({});
  handlers.current = { onSelect, onPick };
  const [run, busy] = useAction();

  useEffect(() => {
    map.current = L.map(element.current, { scrollWheelZoom: false }).setView(PAKISTAN, 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("click", ({ latlng }) => handlers.current.onPick?.({ lat: latlng.lat, lng: latlng.lng }));
    return () => map.current.remove();
  }, []);
  const key = JSON.stringify(markers);
  useEffect(() => {
    layer.current.clearLayers();
    markers.forEach((m) => {
      const label = document.createElement("span");
      label.textContent = m.title; // text, never HTML: titles are typed by users
      L.marker(m, { icon: pin("📍"), alt: m.title }).bindTooltip(label).on("click", () => handlers.current.onSelect?.(m.id)).addTo(layer.current);
    });
    if (markers.length) map.current.fitBounds(L.latLngBounds(markers), { maxZoom: 13, padding: [40, 40] });
  }, [key]);
  const showMe = () => run(async () => {
    const here = await locate();
    if (onPick) return onPick(here);
    L.marker(here, { icon: pin("🔵"), alt: "You are here" }).addTo(layer.current);
    map.current.fitBounds(L.latLngBounds([here, ...markers]), { maxZoom: 13, padding: [40, 40] });
  });
  return (
    <div>
      <div ref={element} className="h-80 rounded-2xl border border-slate-200" />
      <div className="mt-3 flex gap-2"><Button variant="outline" small busy={busy} onClick={showMe}>Use my location</Button>
        {directions && markers[0] && <a className={buttonClass("outline", true)} target="_blank" rel="noreferrer" href={directionsUrl(markers[0])}>Get directions</a>}</div>
    </div>
  );
}
