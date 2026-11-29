
import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

export const requireAdmin = createMiddleware({
  type: "function",
})
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const adminUid = process.env["SUPABASE_ADMIN_UID"];

    if (!adminUid) {
      throw new Error("Admin UID is not configured on the server.");
    }

    if (context.userId !== adminUid) {
      throw new Error("Forbidden: Admin access required.");
    }

    return next();
  });
