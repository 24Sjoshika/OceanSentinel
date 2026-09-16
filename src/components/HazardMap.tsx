import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { formatCoords, languageLabel, type Report } from "@/lib/reports";

export default function HazardMap({ reports }: { reports: Report[] }) {
  const first = reports[0];
  const center: [number, number] = first ? [first.latitude, first.longitude] : [13.0827, 80.2707];

  return (
    <div className="map-shell h-[70vh] min-h-[420px] w-full overflow-hidden rounded-xl border border-border">
      <MapContainer center={center} zoom={reports.length > 0 ? 7 : 5} className="size-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {reports.map((report) => (
          <CircleMarker
            key={report.id}
            center={[report.latitude, report.longitude]}
            radius={9}
            pathOptions={{
              color: "oklch(0.72 0.115 184)",
              fillColor: "oklch(0.72 0.115 184)",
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
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
