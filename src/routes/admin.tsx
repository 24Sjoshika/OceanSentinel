
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  adminAnalyzeReportImage,
  adminFetchReports,
  adminUpdateReport,
} from "@/lib/admin.functions";
import {
  IMAGE_CLASSIFICATION_CANDIDATES,
  IMAGE_CLASSIFICATION_DISCLAIMER,
} from "@/lib/services/imageClassification";

type Report = {
  id: number;
  description: string;
  language: string;
  latitude: number;
  longitude: number;
  image_path: string | null;
  image_category: string | null;
  image_score: number | null;
  image_analyzed_at: string | null;
  status: "pending" | "verified" | "resolved";
  reported_at: string;
  hazard_type: string | null;
  admin_remarks: string | null;
};

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [remarks, setRemarks] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [classifyingReportId, setClassifyingReportId] = useState<number | null>(null);

  async function loadReports() {
    setLoading(true);
    setError("");

    try {
      const data = (await adminFetchReports()) as Report[];
      setReports(data);

      const notes: Record<number, string> = {};
      data.forEach((r) => {
        notes[r.id] = r.admin_remarks ?? "";
      });
      setRemarks(notes);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load reports");
    }

    setLoading(false);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setLoggedIn(Boolean(data.session));
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setLoggedIn(Boolean(session));
      });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (loggedIn) void loadReports();
  }, [loggedIn]);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) setError(error.message);
  }

  async function save(report: Report) {
    setError("");

    try {
      await adminUpdateReport({
        data: {
          id: report.id,
          status: report.status,
          remarks: remarks[report.id] ?? "",
        },
      });

      await loadReports();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  }

  async function analyzeImage(report: Report) {
    setError("");
    setClassifyingReportId(report.id);

    try {
      const result = await adminAnalyzeReportImage({
        data: { id: report.id },
      });

      setReports((current) =>
        current.map((item) =>
          item.id === report.id
            ? {
                ...item,
                image_category: result.category,
                image_score: result.score,
                image_analyzed_at: result.analyzedAt,
              }
            : item,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Image classification failed.");
    } finally {
      setClassifyingReportId(null);
    }
  }

  const input =
    "w-full rounded-xl border border-[#214451] bg-[#031923] p-3 text-[#e2f1f3]";

  if (!loggedIn) {
    return (
      <main className="min-h-screen bg-[#031923] p-6 text-[#e2f1f3]">
        <form
          onSubmit={login}
          className="mx-auto mt-20 max-w-md space-y-4 rounded-2xl border border-[#214451] bg-[#092531] p-7"
        >
          <h1 className="text-2xl font-bold">OceanSentinel Admin</h1>
          <p className="text-sm text-[#91abb4]">Authorized access only</p>

          <input
            className={input}
            type="email"
            placeholder="Admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            className={input}
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button className="w-full rounded-xl bg-[#27b9b2] p-3 font-semibold text-[#031923]">
            Sign in
          </button>

          {error && <p className="text-red-300">{error}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#031923] p-5 text-[#e2f1f3] md:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">OceanSentinel</h1>
            <p className="text-[#91abb4]">Admin Control Center</p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => void loadReports()}
              className="rounded-xl border border-[#214451] px-4 py-2"
            >
              Refresh
            </button>

            <button
              onClick={() => void supabase.auth.signOut()}
              className="rounded-xl bg-[#27b9b2] px-4 py-2 text-[#031923]"
            >
              Sign out
            </button>
          </div>
        </header>

        <h2 className="mb-4 text-xl font-semibold">Citizen Reports</h2>

        {loading && <p>Loading reports...</p>}
        {error && <p className="mb-4 text-red-300">{error}</p>}

        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((report) => (
            <article
              key={report.id}
              className="rounded-2xl border border-[#214451] bg-[#092531] p-5"
            >
              <div className="flex justify-between gap-3">
                <h3 className="font-bold">Report #{report.id}</h3>
                <span className="text-sm text-[#27b9b2]">
                  {report.status}
                </span>
              </div>

              <p className="my-4 whitespace-pre-wrap">
                {report.description}
              </p>

              <p className="text-sm text-[#91abb4]">
                Language: {report.language}
              </p>

              <p className="text-sm text-[#91abb4]">
                Location: {report.latitude}, {report.longitude}
              </p>

              <section className="mt-4 rounded-xl border border-[#214451] p-4">
                <h4 className="font-semibold">AI image analysis</h4>
                <p className="mt-1 text-xs text-[#91abb4]">{IMAGE_CLASSIFICATION_DISCLAIMER}</p>
                {report.image_path ? (
                  <>
                    {report.image_category && report.image_score !== null && (
                      <p className="mt-3 text-sm">
                        Suggestion:{" "}
                        {IMAGE_CLASSIFICATION_CANDIDATES.find(
                          ({ category }) => category === report.image_category,
                        )?.label ?? report.image_category}
                      </p>
                    )}
                    {report.image_category && report.image_score === null && (
                      <p className="mt-1 text-xs text-[#91abb4]">
                        No calibrated model score is available for this result.
                      </p>
                    )}
                    {report.image_analyzed_at && (
                      <p className="mt-1 text-xs text-[#91abb4]">
                        Analyzed: {new Date(report.image_analyzed_at).toLocaleString()}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={classifyingReportId !== null}
                      onClick={() => void analyzeImage(report)}
                      className="mt-3 rounded-xl border border-[#27b9b2] px-4 py-2 text-sm disabled:opacity-50"
                    >
                      {classifyingReportId === report.id
                        ? "Analyzing image..."
                        : report.image_category
                          ? "Reanalyze image"
                          : "Analyze image"}
                    </button>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-[#91abb4]">
                    No image was attached to this report.
                  </p>
                )}
              </section>

              <select
                className={`${input} mt-4`}
                value={report.status}
                onChange={(e) =>
                  setReports((old) =>
                    old.map((r) =>
                      r.id === report.id
                        ? {
                            ...r,
                            status: e.target.value as Report["status"],
                          }
                        : r
                    )
                  )
                }
              >
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="resolved">Resolved</option>
              </select>

              <textarea
                className={`${input} mt-3`}
                rows={3}
                placeholder="Admin remarks..."
                value={remarks[report.id] ?? ""}
                onChange={(e) =>
                  setRemarks((old) => ({
                    ...old,
                    [report.id]: e.target.value,
                  }))
                }
              />

              <button
                onClick={() => void save(report)}
                className="mt-3 rounded-xl bg-gradient-to-r from-[#27b9b2] to-[#269fc4] px-5 py-2 font-semibold text-[#031923]"
              >
                Save changes
              </button>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
