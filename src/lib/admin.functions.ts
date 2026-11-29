
/**
 * OceanSentinel Admin server functions.
 * Admin identity is verified by requireAdmin middleware.
 * The service-role key is used only inside server handlers.
 */

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireAdmin } from "@/lib/admin.middleware";

function createAdminClient() {
  const url = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];

  if (!url || !serviceKey) {
    throw new Error("Supabase server environment variables are missing.");
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const REPORT_COLUMNS =
  "id, description, language, latitude, longitude, image_path, image_category, image_score, image_analyzed_at, status, reported_at, created_at, hazard_type, incident_id, is_demo, admin_remarks";

/**
 * Fetch reports for the Admin Panel.
 * Only the configured admin UID can call this function.
 */
export const adminFetchReports = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async () => {
    const supabase = createAdminClient() as any;

    const { data, error } = await supabase
      .from("reports")
      .select(REPORT_COLUMNS)
      .order("reported_at", { ascending: false })
      .limit(500);

    if (error) {
      throw new Error(`Failed to fetch reports: ${error.message}`);
    }

    return data ?? [];
  });

/**
 * Update report status and admin remarks.
 */
export const adminUpdateReport = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator(
    (input: {
      id: number;
      status: "pending" | "verified" | "resolved";
      remarks: string;
    }) => {
      if (!input || !Number.isSafeInteger(input.id) || input.id <= 0) {
        throw new Error("Invalid report ID.");
      }

      const allowedStatuses = ["pending", "verified", "resolved"];

      if (!allowedStatuses.includes(input.status)) {
        throw new Error("Invalid report status.");
      }

      if (
        typeof input.remarks !== "string" ||
        input.remarks.length > 2000
      ) {
        throw new Error("Remarks must be 2000 characters or fewer.");
      }

      return {
        id: input.id,
        status: input.status,
        remarks: input.remarks.trim(),
      };
    },
  )
  .handler(async ({ data }) => {
    const supabase = createAdminClient() as any;

    const { data: updatedReport, error } = await supabase
      .from("reports")
      .update({
        status: data.status,
        admin_remarks: data.remarks || null,
      })
      .eq("id", data.id)
      .select("id, status, admin_remarks")
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to update report: ${error.message}`);
    }

    if (!updatedReport) {
      throw new Error("Report not found.");
    }

    return updatedReport;
  });

/** Run image-only inference for one report. AI results are not official verification. */
export const adminAnalyzeReportImage = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((input: { id: number }) => {
    if (!input || !Number.isSafeInteger(input.id) || input.id <= 0) {
      throw new Error("Invalid report ID.");
    }

    return { id: input.id };
  })
  .handler(async ({ data }) => {
    const { classifyReportImage } = await import("@/lib/services/imageClassification.server");

    return classifyReportImage(data.id);
  });
