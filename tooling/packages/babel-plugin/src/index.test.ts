import { describe, expect, it } from "vitest";
import { transformSync } from "@babel/core";
import shovelPlugin from "./index.js";

const transform = (code: string, filename = "/project/src/Button.tsx") =>
  transformSync(code, {
    filename,
    plugins: [[shovelPlugin, { root: "/project" }]],
    presets: [["@babel/preset-react", { runtime: "automatic" }], "@babel/preset-typescript"],
  })?.code ?? "";

describe("@shovel/babel-plugin", () => {
  it("stamps intrinsic elements with source attributes", () => {
    const result = transform(`export function Button() {
  return <button className="px-4 py-2">Save</button>;
}`);
    expect(result).toContain('data-shovel-source="src/Button.tsx:');
    expect(result).toContain('data-shovel-tag="button"');
  });

  it("skips custom components", () => {
    const result = transform(`export function Page() {
  return <Card><div>Hello</div></Card>;
}`);
    expect(result).not.toContain('data-shovel-tag="Card"');
    expect(result).toContain('data-shovel-tag="div"');
  });

  it("marks dynamic className as dynamic", () => {
    const result = transform(`export function Button({ active }: { active: boolean }) {
  return <button className={active ? "on" : "off"}>Save</button>;
}`);
    expect(result).toContain('data-shovel-dynamic="true"');
  });

  it("marks expression children as dynamic", () => {
    const result = transform(`export function Greeting({ name }: { name: string }) {
  return <span>{name}</span>;
}`);
    expect(result).toContain('data-shovel-dynamic="true"');
  });

  it("does not duplicate attributes", () => {
    const result = transform(`export function Button() {
  return <button data-shovel-source="existing">Save</button>;
}`);
    const matches = result.match(/data-shovel-source/g) ?? [];
    expect(matches).toHaveLength(1);
  });
});
