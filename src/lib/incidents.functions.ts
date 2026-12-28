/**
 * Phase 2 server functions — analysis and incident reads.
 *
 * All reads go through a server-side publishable client (public data, narrow
 * columns). The analysis function is the only writer and uses the admin client
 * after loading it inside the handler.
 */

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const url = process.env["SUPABASE_URL"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const INCIDENT_COLUMNS =
  "id, hazard_type, first_reported_at, last_reported_at, latitude, longitude, report_count, status, severity, severity_score, confidence, evidence, created_at, updated_at";

const REPORT_COLUMNS =
  "id, description, language, latitude, longitude, image_path, status, reported_at, created_at, hazard_type, incident_id, is_demo";

/** Runs embedding + fusion over the recent reports and rebuilds incidents. */
export const analyzeReports = createServerFn({ method: "POST" }).handler(async () => {
  const { runFusion } = await import("@/lib/services/incidentFusion.server");
  return runFusion();
});

export const listIncidents = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("incidents")
    .select(INCIDENT_COLUMNS)
    .order("last_reported_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getIncidentDetail = createServerFn({ method: "GET" })
  .inputValidator((input: { id: number }) => {
    if (!Number.isFinite(input?.id)) throw new Error("Invalid incident id");
    return { id: Number(input.id) };
  })
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const [incidentResult, reportsResult] = await Promise.all([
      supabase.from("incidents").select(INCIDENT_COLUMNS).eq("id", data.id).maybeSingle(),
      supabase
        .from("reports")
        .select(REPORT_COLUMNS)
        .eq("incident_id", data.id)
        .order("reported_at", { ascending: true }),
    ]);
    if (incidentResult.error) throw new Error(incidentResult.error.message);
    if (reportsResult.error) throw new Error(reportsResult.error.message);
    return { incident: incidentResult.data, reports: reportsResult.data ?? [] };
  });

/** Reads public hazard posts without writing to the database. */
export const fetchBlueskyPosts = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchBlueskyHazardPosts } = await import("@/lib/services/bluesky.server");
  return fetchBlueskyHazardPosts();
});
