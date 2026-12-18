import type { RankedMatchSeries } from "@/types";

const requests = new Map<string, Promise<RankedMatchSeries>>();

/**
 * One series with its scoreboards, fetched once per visit.
 * The game count is part of the address so that a series which has gained a
 * game is not answered from an older cached copy.
 */
export function loadSeriesDetail(id: string, gameCount: number): Promise<RankedMatchSeries> {
  const url = `/api/matches/${encodeURIComponent(id)}?games=${gameCount}`;
  let request = requests.get(url);
  if (!request) {
    request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Failed to fetch series: ${response.status}`);
      return response.json() as Promise<RankedMatchSeries>;
    });
    // A failed request is forgotten so that trying again really tries again.
    request.catch(() => requests.delete(url));
    requests.set(url, request);
  }
  return request;
}
