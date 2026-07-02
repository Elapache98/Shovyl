import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyStyleChange,
  applyStyleChanges,
  detectEditTarget,
  parseLocation,
  propertyToTailwindClass,
} from "../src/index.js";

describe("@shovel/core", () => {
  it("parses location attributes", () => {
    const loc = parseLocation("src/Button.tsx:14:6");
    assert.equal(loc.file, "src/Button.tsx");
    assert.equal(loc.line, 14);
    assert.equal(loc.column, 6);
  });

  it("detects inline style target", () => {
    const source = `export function Card() {
  return <div style={{ color: "red" }}>Hi</div>;
}`;
    const target = detectEditTarget(source, { file: "x", line: 2, column: 9 });
    assert.equal(target, "inline");
  });

  it("detects className target", () => {
    const source = `export function Card() {
  return <button className="px-4 py-2">Save</button>;
}`;
    const target = detectEditTarget(source, { file: "x", line: 2, column: 9 });
    assert.equal(target, "className");
  });

  it("applies inline style changes", () => {
    const source = `export function Card() {
  return <div style={{ color: "red" }}>Hi</div>;
}`;
    const updated = applyStyleChange(
      source,
      { file: "x", line: 2, column: 9 },
      { property: "padding-top", value: "16px" },
    );
    assert.match(updated, /paddingTop:\s*"16px"/);
  });

  it("applies tailwind className changes", () => {
    const source = `export function Card() {
  return <button className="px-4 py-2">Save</button>;
}`;
    const updated = applyStyleChange(
      source,
      { file: "x", line: 2, column: 9 },
      { property: "padding-top", value: "20px" },
    );
    assert.match(updated, /pt-\[20px\]/);
  });

  it("maps color to text utility", () => {
    assert.equal(propertyToTailwindClass("color", "#333"), "text-[#333]");
  });
});
