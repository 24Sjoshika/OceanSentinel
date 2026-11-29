
import { useSyncExternalStore } from "react";
import type { fetchBlueskyPosts } from "@/lib/incidents.functions";

type Posts = Awaited<ReturnType<typeof fetchBlueskyPosts>>;

type FeedState = {
  posts: Posts | null;
  lastUpdated: string | null;
};

let state: FeedState = {
  posts: null,
  lastUpdated: null,
};

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

function updateFeed(next: FeedState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function useSocialMediaFeed() {
  const feed = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    ...feed,
    savePosts(posts: Posts) {
      updateFeed({
        posts,
        lastUpdated: new Date().toLocaleTimeString(),
      });
    },
  };
}
