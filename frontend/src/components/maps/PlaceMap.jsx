import { lazy, Suspense } from "react";
import { Spinner } from "../ui";

// Google Maps needs a billing account. Without a key, Berry shows the same map with OpenStreetMap.
const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const Provider = KEY ? lazy(() => import("./GoogleMap")) : lazy(() => import("./OpenMap"));

/**
 * markers: [{ id, title, lat, lng }]. onSelect(id) when a marker is clicked. onPick({ lat, lng })
 * makes the map choose a point. directions shows the way from the visitor to the first marker.
 */
const PlaceMap = (props) => <Suspense fallback={<Spinner />}><Provider apiKey={KEY} {...props} /></Suspense>;
export default PlaceMap;
