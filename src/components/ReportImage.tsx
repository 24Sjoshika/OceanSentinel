import { ImageHazardPrediction } from "./ImageHazardPrediction";
import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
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
