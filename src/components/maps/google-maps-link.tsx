import { ExternalLink, Navigation } from "lucide-react";
import { googleMapsDirectionsUrl } from "@/lib/geo";
import { cn } from "@/lib/utils";

interface GoogleMapsLinkProps {
  lat: number;
  lng: number;
  label?: string;
  variant?: "inline" | "pill";
  className?: string;
}

export function GoogleMapsLink({
  lat,
  lng,
  label = "Buka rute di Google Maps",
  variant = "inline",
  className,
}: GoogleMapsLinkProps) {
  const href = googleMapsDirectionsUrl(lat, lng);

  if (variant === "pill") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-full border border-line bg-canvas px-4 text-xs font-semibold text-ink transition hover:border-ink active:scale-95",
          className,
        )}
      >
        <Navigation className="size-3.5 text-brand" aria-hidden />
        {label}
        <ExternalLink className="size-3 text-muted" aria-hidden />
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline", className)}
    >
      {label}
      <ExternalLink className="size-3" aria-hidden />
    </a>
  );
}
