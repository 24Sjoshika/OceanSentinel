import "leaflet/dist/leaflet.css";
import { useState } from "react";
import { divIcon } from "leaflet";
import {
  CircleMarker, GeoJSON, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvents,
} from "react-leaflet";
import type { FeatureCollection, MultiLineString } from "geojson";
import worldContext from "@/assets/world-context.json";
import worldLand from "@/assets/world-land.json";
import { Link } from "@tanstack/react-router";
import { formatCoords, languageLabel, type Report } from "@/lib/reports";
import { hazardLabel } from "@/lib/fusion-config";
import { percent, type Incident } from "@/lib/incidents";

type Props = {
  reports: Report[];
  incidents: Incident[];
  layer: "incidents" | "reports";
};

const CARTO_KEY = import.meta.env["VITE_CARTO_BASEMAPS_KEY"]?.trim();
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const CARTO_ATTRIBUTION =
  OSM_ATTRIBUTION + ', &copy; <a href="https://carto.com/attribution/">CARTO</a>';
const LAND_STYLE = {
  className: "basemap-land",
  color: "#467383",
  weight: 1,
  fillColor: "#244654",
  fillOpacity: 1,
};
const REPORT_COLOR = "oklch(0.72 0.115 184)";

const PLACE_ANCHOR = divIcon({ className: "basemap-place-anchor", iconSize: [0, 0] });

function BasemapLabels() {
  const map = useMap();
  const [view, setView] = useState(() => ({ bounds: map.getBounds(), zoom: map.getZoom() }));
  useMapEvents({
    moveend: () => setView({ bounds: map.getBounds(), zoom: map.getZoom() }),
  });

  const occupied: { x: number; y: number }[] = [];
  const labels = [];
  for (const place of worldContext.places) {
    const position: [number, number] = [place.lat, place.lng];
    if (place.zoom > view.zoom || (place.country && view.zoom > 7) || !view.bounds.contains(position)) {
      continue;
    }
    const pixel = map.latLngToContainerPoint(position);
    if (occupied.some(({ x, y }) => Math.abs(x - pixel.x) < 110 && Math.abs(y - pixel.y) < 22)) {
      continue;
    }
    occupied.push(pixel);
    labels.push(
      <Marker key={`${place.name}-${place.lat}-${place.lng}`} position={position} icon={PLACE_ANCHOR}
        interactive={false} keyboard={false}>
        <Tooltip permanent interactive={false} direction="center" opacity={1}
          className={`basemap-label ${place.country ? "basemap-country" : ""}`}>
          {place.name}
        </Tooltip>
      </Marker>,
    );
    if (labels.length === 35) break;
  }
  return <>{labels}</>;
}

function incidentColor(severity: string) {
  switch (severity) {
    case "critical":
      return "oklch(0.62 0.2 25)";
    case "high":
      return "oklch(0.79 0.14 78)";
    case "moderate":
      return "oklch(0.72 0.13 158)";
    default:
      return REPORT_COLOR;
  }
}

export default function HazardMap({ reports, incidents, layer }: Props) {
  const [cartoFailed, setCartoFailed] = useState(false);
  const useCarto = Boolean(CARTO_KEY) && !cartoFailed;
  const anchor = layer === "incidents" ? incidents[0] : reports[0];
  const center: [number, number] = anchor
    ? [anchor.latitude, anchor.longitude]
    : [13.0827, 80.2707];

  return (
    <div className="map-shell h-[70vh] min-h-[420px] w-full overflow-hidden rounded-xl border border-border">
      <MapContainer
        center={center}
        zoom={anchor ? 7 : 5}
        className="size-full"
        style={{ backgroundColor: "#092738" }}
      >
        {useCarto ? (
          <TileLayer
            key="carto"
            attribution={CARTO_ATTRIBUTION}
            eventHandlers={{ tileerror: () => setCartoFailed(true) }}
            url={`https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_KEY ?? "")}`}
          />
        ) : (
          <>
            <GeoJSON
              attribution='<a href="https://www.naturalearthdata.com/">Natural Earth</a>'
              data={worldLand as FeatureCollection}
              interactive={false}
              style={LAND_STYLE}
            />
            <GeoJSON
              data={worldContext.borders as MultiLineString}
              interactive={false}
              style={{ className: "basemap-border", color: "#a3b8c1", weight: 1, opacity: 0.75 }}
            />
            <BasemapLabels />
          </>
        )}

        {layer === "reports" &&
          reports.map((report) => (
            <CircleMarker
              key={`r-${report.id}`}
              center={[report.latitude, report.longitude]}
              radius={9}
              pathOptions={{
                color: REPORT_COLOR,
                fillColor: REPORT_COLOR,
                fillOpacity: 0.55,
                weight: 2,
              }}
            >
              <Popup>
                <div className="space-y-1 text-xs">
                  <p className="font-semibold">Report #{report.id}</p>
                  <p>{report.description}</p>
                  <p>Time: {new Date(report.reported_at).toLocaleString()}</p>
                  <p>Language: {languageLabel(report.language)}</p>
                  <p>Location: {formatCoords(report.latitude, report.longitude)}</p>
                  <p>Status: {report.status}</p>
                  {report.incident_id ? (
                    <p>
                      Incident:{" "}
                      <Link to="/incidents/$id" params={{ id: String(report.incident_id) }}>
                        INC-{report.incident_id}
                      </Link>
                    </p>
                  ) : (
                    <p>Incident: not grouped yet</p>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {layer === "incidents" &&
          incidents.map((incident) => {
            const color = incidentColor(incident.severity);
            return (
              <CircleMarker
                key={`i-${incident.id}`}
                center={[incident.latitude, incident.longitude]}
                radius={9 + Math.min(10, incident.report_count * 2)}
                pathOptions={{ color, fillColor: color, fillOpacity: 0.45, weight: 2 }}
              >
                <Popup>
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold">Incident INC-{incident.id}</p>
                    <p>Hazard: {hazardLabel(incident.hazard_type)}</p>
                    <p>Reports: {incident.report_count}</p>
                    <p>Severity: {incident.severity}</p>
                    <p>Confidence: {percent(incident.confidence)}</p>
                    <p>Status: {incident.status}</p>
                    <Link to="/incidents/$id" params={{ id: String(incident.id) }}>
                      Open incident details
                    </Link>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
      </MapContainer>
    </div>
  );
}
