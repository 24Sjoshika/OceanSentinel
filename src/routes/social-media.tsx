import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { fetchBlueskyPosts } from "@/lib/incidents.functions";
import { useSocialMediaFeed } from "@/lib/social-media-store";

export const Route = createFileRoute("/social-media")({
  head: () => ({ meta: [{ title: "Social Media | OceanSentinel" }] }),
  component: SocialMediaPage,
});

type HazardFilter =
  "All posts" | "Oil spill" | "Marine pollution" | "Coastal flooding" | "Red tide";

const FILTERS: HazardFilter[] = [
  "All posts",
  "Oil spill",
  "Marine pollution",
  "Coastal flooding",
  "Red tide",
];

function matchesHazard(text: string, filter: HazardFilter) {
  if (filter === "All posts") return true;

  const patterns: Record<Exclude<HazardFilter, "All posts">, RegExp> = {
    "Oil spill": /\boil spill\b|\boil slick\b/i,
    "Marine pollution":
      /\bmarine pollution\b|\bocean pollution\b|\bsea pollution\b|\bplastic waste\b/i,
    "Coastal flooding": /\bcoastal flooding\b|\bcoastal flood\b|\bstorm surge\b/i,
    "Red tide": /\bred tide\b|\balgal bloom\b/i,
  };

  return patterns[filter].test(text);
}

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function SocialMediaPage() {
  const { posts, lastUpdated, savePosts } = useSocialMediaFeed();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<HazardFilter>("All posts");
  const [search, setSearch] = useState("");

  async function refreshPosts() {
    setLoading(true);
    setError("");

    try {
      const result = await fetchBlueskyPosts();
      savePosts(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch Bluesky posts.");
    } finally {
      setLoading(false);
    }
  }

  const filteredPosts = (posts ?? []).filter((post) => {
    const matchesCategory = matchesHazard(post.text, filter);
    const query = search.trim().toLowerCase();

    const matchesSearch =
      !query ||
      post.text.toLowerCase().includes(query) ||
      post.author.toLowerCase().includes(query) ||
      post.handle.toLowerCase().includes(query);

    return matchesCategory && matchesSearch;
  });

  const categories = [
    { label: "Oil spill", pattern: /\boil spill\b|\boil slick\b/i },
    {
      label: "Marine pollution",
      pattern: /\bmarine pollution\b|\bocean pollution\b|\bsea pollution\b|\bplastic waste\b/i,
    },
    {
      label: "Coastal flooding",
      pattern: /\bcoastal flooding\b|\bcoastal flood\b|\bstorm surge\b/i,
    },
    { label: "Red tide", pattern: /\bred tide\b|\balgal bloom\b/i },
  ];

  const detectedCount = (posts ?? []).filter((post) =>
    categories.some((category) => category.pattern.test(post.text)),
  ).length;

  return (
    <main className="min-h-screen bg-[#031922] text-[#dcebed]">
      <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-teal-400">
              OceanSentinel / Monitoring
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Social Media</h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#91aeb8]">
              Monitor public Bluesky discussions for potential ocean and coastal hazards. Posts are
              unverified signals, not confirmed incidents.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshPosts}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-medium text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span aria-hidden="true">{loading ? "◌" : "↻"}</span>
            {loading ? "Fetching posts..." : "Refresh feed"}
          </button>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard
            label="Posts fetched"
            value={posts === null ? "—" : String(posts.length)}
            note="From the latest search request"
          />

          <MetricCard
            label="Potential hazard matches"
            value={posts === null ? "—" : String(detectedCount)}
            note="Matched by local keyword filters"
          />

          <MetricCard
            label="Feed status"
            value={
              loading ? "Updating" : error ? "Error" : posts === null ? "Not loaded" : "Loaded"
            }
            note={
              lastUpdated ? `Last updated at ${lastUpdated}` : "Refresh to retrieve public posts"
            }
          />
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-900 bg-[#291b22] p-4 text-sm text-red-200"
          >
            <p className="font-semibold">Couldn't refresh the feed</p>
            <p className="mt-1 break-words">{error}</p>

            <button
              type="button"
              onClick={refreshPosts}
              className="mt-3 font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        )}

        <section className="rounded-xl border border-[#1b3c48] bg-[#0a222d] p-4 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Public post feed</h2>

              <p className="mt-1 text-sm text-[#91aeb8]">
                Source: Bluesky · Public search · Read-only
              </p>
            </div>

            <div className="w-full lg:max-w-sm">
              <label
                htmlFor="post-search"
                className="mb-1.5 block text-sm font-medium text-[#c0d6dc]"
              >
                Search posts
              </label>

              <input
                id="post-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search text or author..."
                className="w-full rounded-lg border border-[#31515d] bg-[#061c26] px-3 py-2.5 text-sm text-[#dcebed] outline-none placeholder:text-[#75929d] focus:border-teal-500 focus:ring-2 focus:ring-teal-900"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                aria-pressed={filter === item}
                className={`rounded-full border px-3.5 py-2 text-sm transition ${
                  filter === item
                    ? "border-teal-600 bg-teal-700 text-white"
                    : "border-[#31515d] bg-[#061c26] text-[#b5cbd1] hover:border-teal-500 hover:text-white"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between border-b border-[#1b3c48] pb-3 text-sm text-[#91aeb8]">
            <span>{filteredPosts.length} posts displayed</span>
            <span>Newest first</span>
          </div>

          {posts === null && !loading && !error && (
            <div className="py-14 text-center">
              <p className="font-medium text-[#dcebed]">Your feed is ready</p>
              <p className="mt-2 text-sm text-[#91aeb8]">
                Select Refresh feed to retrieve public posts.
              </p>
            </div>
          )}

          {loading && posts === null && (
            <p className="py-12 text-center text-sm text-[#91aeb8]">Connecting to Bluesky...</p>
          )}

          {posts !== null && filteredPosts.length === 0 && (
            <div className="py-14 text-center">
              <p className="font-medium text-[#dcebed]">No matching posts</p>
              <p className="mt-2 text-sm text-[#91aeb8]">
                Try another category or search term, or refresh the feed.
              </p>
            </div>
          )}

          <div className="divide-y divide-[#173641]">
            {filteredPosts.map((post) => {
              const matchedCategories = categories
                .filter((category) => category.pattern.test(post.text))
                .map((category) => category.label);

              return (
                <article
                  key={post.uri}
                  className="my-3 rounded-xl border border-[#1b3c48] bg-[#0a222d] p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-[#dcebed]">{post.author}</p>

                      <p className="mt-0.5 break-all text-xs text-[#91aeb8]">@{post.handle}</p>
                    </div>

                    <span className="w-fit shrink-0 rounded-full border border-amber-800 bg-amber-950/60 px-3 py-1 text-xs font-medium text-amber-300">
                      Unverified signal
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#c0d6dc]">
                    {post.text}
                  </p>

                  {matchedCategories.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {matchedCategories.map((category) => (
                        <span
                          key={category}
                          className="rounded-md border border-teal-900 bg-teal-950/60 px-2.5 py-1 text-xs font-medium text-teal-300"
                        >
                          {category}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-col gap-2 text-xs text-[#91aeb8] sm:flex-row sm:items-center sm:justify-between">
                    <time dateTime={post.createdAt}>Posted {formatDate(post.createdAt)}</time>

                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-teal-400 underline underline-offset-4 hover:text-teal-300"
                    >
                      View original post ↗
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <p className="text-xs leading-5 text-[#7897a2]">
          This feed uses keyword-based filtering of public search results. It does not establish
          whether a claim is true, determine the post's geographic location, or create or update an
          OceanSentinel incident.
        </p>
      </div>
    </main>
  );
}

function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-[#1b3c48] bg-[#0a222d] p-5">
      <p className="text-sm font-medium text-[#91aeb8]">{label}</p>

      <p className="mt-3 text-3xl font-semibold tracking-tight text-[#dcebed]">{value}</p>

      <p className="mt-2 text-xs leading-5 text-[#91aeb8]">{note}</p>
    </div>
  );
}
