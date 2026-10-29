// ============================================================================
// FILE: src/lib/sentinel/social-types.ts
// PURPOSE: Strict TypeScript types for automated social micro-announcements
//          on X (Twitter) and student Reddit communities (Subphase 3.4).
// ============================================================================

export type SocialPlatform = "TWITTER" | "REDDIT";

export type SocialBroadcastStatus = "SENT" | "SIMULATED" | "SKIPPED" | "FAILED";

export interface TwitterPostPayload {
  /** The final tweet text strictly constrained to 280 characters */
  text: string;

  /** Effective character count following Twitter t.co URL rules (URLs = 23 chars) */
  characterCount: number;

  /** Remaining characters out of 280 */
  remainingCharacters: number;

  /** Primary exam hashtags included in the tweet */
  hashtags: string[];

  /** Deep link pointing to PrepPlatform or Fast CDN Mirror */
  targetWebUrl: string;

  /** 1-Tap web intent URL (`https://twitter.com/intent/tweet?text=...`) */
  intentUrl: string;
}

export interface RedditPostPayload {
  /** Target student subreddit determined from exam name and category */
  subreddit: string;

  /** Formatted Reddit post title (e.g. "[Official Notice] UPSC CDS (II) 2024...") */
  title: string;

  /** Full Reddit Markdown selftext with tables, bold headers, and links */
  markdownBody: string;

  /** 1-Tap Reddit submit web intent URL (`https://www.reddit.com/r/.../submit?title=...`) */
  intentUrl: string;
}

export interface SocialBroadcastResult {
  /** Target social platform */
  platform: SocialPlatform;

  /** Broadcast execution outcome */
  status: SocialBroadcastStatus;

  /** External post ID (tweet ID or Reddit submission ID) */
  postId?: string;

  /** External live URL of the post or tweet */
  postUrl?: string;

  /** Subreddit name for Reddit broadcasts */
  targetSubreddit?: string;

  /** 1-Tap web intent URL for browser-based posting */
  intentUrl?: string;

  /** Timestamp of broadcast */
  broadcastedAt: string;

  /** Informative message or error description */
  reason?: string;
  error?: string;
}

export interface SocialBroadcastMetadata {
  twitter?: {
    tweetId: string;
    tweetUrl: string;
    broadcastedAt: string;
    isSimulated?: boolean;
  };
  reddit?: {
    redditPostId: string;
    redditUrl: string;
    subreddit: string;
    broadcastedAt: string;
    isSimulated?: boolean;
  };
}

export interface TwitterFormattingOptions {
  appUrl?: string;
  includeHashtags?: boolean;
  includeMirrorLink?: boolean;
  maxChars?: number;
}

export interface RedditFormattingOptions {
  appUrl?: string;
  customSubreddit?: string;
  includeCutoffs?: boolean;
  includeSyllabus?: boolean;
  includeCloudMirror?: boolean;
}
