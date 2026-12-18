import assert from "node:assert/strict";
import { test } from "node:test";

import { isGfwlFix, splitCommands } from "./faq-text";

const commands = (text: string) =>
  splitCommands(text).filter((part) => part.isCommand).map((part) => part.text);

test("picks out commands and paths without the punctuation around them", () => {
  assert.deepEqual(commands('Run the command "sfc/scannow" now.'), ["sfc/scannow"]);
  assert.deepEqual(commands("Open services.msc, then regedit."), ["services.msc", "regedit"]);
  assert.deepEqual(commands("Go to C:\\Users\\USERNAME\\AppData\\Local\\Microsoft\\Xlive."), [
    "C:\\Users\\USERNAME\\AppData\\Local\\Microsoft\\Xlive",
  ]);
  assert.deepEqual(commands("Type `ipconfig /flushdns` and press Enter"), ["ipconfig /flushdns"]);
});

test("keeps the surrounding words in order", () => {
  const text = "Open regedit as administrator";
  assert.equal(splitCommands(text).map((part) => part.text).join(""), text);
  assert.deepEqual(commands("Update your drivers"), []);
});

test("marks only the fixes that mention Games for Windows Live", () => {
  assert.equal(isGfwlFix({ title: 'Error "xlive.dll not found"' }), true);
  assert.equal(isGfwlFix({ title: "Login", list: ["Add GFWL to the firewall"] }), true);
  assert.equal(isGfwlFix({ title: "Performance Issues", list: ["Update drivers"] }), false);
});
