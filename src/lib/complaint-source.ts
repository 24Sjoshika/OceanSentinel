const SOCIAL_MEDIA_PREFIX = "[Social media complaint]\n";

export function socialComplaintDescription(description: string) {
  return SOCIAL_MEDIA_PREFIX + description.trim();
}

export function complaintTextForAnalysis(description: string) {
  return description.startsWith(SOCIAL_MEDIA_PREFIX)
    ? description.slice(SOCIAL_MEDIA_PREFIX.length)
    : description;
}
