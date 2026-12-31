import { AdvancedMarker, APIProvider, Map, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { useEffect, useRef, useState } from "react";
import { useAction } from "../../hooks/useAction";
import { Button, buttonClass } from "../ui";
import { directionsUrl, locate, PAKISTAN } from "./shared";

/** Google Places search box. */
function PlaceSearch({ onPlace }) {
  const places = useMapsLibrary("places");
  const holder = useRef(null);
  const handler = useRef(onPlace);
  handler.current = onPlace;
  useEffect(() => {
    if (!places) return undefined;
    const box = new places.PlaceAutocompleteElement({ includedRegionCodes: ["pk"] });
    box.addEventListener("gmp-select", async ({ placePrediction }) => {
      const place = placePrediction.toPlace();
      await place.fetchFields({ fields: ["location"] });
      handler.current(place.location.toJSON());
    });
    holder.current.append(box);
    return () => box.remove();
  }, [places]);
  return <div ref={holder} className="mb-3" />;
}

function Contents({ markers, onSelect, onPick, directions }) {
  const map = useMap();
  const routes = useMapsLibrary("routes");
  const [me, setMe] = useState(null);
  const [summary, setSummary] = useState("");
  const lines = useRef([]);
  const [run, busy] = useAction();
  const key = JSON.stringify(markers);
  const show = (points) => {
    const bounds = new google.maps.LatLngBounds();
    points.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 60);
  };
  useEffect(() => {
    if (!map || !markers.length) return;
    if (markers.length > 1) show(markers);
    else { map.setCenter(markers[0]); map.setZoom(13); }
  }, [map, key]);
  useEffect(() => () => lines.current.forEach((l) => l.setMap(null)), []);

  const showMe = () => run(async () => {
    const here = await locate();
    if (onPick) return onPick(here);
    setMe(here);
    show([here, ...markers]);
  });
  const route = () => run(async () => {
    const here = me || (await locate());
    setMe(here);
    const { routes: found } = await routes.Route.computeRoutes({ origin: here, destination: { lat: markers[0].lat, lng: markers[0].lng }, travelMode: "DRIVING", fields: ["path", "distanceMeters", "durationMillis"] });
    if (!found?.length) throw new Error("No driving route was found.");
    lines.current.forEach((l) => l.setMap(null));
    lines.current = found[0].createPolylines();
    lines.current.forEach((l) => l.setMap(map));
    show([here, markers[0]]);
    setSummary(`${(found[0].distanceMeters / 1000).toFixed(1)} km, about ${Math.round(found[0].durationMillis / 60000)} minutes by car`);
  });
  return (
    <>
      {markers.map((m) => <AdvancedMarker key={m.id} position={m} title={m.title} onClick={onSelect && (() => onSelect(m.id))} />)}
      {me && <AdvancedMarker position={me} title="You are here"><span className="text-2xl">🔵</span></AdvancedMarker>}
      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" small disabled={busy} onClick={showMe}>Use my location</Button>
        {directions && markers[0] && <><Button small disabled={busy || !routes} onClick={route}>Show route</Button><a className={buttonClass("outline", true)} target="_blank" rel="noreferrer" href={directionsUrl(markers[0])}>Open in Google Maps</a></>}
        {summary && <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold shadow">{summary}</span>}
      </div>
    </>
  );
}

export default function GoogleMap({ apiKey, ...props }) {
  return (
    <APIProvider apiKey={apiKey}>
      {props.onPick && <PlaceSearch onPlace={props.onPick} />}
      <div className="relative h-80 overflow-hidden rounded-2xl border border-slate-200">
        <Map mapId={import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID"} defaultCenter={PAKISTAN} defaultZoom={5} gestureHandling="cooperative"
          onClick={(e) => props.onPick && e.detail.latLng && props.onPick(e.detail.latLng)}><Contents {...props} /></Map>
      </div>
    </APIProvider>
  );
}
