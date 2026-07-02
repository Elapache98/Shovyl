import { declare } from "@babel/helper-plugin-utils";
import type { ConfigAPI, PluginPass } from "@babel/core";
import type { NodePath } from "@babel/traverse";
import type { JSXAttribute, JSXElement, JSXOpeningElement } from "@babel/types";
import * as t from "@babel/types";
import path from "node:path";

const INTRINSIC_ELEMENTS = new Set([
  "a",
  "abbr",
  "address",
  "area",
  "article",
  "aside",
  "audio",
  "b",
  "base",
  "bdi",
  "bdo",
  "blockquote",
  "body",
  "br",
  "button",
  "canvas",
  "caption",
  "cite",
  "code",
  "col",
  "colgroup",
  "data",
  "datalist",
  "dd",
  "del",
  "details",
  "dfn",
  "dialog",
  "div",
  "dl",
  "dt",
  "em",
  "embed",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "hgroup",
  "hr",
  "html",
  "i",
  "iframe",
  "img",
  "input",
  "ins",
  "kbd",
  "label",
  "legend",
  "li",
  "link",
  "main",
  "map",
  "mark",
  "menu",
  "meta",
  "meter",
  "nav",
  "noscript",
  "object",
  "ol",
  "optgroup",
  "option",
  "output",
  "p",
  "picture",
  "pre",
  "progress",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "script",
  "section",
  "select",
  "slot",
  "small",
  "source",
  "span",
  "strong",
  "style",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "template",
  "textarea",
  "tfoot",
  "th",
  "thead",
  "time",
  "title",
  "tr",
  "track",
  "u",
  "ul",
  "var",
  "video",
  "wbr",
]);

export interface ShovelBabelPluginOptions {
  root?: string;
  attributePrefix?: string;
  exclude?: RegExp[];
}

function getTagName(node: JSXOpeningElement): string | null {
  if (t.isJSXIdentifier(node.name)) {
    return node.name.name;
  }
  return null;
}

function hasAttribute(node: JSXOpeningElement, name: string): boolean {
  return node.attributes.some(
    (attr) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === name,
  );
}

function isDynamicProp(attr: JSXAttribute): boolean {
  if (!attr.value) return false;
  if (t.isJSXExpressionContainer(attr.value)) {
    return !t.isStringLiteral(attr.value.expression);
  }
  return false;
}

function elementHasDynamicContent(element: JSXElement): boolean {
  for (const child of element.children) {
    if (t.isJSXExpressionContainer(child)) {
      if (!t.isStringLiteral(child.expression) && !t.isJSXEmptyExpression(child.expression)) {
        return true;
      }
    }
    if (t.isJSXSpreadChild(child)) {
      return true;
    }
  }

  for (const attr of element.openingElement.attributes) {
    if (!t.isJSXAttribute(attr) || !t.isJSXIdentifier(attr.name)) continue;
    const propName = attr.name.name;
    if (propName === "className" || propName === "style") {
      if (isDynamicProp(attr)) return true;
    }
  }

  return false;
}

function makeStringAttr(name: string, value: string): t.JSXAttribute {
  return t.jsxAttribute(t.jsxIdentifier(name), t.stringLiteral(value));
}

function relativePath(filename: string, root: string): string {
  const rel = path.relative(root, filename);
  return rel.split(path.sep).join("/");
}

function shouldExclude(filename: string, exclude: RegExp[]): boolean {
  if (filename.includes("node_modules")) return true;
  return exclude.some((pattern) => pattern.test(filename));
}

export default declare((api: ConfigAPI, opts: ShovelBabelPluginOptions = {}) => {
  api.assertVersion("^7.0.0");

  const root = opts.root ?? process.cwd();
  const prefix = opts.attributePrefix ?? "data-shovel";
  const exclude = opts.exclude ?? [];

  const attrSource = `${prefix}-source`;
  const attrTag = `${prefix}-tag`;
  const attrDynamic = `${prefix}-dynamic`;

  return {
    name: "shovel-source-location",
    visitor: {
      JSXOpeningElement(path: NodePath<JSXOpeningElement>, state: PluginPass) {
        const filename = state.file?.opts?.filename;
        if (!filename || shouldExclude(filename, exclude)) return;

        const node = path.node;
        const tagName = getTagName(node);
        if (!tagName || !INTRINSIC_ELEMENTS.has(tagName)) return;

        if (hasAttribute(node, attrSource)) return;

        const loc = node.loc;
        if (!loc) return;

        const relFile = relativePath(filename, root);
        const sourceValue = `${relFile}:${loc.start.line}:${loc.start.column}`;

        const parent = path.parentPath;
        const isDynamic =
          t.isJSXElement(parent.node) && elementHasDynamicContent(parent.node);

        const attrs = [
          makeStringAttr(attrSource, sourceValue),
          makeStringAttr(attrTag, tagName),
        ];

        if (isDynamic) {
          attrs.push(makeStringAttr(attrDynamic, "true"));
        }

        node.attributes.push(...attrs);
      },
    },
  };
});
