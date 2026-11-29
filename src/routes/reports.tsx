
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Loader2,
  Inbox,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  LANGUAGES,
  STATUSES,
  formatCoords,
  fetchReports,
  languageLabel,
  type Report,
} from "@/lib/reports";
import { ReportImage } from "@/components/ReportImage";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports Dashboard | OceanSentinel" },
      {
        name: "description",
        content:
          "Browse every submitted ocean-hazard report with language, status, date and location filters.",
      },
      { property: "og:title", content: "Reports Dashboard | OceanSentinel" },
      {
        property: "og:description",
        content:
          "Every submitted ocean-hazard report, filterable by language, status and date.",
      },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const [language, setLanguage] = useState("all");
  const [status, setStatus] = useState("all");
  const [date, setDate] = useState("");
  const [dateInput, setDateInput] = useState("");
  const [dateError, setDateError] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);

  const { data, isLoading, isError, error } = useQuery<Report[]>({
    queryKey: ["reports"],
    queryFn: () => fetchReports(),
  });

  const filtered = useMemo(() => {
    return (data ?? []).filter((r) => {
      if (language !== "all" && r.language !== language) return false;
      if (status !== "all" && r.status !== status) return false;

      if (date && r.reported_at.slice(0, 10) !== date) {
        return false;
      }

      return true;
    });
  }, [data, language, status, date]);

  function applyDate(value: string) {
    setDateInput(value);

    if (!value) {
      setDate("");
      setDateError("");
      return;
    }

    // Allow partial typing without displaying an error prematurely.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      setDate("");
      setDateError("");
      return;
    }

    const parsed = new Date(`${value}T00:00:00.000Z`);

    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      setDate("");
      setDateError("Enter a valid date in YYYY-MM-DD format.");
      return;
    }

    setDate(value);
    setDateError("");
  }

  function selectCalendarDate(value: string) {
    applyDate(value);
    setCalendarOpen(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {data
              ? `${filtered.length} of ${data.length} reports shown`
              : "Loading reports…"}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Filter by language"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="all">All languages</option>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="relative flex items-center rounded-lg border border-[#24414b] bg-[#031923]">
            <input
              type="text"
              value={dateInput}
              onChange={(e) => applyDate(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setCalendarOpen(false);
              }}
              aria-label="Type report date"
              placeholder="YYYY-MM-DD"
              inputMode="numeric"
              className="w-32 bg-transparent px-3 py-2 text-sm text-[#dcebed] outline-none placeholder:text-[#78939b]"
            />

            <button
              type="button"
              onClick={() => setCalendarOpen((open) => !open)}
              aria-label="Open calendar"
              aria-expanded={calendarOpen}
              title="Choose date from calendar"
              className="rounded-r-lg px-3 py-2 text-[#42c6bd] transition-colors hover:bg-[#12313c]"
            >
              <CalendarDays className="size-4" />
            </button>

            {calendarOpen && (
              <DateCalendar
                value={date}
                onChange={selectCalendarDate}
                onClose={() => setCalendarOpen(false)}
              />
            )}
          </div>

          {dateInput && (
            <button
              type="button"
              onClick={() => applyDate("")}
              className="rounded-lg border border-input px-3 py-2 text-sm transition-colors hover:bg-secondary"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {dateError && (
        <p className="mt-2 text-sm text-destructive">{dateError}</p>
      )}

      {isLoading && (
        <div className="panel mt-8 flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading reports…
        </div>
      )}

      {isError && (
        <div className="panel mt-8 p-6 text-sm text-destructive">
          Could not load reports: {(error as Error).message}
        </div>
      )}

      {data && filtered.length === 0 && !isLoading && (
        <div className="panel mt-8 flex items-center gap-3 p-6 text-sm text-muted-foreground">
          <Inbox className="size-5" />
          No reports match these filters yet.
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {filtered.map((report) => (
          <ReportCard key={report.id} report={report} />
        ))}
      </div>
    </div>
  );
}

function DateCalendar({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}) {
  const initialDate = value
    ? new Date(`${value}T12:00:00`)
    : new Date();

  const [month, setMonth] = useState(
    new Date(initialDate.getFullYear(), initialDate.getMonth(), 1),
  );

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const previousMonthDays = new Date(year, monthIndex, 0).getDate();

  const monthLabel = month.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const cells = Array.from({ length: 42 }, (_, index) => {
    const dayNumber = index - firstDay + 1;

    if (dayNumber < 1) {
      return { day: previousMonthDays + dayNumber, offset: -1 };
    }

    if (dayNumber > daysInMonth) {
      return { day: dayNumber - daysInMonth, offset: 1 };
    }

    return { day: dayNumber, offset: 0 };
  });

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  function formatDate(y: number, m: number, d: number) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function moveMonth(amount: number) {
    setMonth(new Date(year, monthIndex + amount, 1));
  }

  return (
    <div className="absolute right-0 top-full z-50 mt-2 w-[280px] rounded-xl border border-[#24414b] bg-[#061e28] p-4 text-[#dcebed] shadow-2xl shadow-black/40">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-semibold">{monthLabel}</span>

        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label="Previous month"
            className="rounded-md p-2 text-[#91aeb5] hover:bg-[#12313c] hover:text-[#42c6bd]"
          >
            <ChevronLeft className="size-4" />
          </button>

          <button
            type="button"
            onClick={() => moveMonth(1)}
            aria-label="Next month"
            className="rounded-md p-2 text-[#91aeb5] hover:bg-[#12313c] hover:text-[#42c6bd]"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mb-2 grid grid-cols-7 text-center text-xs text-[#78939b]">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
          <div key={day} className="py-2">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((cell, index) => {
          const cellMonth = monthIndex + cell.offset;
          const cellYear = year + Math.floor(cellMonth / 12);
          const normalizedMonth = ((cellMonth % 12) + 12) % 12;

          const cellDate = formatDate(
            cellYear,
            normalizedMonth,
            cell.day,
          );

          const selected = value === cellDate;
          const isToday = todayString === cellDate;

          return (
            <button
              key={index}
              type="button"
              onClick={() => onChange(cellDate)}
              aria-label={cellDate}
              aria-pressed={selected}
              className={`mx-auto flex size-8 items-center justify-center rounded-lg text-xs transition-colors ${
                selected
                  ? "bg-[#27b7b0] font-semibold text-[#031923]"
                  : isToday
                    ? "border border-[#27b7b0] text-[#42c6bd]"
                    : cell.offset !== 0
                      ? "text-[#506d76] hover:bg-[#12313c]"
                      : "text-[#dcebed] hover:bg-[#12313c] hover:text-[#42c6bd]"
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex justify-between border-t border-[#24414b] pt-3">
        <button
          type="button"
          onClick={() => {
            onChange("");
            onClose();
          }}
          className="text-xs text-[#91aeb5] hover:text-[#42c6bd]"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={() => onChange(todayString)}
          className="text-xs font-medium text-[#42c6bd] hover:text-[#7ce0d9]"
        >
          Today
        </button>
      </div>
    </div>
  );
}

function ReportCard({ report }: { report: Report }) {
  return (
    <article className="panel flex gap-4 p-4">
      {report.image_path ? (
        <ReportImage
          path={report.image_path}
          alt={`Photo attached to report ${report.id}`}
          className="size-24 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <div className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-muted text-[11px] text-muted-foreground">
          No photo
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold">
            Report #{report.id}
          </h2>
          <StatusBadge status={report.status} />
        </div>

        <p className="mt-1.5 text-sm break-words text-foreground/90">
          {report.description}
        </p>

        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <div>
            <dt className="inline">Language: </dt>
            <dd className="inline">{languageLabel(report.language)}</dd>
          </div>

          <div>
            <dt className="inline">Location: </dt>
            <dd className="inline">
              {formatCoords(report.latitude, report.longitude)}
            </dd>
          </div>

          <div className="col-span-2">
            <dt className="inline">Reported: </dt>
            <dd className="inline">
              {new Date(report.reported_at).toLocaleString()}
            </dd>
          </div>

          <div className="col-span-2">
            <dt className="inline">Incident: </dt>
            <dd className="inline">
              {report.incident_id ? (
                <Link
                  to="/incidents/$id"
                  params={{ id: String(report.incident_id) }}
                  className="text-primary hover:underline"
                >
                  INC-{report.incident_id}
                </Link>
              ) : (
                "not grouped yet"
              )}
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "verified"
      ? "bg-warning/15 text-warning"
      : status === "resolved"
        ? "bg-success/15 text-success"
        : "bg-secondary text-secondary-foreground";

  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${tone}`}
    >
      {status}
    </span>
  );
}
