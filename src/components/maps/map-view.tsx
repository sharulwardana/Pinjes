"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { MapLibreProps } from "./maplibre-client";

const DynamicMapLibre = dynamic(() => import("./maplibre-client"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

export type { ExploreMapStore, MapBounds } from "./maplibre-client";

export function MapView(props: MapLibreProps) {
  return <DynamicMapLibre {...props} />;
}
