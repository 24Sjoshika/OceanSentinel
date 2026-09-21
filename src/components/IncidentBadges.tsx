/** Small status / severity pills shared by the incident table, detail page and map. */

export function IncidentBadges({
  severity,
  status,
}: {
  severity?: string | undefined;
  status?: string | undefined;
}) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {severity ? (
        <span className={`badge ${severityTone(severity)}`}>{severity}</span>
      ) : null}
      {status ? <span className={`badge ${statusTone(status)}`}>{status}</span> : null}
    </span>
  );
}

function severityTone(severity: string) {
  switch (severity) {
    case "critical":
      return "bg-destructive/15 text-destructive";
    case "high":
      return "bg-warning/15 text-warning";
    case "moderate":
      return "bg-primary/15 text-primary";
    default:
      return "bg-secondary text-secondary-foreground";
  }
}

function statusTone(status: string) {
  switch (status) {
    case "critical":
      return "bg-destructive/15 text-destructive";
    case "serious":
      return "bg-warning/15 text-warning";
    case "growing":
      return "bg-primary/15 text-primary";
    default:
      return "bg-secondary text-secondary-foreground";
  }
}
