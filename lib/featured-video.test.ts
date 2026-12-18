import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildFeaturedEmbedUrl,
  extractYouTubeVideoId,
  getTwitchEmbedUrl,
  isBroadcastActive,
  parseHttpsUrl,
  parseTwitchChannel,
} from "@/lib/featured-video";

const ID = "nOTaO0QY39M";

describe("YouTube links", () => {
  it("reads the video ID from every common link shape", () => {
    for (const link of [
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?t=30`,
      `https://www.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/watch?feature=share&v=${ID}&t=1`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://music.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/live/${ID}?si=abc`,
      `youtube.com/watch?v=${ID}`,
      `  ${ID}  `,
    ]) {
      assert.equal(extractYouTubeVideoId(link), ID, link);
    }
  });

  it("rejects links with no valid ID or on other sites", () => {
    for (const link of [
      "",
      "https://www.youtube.com/",
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/watch?v=../../etc/passwd",
      "https://www.youtube.com/playlist?list=PL123",
      `https://evil.example/watch?v=${ID}`,
      `https://youtube.com.evil.example/watch?v=${ID}`,
      `javascript:alert(1)//youtu.be/${ID}`,
      "not a link",
    ]) {
      assert.equal(extractYouTubeVideoId(link), "", link);
    }
  });
});

describe("Twitch channels", () => {
  it("accepts names, @names and twitch.tv links, lowercased", () => {
    assert.equal(parseTwitchChannel("ShadowrunFPS"), "shadowrunfps");
    assert.equal(parseTwitchChannel("@ShadowrunFPS"), "shadowrunfps");
    assert.equal(parseTwitchChannel("https://www.twitch.tv/ShadowrunFPS/"), "shadowrunfps");
    assert.equal(parseTwitchChannel("twitch.tv/shadow_run?sr=a"), "shadow_run");
  });

  it("rejects anything that is not a channel name", () => {
    for (const text of ["", "abc", "a".repeat(26), "has space", "evil&parent=x.com", "a/b/c"]) {
      assert.equal(parseTwitchChannel(text), "", text);
    }
  });

  it("builds a preview that cannot autoplay or make sound", () => {
    const preview = new URL(getTwitchEmbedUrl("shadowrunfps", "example.com", { preview: true }));
    assert.equal(preview.searchParams.get("autoplay"), "false");
    assert.equal(preview.searchParams.get("muted"), "true");

    const live = new URL(getTwitchEmbedUrl("shadowrunfps", "example.com"));
    assert.equal(live.searchParams.get("autoplay"), null);
    assert.equal(live.searchParams.get("channel"), "shadowrunfps");
    assert.ok(live.searchParams.getAll("parent").includes("example.com"));
  });
});

describe("featured settings", () => {
  const base = { type: "none" as const, youtubeUrl: "", twitchChannel: "", title: "" };

  it("is active only when the saved source can play", () => {
    assert.equal(isBroadcastActive(base), false);
    assert.equal(isBroadcastActive({ ...base, type: "youtube", youtubeUrl: "garbage" }), false);
    assert.equal(isBroadcastActive({ ...base, type: "youtube", youtubeUrl: `https://youtu.be/${ID}` }), true);
    assert.equal(isBroadcastActive({ ...base, type: "twitch", twitchChannel: "abc" }), false);
    assert.equal(isBroadcastActive({ ...base, type: "twitch", twitchChannel: "shadowrunfps" }), true);
  });

  it("builds a privacy-friendly YouTube embed", () => {
    assert.equal(
      buildFeaturedEmbedUrl({ ...base, type: "youtube", youtubeUrl: `https://youtu.be/${ID}` }),
      `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
    );
  });
});

describe("links", () => {
  it("keeps https links and drops everything else", () => {
    assert.equal(parseHttpsUrl(" https://example.com/watch "), "https://example.com/watch");
    for (const text of ["", "http://example.com", "javascript:alert(1)", "example.com", "ftp://x.y"]) {
      assert.equal(parseHttpsUrl(text), "", text);
    }
  });
});
