// src/index.ts
import { declare } from "@babel/helper-plugin-utils";
import * as t from "@babel/types";
import path from "path";
var INTRINSIC_ELEMENTS = /* @__PURE__ */ new Set([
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
  "wbr"
]);
function getTagName(node) {
  if (t.isJSXIdentifier(node.name)) {
    return node.name.name;
  }
  return null;
}
function hasAttribute(node, name) {
  return node.attributes.some(
    (attr) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === name
  );
}
function isDynamicProp(attr) {
  if (!attr.value) return false;
  if (t.isJSXExpressionContainer(attr.value)) {
    return !t.isStringLiteral(attr.value.expression);
  }
  return false;
}
function elementHasDynamicContent(element) {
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
function makeStringAttr(name, value) {
  return t.jsxAttribute(t.jsxIdentifier(name), t.stringLiteral(value));
}
function relativePath(filename, root) {
  const rel = path.relative(root, filename);
  return rel.split(path.sep).join("/");
}
function shouldExclude(filename, exclude) {
  if (filename.includes("node_modules")) return true;
  return exclude.some((pattern) => pattern.test(filename));
}
var index_default = declare((api, opts = {}) => {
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
      JSXOpeningElement(path2, state) {
        const filename = state.file?.opts?.filename;
        if (!filename || shouldExclude(filename, exclude)) return;
        const node = path2.node;
        const tagName = getTagName(node);
        if (!tagName || !INTRINSIC_ELEMENTS.has(tagName)) return;
        if (hasAttribute(node, attrSource)) return;
        const loc = node.loc;
        if (!loc) return;
        const relFile = relativePath(filename, root);
        const sourceValue = `${relFile}:${loc.start.line}:${loc.start.column}`;
        const parent = path2.parentPath;
        const isDynamic = t.isJSXElement(parent.node) && elementHasDynamicContent(parent.node);
        const attrs = [
          makeStringAttr(attrSource, sourceValue),
          makeStringAttr(attrTag, tagName)
        ];
        if (isDynamic) {
          attrs.push(makeStringAttr(attrDynamic, "true"));
        }
        node.attributes.push(...attrs);
      }
    }
  };
});
export {
  index_default as default
};
