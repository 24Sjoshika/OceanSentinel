import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { hazardLabel } from "@/lib/fusion-config";
import { signedImageUrl } from "@/lib/reports";

export function ReportImage({
  path,
  showPrediction = false,
  alt,
  className,
}: {
  path: string;
  showPrediction?: boolean;
  alt: string;
  className?: string;
}) {
  const { data, isError } = useQuery({
    queryKey: ["report-image", path],
    queryFn: () => signedImageUrl(path),
    staleTime: 30 * 60 * 1000,
  });

  if (isError) {
    return (
      <div className={`flex items-center justify-center bg-muted ${className ?? ""}`}>
        <ImageOff className="size-4 text-muted-foreground" />
      </div>
    );
  }

  if (!data) return <div className={`animate-pulse bg-muted ${className ?? ""}`} />;

  const image = <img src={data} alt={alt} loading="lazy" className={className} />;
  if (!showPrediction) return image;

  return (
    <div className="w-24 shrink-0">
      {image}
      <ImageHazardPrediction key={data} source={data} />
    </div>
  );
}

type Result = Awaited<ReturnType<typeof import("@/lib/services/imageClassification").classifyImage>>;

export function ImageHazardPrediction({ source }: { source: File | string }) {
  const [result, setResult] = useState<Result>();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function analyze() {
    setPending(true);
    setFailed(false);
    try {
      const { classifyImage } = await import("@/lib/services/imageClassification");
      setResult(await classifyImage(source));
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  const label = result?.label;
  return (
    <div className="space-y-1 px-1 py-2 text-sm">
      {!result && (
        <button
          type="button"
          onClick={analyze}
          disabled={pending}
          className="rounded-md border border-input px-3 py-1.5 disabled:opacity-60"
        >
          {pending ? "Analyzing photo…" : "Classify photo"}
        </button>
      )}
      <div aria-live="polite">
        {failed && <p>Could not analyze the photo. Try again.</p>}
        {result && (
          <p>
            {result.dataset === "synthetic_scenes" ? "Synthetic model preview" : "Photo prediction"}
            {" · "}
            {label === "no_visible_hazard"
              ? "No visible hazard predicted"
              : label
                ? hazardLabel(label)
                : "Uncertain"}
          </p>
        )}
      </div>
    </div>
  );
}
