import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { jsonLd } from "@/lib/json-ld";

describe("jsonLd", () => {
  it("cannot close the script tag, whatever a name contains", () => {
    const hostile = "</script><img src=x onerror=alert(1)> & <!-- ";
    const output = jsonLd({ name: hostile, nested: [{ name: hostile }] });

    assert.ok(!output.includes("<"));
    assert.ok(!output.includes(">"));
    assert.ok(!output.includes("&"));
    assert.ok(!/<\/script/i.test(output));
  });

  it("parses back to exactly the original data", () => {
    const value = {
      name: "</script> & <b>Ada</b> \u2028 \u2029 \"quoted\"",
      list: [1, null, true, { "@type": "Person" }],
    };

    assert.deepEqual(JSON.parse(jsonLd(value)), value);
  });

  it("escapes the line separators JSON allows but older scripts reject", () => {
    const output = jsonLd({ name: String.fromCharCode(0x2028, 0x2029) });

    assert.ok(!output.includes(String.fromCharCode(0x2028)));
    assert.ok(!output.includes(String.fromCharCode(0x2029)));
  });

  it("leaves ordinary structured data readable", () => {
    assert.equal(
      jsonLd({ "@type": "WebPage", name: "Shadowrun FPS" }),
      '{"@type":"WebPage","name":"Shadowrun FPS"}',
    );
  });
});
