import { request as httpsRequest } from "node:https";

const DEFAULT_ALLOWED_HOSTS = ["test-downloads.shadowrunfps.com"] as const;

function extraAllowedHosts(): string[] {
  const raw = process.env.RANKED_LEADERBOARD_HOSTS;
  if (!raw?.trim()) return [];
  return raw
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]"
  ) {
    return true;
  }

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;

  const octets = ipv4.slice(1).map(Number);
  if (octets.some((octet) => octet > 255)) return true;

  const [first, second] = octets;
  if (first === 10 || first === 127 || first === 0) return true;
  if (first === 169 && second === 254) return true;
  if (first === 192 && second === 168) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  return false;
}

function allowedHosts(): Set<string> {
  const hosts = new Set<string>([...DEFAULT_ALLOWED_HOSTS, ...extraAllowedHosts()]);
  for (const envUrl of [
    process.env.RANKED_LEADERBOARD_URL,
    process.env.RANKED_MATCHES_URL,
  ]) {
    const trimmed = envUrl?.trim();
    if (!trimmed) continue;
    try {
      const envHost = new URL(trimmed).hostname.toLowerCase();
      if (!isBlockedHostname(envHost)) hosts.add(envHost);
    } catch {
      // Invalid env URL is rejected later by assertSafeRankedUrl.
    }
  }
  return hosts;
}

export function assertSafeRankedUrl(rawUrl: string, label: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`${label} URL is invalid.`);
  }

  if (parsed.protocol !== "https:") {
    throw new Error(`${label} URL must use HTTPS.`);
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isBlockedHostname(hostname) || !allowedHosts().has(hostname)) {
    throw new Error(`${label} host is not allowed.`);
  }

  return parsed;
}

function isJsonContentType(contentType: string | null, url: URL): boolean {
  if (!contentType) return url.pathname.toLowerCase().endsWith(".json");
  const type = contentType.split(";")[0].trim().toLowerCase();
  return (
    type === "application/json" ||
    type === "text/json" ||
    type === "application/octet-stream"
  );
}

type RankedDownload = {
  status: number;
  contentType: string | null;
  body: Buffer;
};

function headerRecord(headers: HeadersInit): Record<string, string> {
  const record: Record<string, string> = {};
  new Headers(headers).forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

function downloadWithNextCache(
  url: URL,
  headers: HeadersInit,
  signal: AbortSignal,
): Promise<RankedDownload> {
  return fetch(url, {
    method: "GET",
    headers,
    signal,
    redirect: "error",
    next: { revalidate: 60 },
  }).then(async (response) => ({
    status: response.status,
    contentType: response.headers.get("content-type"),
    body: Buffer.from(await response.arrayBuffer()),
  }));
}

// Next's data cache refuses a single entry over 2MB. Node's HTTPS client is
// outside that cache, so a larger feed can still be fetched during static
// generation. Callers keep their own short-lived copy.
function downloadWithoutDataCache(
  url: URL,
  headers: HeadersInit,
  signal: AbortSignal,
  maxBytes: number,
): Promise<RankedDownload> {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      { method: "GET", headers: headerRecord(headers), signal },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          response.resume();
          reject(new Error("Upstream responded with a redirect."));
          return;
        }

        const chunks: Buffer[] = [];
        let received = 0;
        response.on("data", (chunk: Buffer) => {
          received += chunk.byteLength;
          if (received > maxBytes) {
            response.destroy();
            reject(new Error("Upstream payload is too large."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => {
          const contentTypeHeader = response.headers["content-type"];
          resolve({
            status,
            contentType: Array.isArray(contentTypeHeader)
              ? (contentTypeHeader[0] ?? null)
              : (contentTypeHeader ?? null),
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    request.on("error", reject);
    request.end();
  });
}

export async function fetchRankedJson(
  url: URL,
  options: { timeoutMs: number; maxBytes: number; label: string; dataCache?: boolean },
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const headers: HeadersInit = { Accept: "application/json" };
    const token = process.env.RANKED_LEADERBOARD_TOKEN?.trim();
    if (token) headers.Authorization = `Bearer ${token}`;

    const downloaded =
      options.dataCache === false
        ? await downloadWithoutDataCache(url, headers, controller.signal, options.maxBytes)
        : await downloadWithNextCache(url, headers, controller.signal);

    if (downloaded.status < 200 || downloaded.status >= 300) {
      throw new Error(`Upstream responded ${downloaded.status}`);
    }

    if (downloaded.body.byteLength > options.maxBytes) {
      throw new Error("Upstream payload is too large.");
    }

    if (!isJsonContentType(downloaded.contentType, url)) {
      throw new Error("Upstream did not return JSON.");
    }

    return JSON.parse(downloaded.body.toString("utf8")) as unknown;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`${options.label} timed out.`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
