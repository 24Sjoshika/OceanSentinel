import { ImageHazardPrediction } from "@/components/ReportImage";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Crosshair, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { socialComplaintDescription } from "@/lib/complaint-source";
import {
  ALLOWED_IMAGE_TYPES,
  LANGUAGES,
  MAX_IMAGE_BYTES,
  createReport,
  validateReport,
  type FieldErrors,
  type Report,
} from "@/lib/reports";

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Report an Ocean Hazard | OceanSentinel" },
      {
        name: "description",
        content:
          "Submit an ocean-hazard report: describe what you saw in your language, add coordinates and an optional photo.",
      },
      {
        property: "og:title",
        content: "Report an Ocean Hazard | OceanSentinel",
      },
      {
        property: "og:description",
        content:
          "Describe the hazard, add your location and an optional photo.",
      },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const queryClient = useQueryClient();
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("citizen");
  const [language, setLanguage] = useState("en");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [locating, setLocating] = useState(false);
  const [created, setCreated] = useState<Report | null>(null);

  const mutation = useMutation({
    mutationFn: createReport,
    onSuccess: (report) => {
      setCreated(report);
      setDescription("");
      setSource("citizen");
      setImage(null);
      toast.success(`Report #${report.id} submitted`);
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function fillCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error(
        "Your browser can't share a location. Please type the coordinates.",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setLocating(false);
        toast.success("Location filled in");
      },
      () => {
        setLocating(false);
        toast.error(
          "Location access denied — please type the coordinates instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const result = validateReport({
      description,
      language,
      latitude,
      longitude,
      image,
    });
    setErrors(result.errors);
    if (!result.valid) return;
    setCreated(null);
    mutation.mutate({
      description:
        source === "social"
          ? socialComplaintDescription(description)
          : description,
      language,
      latitude: result.lat,
      longitude: result.lng,
      image,
    });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Report an ocean hazard</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Tell us what you are seeing. Reports are stored with their exact
        location so incidents can be monitored along the coast.
      </p>

      {created && (
        <div className="panel mt-6 flex items-start gap-3 p-4">
          <CheckCircle2 className="mt-0.5 size-5 text-success" />
          <div className="text-sm">
            <p className="font-semibold">Report #{created.id} received.</p>
            <p className="mt-1 text-muted-foreground">
              It is now visible on the{" "}
              <Link to="/reports" className="text-primary underline">
                reports dashboard
              </Link>{" "}
              and the{" "}
              <Link to="/map" className="text-primary underline">
                incident map
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="panel mt-6 space-y-6 p-6">
        <Field label="Report source">
          <select
            aria-label="Report source"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="citizen">Direct observation</option>
            <option value="social">Social media complaint</option>
          </select>
          {source === "social" && (
            <p className="mt-2 text-sm text-muted-foreground">
              Summarize the public complaint in your own words and enter the
              location of the hazard. Leave out usernames, contact details and
              other personal information.
            </p>
          )}
        </Field>
        <Field label="Complaint description" error={errors.description}>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            placeholder="Describe the hazard: what you saw, when, and how bad it looks."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring"
          />
        </Field>

        <Field label="Language of this report" error={errors.language}>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Latitude" error={errors.latitude}>
            <input
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              inputMode="decimal"
              placeholder="13.0827"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring"
            />
          </Field>
          <Field label="Longitude" error={errors.longitude}>
            <input
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              inputMode="decimal"
              placeholder="80.2707"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring"
            />
          </Field>
        </div>

        <button
          type="button"
          onClick={fillCurrentLocation}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm transition-colors hover:bg-secondary"
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Crosshair className="size-4" />
          )}
          Use current location
        </button>

        <Field
          label="Photo of the hazard (optional, JPG or PNG, max 5 MB)"
          error={errors.image}
        >
          <input
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            onChange={(e) => setImage(e.target.files?.[0] ?? null)}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-secondary-foreground"
          />
        </Field>

        {image &&
          image.size <= MAX_IMAGE_BYTES &&
          ALLOWED_IMAGE_TYPES.some((type) => type === image.type) && (
            <ImageHazardPrediction
              key={`${image.name}-${image.lastModified}-${image.size}`}
              source={image}
            />
          )}

        <button
          type="submit"
          disabled={mutation.isPending}
          className="tide-bg inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
          Submit report
        </button>

        {mutation.isError && (
          <p className="flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="size-4" />
            {(mutation.error as Error).message}
          </p>
        )}
      </form>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error && (
        <span className="mt-1 block text-xs text-destructive">{error}</span>
      )}
    </label>
  );
}
