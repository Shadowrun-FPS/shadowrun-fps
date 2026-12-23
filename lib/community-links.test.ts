import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DISCORD_APP_HREF,
  DISCORD_INVITE_HREF,
  getDiscordAppHref,
} from "@/lib/community-links";

describe("getDiscordAppHref", () => {
  it("maps the community invite to the Discord app", () => {
    assert.equal(getDiscordAppHref(DISCORD_INVITE_HREF), DISCORD_APP_HREF);
  });

  it("maps discord.com invite URLs", () => {
    assert.equal(
      getDiscordAppHref("https://discord.com/invite/Ud679Q4HDq"),
      DISCORD_APP_HREF,
    );
  });

  it("maps channel URLs so changelog links can open in the app", () => {
    assert.equal(
      getDiscordAppHref(
        "https://discord.com/channels/930362820627943495/1569200453676175411",
      ),
      "discord://discord.com/channels/930362820627943495/1569200453676175411",
    );
  });

  it("keeps an existing discord:// URL", () => {
    assert.equal(getDiscordAppHref(DISCORD_APP_HREF), DISCORD_APP_HREF);
  });

  it("returns undefined for unrelated URLs", () => {
    assert.equal(getDiscordAppHref("https://www.shadowrunfps.com/download"), undefined);
  });
});
