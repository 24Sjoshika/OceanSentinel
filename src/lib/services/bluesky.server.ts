export type BlueskyPost = {
  uri: string;
  cid: string;
  text: string;
  createdAt: string;
  author: string;
  handle: string;
  url: string;
  languages: string[];
};

type BlueskyApiPost = {
  uri?: string;
  cid?: string;
  author?: {
    displayName?: string;
    handle?: string;
  };
  record?: {
    text?: string;
    createdAt?: string;
    langs?: string[];
  };
};

type BlueskySearchResponse = {
  posts?: BlueskyApiPost[];
};

const SEARCH_TERMS = [
  '"oil spill"',
  '"marine pollution"',
  '"coastal flooding"',
  '"coastal flood"',
  '"Marine Drive" flooding',
  '"high tide" Mumbai',
  '"red tide"',
  '"plastic waste" ocean',
];

export async function fetchBlueskyHazardPosts(): Promise<BlueskyPost[]> {
  const results = await Promise.all(
    SEARCH_TERMS.map(async (term) => {
      const params = new URLSearchParams({
        q: term,
        limit: "10",
        sort: "latest",
      });

      const response = await fetch(
        `https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?${params}`,
        {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(15000),
        },
      );

      if (!response.ok) {
        throw new Error(`Bluesky search failed (${response.status}) for ${term}`);
      }

      return (await response.json()) as BlueskySearchResponse;
    }),
  );

  const uniquePosts = new Map<string, BlueskyPost>();

  for (const result of results) {
    for (const post of result.posts ?? []) {
      const text = post.record?.text?.trim();
      const uri = post.uri;
      const cid = post.cid;
      const handle = post.author?.handle;
      const createdAt = post.record?.createdAt;

      if (!text || !uri || !cid || !handle || !createdAt) continue;

      // Keep only posts that mention at least one relevant hazard term.
      const hazardPattern =
        /\boil[\s-]?spill\b|\boil slick\b|\bmarine pollution\b|\bcoastal[\s-]?flood(?:ing)?\b|\bred tide\b|\bplastic waste\b|\bocean pollution\b|\bsea pollution\b|\bhigh tide\b|\bwaterlogging\b/i;

      if (!hazardPattern.test(text)) continue;

      const rkey = uri.split("/").at(-1);
      if (!rkey) continue;

      uniquePosts.set(uri, {
        uri,
        cid,
        text,
        createdAt,
        author: post.author?.displayName || handle,
        handle,
        url: `https://bsky.app/profile/${encodeURIComponent(handle)}/post/${encodeURIComponent(rkey)}`,
        languages: post.record?.langs ?? [],
      });
    }
  }

  return [...uniquePosts.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
