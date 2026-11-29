import { useState } from "react";
import { hazardLabel } from "@/lib/fusion-config";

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
