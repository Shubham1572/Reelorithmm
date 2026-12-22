import review1 from "../Assets/Review/1.webp";
import review2 from "../Assets/Review/2.webp";
import review3 from "../Assets/Review/3.webp";

export interface ReviewItem {
  id: string | number;
  name: string;
  role: string;
  image?: string;
  review: string;
  rating: number;
  createdAt: string;
  verified?: boolean;
}

export interface ReviewStats {
  totalReviews: number;
  averageRating: number;
  satisfactionPercentage: number;
  ratingDistribution?: Record<number, number>;
}

export interface InquiryItem {
  id: string;
  name: string;
  phone: string;
  email: string;
  projectType: string;
  projectDetails: string;
  createdAt: string;
  status: "new" | "contacted" | "completed";
}

const INQUIRIES_STORAGE_KEY = "reelorithmm_inquiries_v1";

/**
 * Static baseline testimonials displayed immediately and merged with dynamic API reviews.
 */
export const STATIC_REVIEWS: ReviewItem[] = [
  {
    id: "static-1",
    name: "Hasti Vora",
    role: "Podcaster",
    image: review1,
    review:
      "The podcast video quality is incredible! Professional editing, perfect lighting, and the final reels helped grow our audience significantly. Highly recommend for any content creator.",
    rating: 5,
    createdAt: "2025-01-01T00:00:00.000Z",
    verified: true,
  },
  {
    id: "static-2",
    name: "Yagnadeepsinh Sarvaiya",
    role: "Entrepreneur",
    image: review2,
    review:
      "The quality and creativity exceeded all expectations. This videographer truly understands luxury branding and storytelling.",
    rating: 5,
    createdAt: "2025-01-02T00:00:00.000Z",
    verified: true,
  },
  {
    id: "static-3",
    name: "Delight Photography",
    role: "Studio & Photographer",
    image: review3,
    review:
      "Outstanding collaboration! The video editing and color grading perfectly complemented our photography. The final product was breathtaking and our clients loved it. A true professional who understands visual storytelling.",
    rating: 5,
    createdAt: "2025-01-03T00:00:00.000Z",
    verified: true,
  },
];

function normalizeReviewKey(item: Pick<ReviewItem, "name" | "review">): string {
  return `${item.name.trim().toLowerCase()}::${item.review.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

/**
 * Merges dynamic API reviews with static baseline reviews.
 * - Dynamic reviews appear first (newest first).
 * - Deduplicates matching reviews by normalized name + review text.
 * - Preserves bundled static portrait images when matching DB records omit them.
 */
export function mergeReviews(
  dynamicReviews: ReviewItem[],
  staticReviews: ReviewItem[] = STATIC_REVIEWS
): ReviewItem[] {
  const staticImageMap = new Map<string, string | undefined>();
  for (const s of staticReviews) {
    staticImageMap.set(normalizeReviewKey(s), s.image);
  }

  const seen = new Set<string>();
  const merged: ReviewItem[] = [];

  for (const r of dynamicReviews) {
    const key = normalizeReviewKey(r);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...r,
      image: r.image || staticImageMap.get(key),
    });
  }

  for (const s of staticReviews) {
    const key = normalizeReviewKey(s);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(s);
  }

  return merged;
}

export function calculateReviewStats(reviews: ReviewItem[]): ReviewStats {
  const total = reviews.length;
  if (total === 0) {
    return {
      totalReviews: 0,
      averageRating: 0,
      satisfactionPercentage: 0,
      ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    };
  }
  const sum = reviews.reduce((acc, r) => acc + (r.rating || 5), 0);
  const avg = sum / total;
  const highRatings = reviews.filter((r) => r.rating >= 4).length;
  const satPct = Math.round((highRatings / total) * 100);

  return {
    totalReviews: total,
    averageRating: parseFloat(avg.toFixed(1)),
    satisfactionPercentage: satPct,
    ratingDistribution: {
      5: reviews.filter((r) => r.rating === 5).length,
      4: reviews.filter((r) => r.rating === 4).length,
      3: reviews.filter((r) => r.rating === 3).length,
      2: reviews.filter((r) => r.rating === 2).length,
      1: reviews.filter((r) => r.rating === 1).length,
    },
  };
}

/**
 * Fetch reviews directly from the MongoDB-backed API.
 * Ensures fresh data with no-store caching to support multi-user consistency.
 */
export async function fetchReviewsFromApi(): Promise<{ reviews: ReviewItem[]; stats: ReviewStats }> {
  try {
    const response = await fetch("/api/reviews", {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });

    if (response.ok) {
      const data = await response.json();
      if (data.success && Array.isArray(data.reviews)) {
        const merged = mergeReviews(data.reviews, STATIC_REVIEWS);
        return {
          reviews: merged,
          stats: calculateReviewStats(merged),
        };
      }
    } else {
      console.warn("[Reviews] Failed to fetch reviews:", response.status, response.statusText);
    }
  } catch (e: any) {
    console.error("[Reviews] Network error fetching reviews from API:", e?.message || e);
  }

  // Fallback to static testimonials if database is unavailable or empty
  return {
    reviews: STATIC_REVIEWS,
    stats: calculateReviewStats(STATIC_REVIEWS),
  };
}

/**
 * Submit dynamic user review to MongoDB via the /api/reviews endpoint.
 * STRICT: Does NOT fall back to localStorage. Throws an explicit error if database save fails.
 */
export async function submitReviewToApi(payload: {
  name: string;
  occupation?: string;
  email: string;
  rating: number;
  review: string;
  avatarUrl?: string;
}): Promise<{ review: ReviewItem; stats: ReviewStats }> {
  let response: Response;

  try {
    response = await fetch("/api/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (netErr: any) {
    throw new Error("Unable to connect to the server. Please check your internet connection.");
  }

  let data: any = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok || !data.success) {
    const errorMessage =
      data.error ||
      data.message ||
      (response.status === 503
        ? "Database is temporarily unavailable. Please try again in a few moments."
        : `Submission failed (${response.status})`);
    throw new Error(errorMessage);
  }

  if (!data.review) {
    throw new Error("Server did not return the saved review document.");
  }

  return {
    review: data.review,
    stats: data.stats || calculateReviewStats([data.review]),
  };
}

export function saveInquiry(inquiryData: Omit<InquiryItem, "id" | "createdAt" | "status">): InquiryItem {
  const inquiry: InquiryItem = {
    ...inquiryData,
    id: `inq-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: "new",
  };
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(INQUIRIES_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      list.unshift(inquiry);
      localStorage.setItem(INQUIRIES_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error("Error saving inquiry to localStorage", e);
    }
  }
  return inquiry;
}

export function getStoredInquiries(): InquiryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(INQUIRIES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
