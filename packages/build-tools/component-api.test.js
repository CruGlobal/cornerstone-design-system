import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getApiSections, renderApiMarkdown } from "./component-api.js";

const component = {
  tagName: "cs-fixture",
  events: [
    {
      name: "cs-hide",
      description: "Emitted when it closes.",
      cancelable: true,
    },
    {
      name: "cs-after-hide",
      description: "Emitted after it closes.",
      cancelable: false,
    },
    { name: "focus", description: "Emitted when it gains focus." },
  ],
};

describe("the Events section of the component API", () => {
  const events = getApiSections(component).find(
    (section) => section.id === "events"
  );

  it("has a Cancelable column", () => {
    assert.deepEqual(events.columns, ["Name", "Description", "Cancelable"]);
  });

  it("says Yes or No from the manifest, and a dash where the manifest does not say", () => {
    assert.deepEqual(
      events.rows.map((row) => [row[0].code, row[2].text]),
      [
        ["cs-hide", "Yes"],
        ["cs-after-hide", "No"],
        ["focus", "—"],
      ]
    );
  });

  it("carries the column into the agent files' markdown", () => {
    const markdown = renderApiMarkdown(component);

    assert.match(markdown, /\| Name \| Description \| Cancelable \|/);
    assert.match(
      markdown,
      /\| `cs-hide` \| Emitted when it closes\. \| Yes \|/
    );
  });
});
