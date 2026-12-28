/**
 * Client-side types and query options for Phase 2 incidents.
 */

import { queryOptions } from "@tanstack/react-query";
import { getIncidentDetail, listIncidents } from "@/lib/incidents.functions";
import type { EvidenceItem } from "@/lib/services/incidentMetrics";
import type { Report } from "@/lib/reports";

export type SocialMediaEvidence = {
  uri: string;
  text: string;
  author: string;
  handle: string;
  url: string;
  created_at: string;
  languages: string[];
  semantic_similarity: number;
  verification_status: "unverified";
  time_difference_minutes: number;
  location_status: "unavailable";
};

export type IncidentEvidence = {
  grouping_reason?: string;
  status_reason?: string;
  severity_explanation?: string;
  semantic_mean?: number;
  max_distance_km?: number;
  max_minutes_apart?: number;
  languages?: string[];
  pair_count?: number;
  checklist?: EvidenceItem[];
  embedding_model?: string;
  thresholds?: Record<string, unknown>;
  social_media_posts?: SocialMediaEvidence[];
};

export type Incident = {
  id: number;
  hazard_type: string;
  first_reported_at: string;
  last_reported_at: string;
  latitude: number;
  longitude: number;
  report_count: number;
  status: string;
  severity: string;
  severity_score: number;
  confidence: number;
  evidence: IncidentEvidence;
  created_at: string;
  updated_at: string;
};

export const incidentsQuery = queryOptions({
  queryKey: ["incidents"],
  queryFn: () => listIncidents() as Promise<Incident[]>,
});

export function incidentDetailQuery(id: number) {
  return queryOptions({
    queryKey: ["incident", id],
    queryFn: () =>
      getIncidentDetail({ data: { id } }) as Promise<{
        incident: Incident | null;
        reports: Report[];
      }>,
  });
}

export function percent(value: number | undefined | null) {
  return `${Math.round((value ?? 0) * 100)}%`;
}
