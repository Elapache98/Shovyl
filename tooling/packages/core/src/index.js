/**
 * @typedef {{ file: string; line: number; column: number }} ShovelLocation
 * @typedef {{ property: string; value: string }} StyleChange
 */

const PROPERTY_PREFIX_MAP = {
  marginTop: "mt",
  marginRight: "mr",
  marginBottom: "mb",
  marginLeft: "ml",
  paddingTop: "pt",
  paddingRight: "pr",
  paddingBottom: "pb",
  paddingLeft: "pl",
  width: "w",
  height: "h",
  fontSize: "text",
  fontWeight: "font",
  borderRadius: "rounded",
  gap: "gap",
  top: "top",
  right: "right",
  bottom: "bottom",
  left: "left",
};

const KEBAB_MAP = {
  "margin-top": "marginTop",
  "margin-right": "marginRight",
  "margin-bottom": "marginBottom",
  "margin-left": "marginLeft",
  "padding-top": "paddingTop",
  "padding-right": "paddingRight",
  "padding-bottom": "paddingBottom",
  "padding-left": "paddingLeft",
  "font-size": "fontSize",
  "font-weight": "fontWeight",
  "border-radius": "borderRadius",
  color: "color",
  "background-color": "backgroundColor",
  width: "width",
  height: "height",
  display: "display",
  gap: "gap",
};

/**
 * @param {string} sourceAttr
 * @returns {ShovelLocation}
 */
export function parseLocation(sourceAttr) {
  const lastColon = sourceAttr.lastIndexOf(":");
  const secondLastColon = sourceAttr.lastIndexOf(":", lastColon - 1);
  if (secondLastColon === -1) {
    throw new Error(`Invalid shovel source attribute: ${sourceAttr}`);
  }

  return {
    file: sourceAttr.slice(0, secondLastColon),
    line: Number(sourceAttr.slice(secondLastColon + 1, lastColon)),
    column: Number(sourceAttr.slice(lastColon + 1)),
  };
}

/**
 * @param {string} property
 * @returns {string}
 */
export function toCamelCase(property) {
  if (KEBAB_MAP[property]) return KEBAB_MAP[property];
  return property.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
}

/**
 * @param {string} property
 * @param {string} value
 * @returns {string|null}
 */
export function propertyToTailwindClass(property, value) {
  const camel = toCamelCase(property);
  const prefix = PROPERTY_PREFIX_MAP[camel];

  if (prefix) {
    return `${prefix}-[${value}]`;
  }

  if (camel === "color") return `text-[${value}]`;
  if (camel === "backgroundColor") return `bg-[${value}]`;
  if (camel === "display") return value === "none" ? "hidden" : null;

  return null;
}

/**
 * @param {import('@babel/types').Node} node
 * @param {ShovelLocation} location
 * @returns {boolean}
 */
function matchesLocation(node, location) {
  if (!node.loc) return false;
  return node.loc.start.line === location.line && node.loc.start.column === location.column;
}

import { parse } from "@babel/parser";
import traverse from "@babel/traverse";
import generate from "@babel/generator";
import * as t from "@babel/types";
import { twMerge } from "tailwind-merge";

/**
 * @param {import('@babel/types').File} ast
 * @param {ShovelLocation} location
 * @returns {import('@babel/types').JSXOpeningElement|null}
 */
function findJsxOpeningElement(ast, location) {
  let found = null;

  traverse(ast, {
    JSXOpeningElement(path) {
      if (matchesLocation(path.node, location)) {
        found = path.node;
        path.stop();
      }
    },
  });

  return found;
}

/**
 * @param {import('@babel/types').JSXOpeningElement} opening
 * @returns {import('@babel/types').JSXAttribute|undefined}
 */
function getJsxAttribute(opening, name) {
  return opening.attributes.find(
    (attr) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === name,
  );
}

/**
 * @param {import('@babel/types').JSXAttribute|undefined} attr
 * @returns {string|null}
 */
function getStringAttributeValue(attr) {
  if (!attr?.value) return null;
  if (t.isStringLiteral(attr.value)) return attr.value.value;
  if (t.isJSXExpressionContainer(attr.value) && t.isStringLiteral(attr.value.expression)) {
    return attr.value.expression.value;
  }
  return null;
}

/**
 * @param {import('@babel/types').JSXOpeningElement} opening
 * @returns {"inline"|"className"|"unsupported"}
 */
function detectTargetFromOpening(opening) {
  const styleAttr = getJsxAttribute(opening, "style");
  if (styleAttr) {
    if (
      !styleAttr.value ||
      t.isStringLiteral(styleAttr.value) ||
      (t.isJSXExpressionContainer(styleAttr.value) &&
        t.isObjectExpression(styleAttr.value.expression))
    ) {
      return "inline";
    }
    return "unsupported";
  }

  const classAttr = getJsxAttribute(opening, "className");
  if (classAttr) {
    const value = getStringAttributeValue(classAttr);
    if (value !== null) return "className";
    return "unsupported";
  }

  return "inline";
}

/**
 * @param {string} source
 * @param {ShovelLocation} location
 * @returns {"inline"|"className"|"unsupported"}
 */
export function detectEditTarget(source, location) {
  const ast = parse(source, { sourceType: "module", plugins: ["jsx", "typescript"] });
  const opening = findJsxOpeningElement(ast, location);
  if (!opening) return "unsupported";
  return detectTargetFromOpening(opening);
}

/**
 * @param {import('@babel/types').JSXOpeningElement} opening
 * @param {StyleChange} change
 */
function applyInlineChange(opening, change) {
  const camel = toCamelCase(change.property);
  let styleAttr = getJsxAttribute(opening, "style");

  if (!styleAttr) {
    styleAttr = t.jsxAttribute(
      t.jsxIdentifier("style"),
      t.jsxExpressionContainer(t.objectExpression([])),
    );
    opening.attributes.push(styleAttr);
  }

  if (!t.isJSXExpressionContainer(styleAttr.value)) {
    styleAttr.value = t.jsxExpressionContainer(t.objectExpression([]));
  }

  const container = styleAttr.value;
  if (!t.isJSXExpressionContainer(container) || !t.isObjectExpression(container.expression)) {
    throw new Error("Dynamic style prop is not supported");
  }

  const objectExpr = container.expression;
  const existing = objectExpr.properties.find(
    (prop) =>
      t.isObjectProperty(prop) &&
      ((t.isIdentifier(prop.key) && prop.key.name === camel) ||
        (t.isStringLiteral(prop.key) && prop.key.value === camel)),
  );

  const newProp = t.objectProperty(t.identifier(camel), t.stringLiteral(change.value));

  if (existing && t.isObjectProperty(existing)) {
    existing.value = t.stringLiteral(change.value);
  } else {
    objectExpr.properties.push(newProp);
  }
}

/**
 * @param {import('@babel/types').JSXOpeningElement} opening
 * @param {StyleChange} change
 */
function applyClassNameChange(opening, change) {
  const twClass = propertyToTailwindClass(change.property, change.value);
  if (!twClass) {
    throw new Error(`Cannot map ${change.property} to Tailwind class`);
  }

  let classAttr = getJsxAttribute(opening, "className");
  const current = classAttr ? getStringAttributeValue(classAttr) ?? "" : "";
  const merged = twMerge(current, twClass);

  if (!classAttr) {
    classAttr = t.jsxAttribute(t.jsxIdentifier("className"), t.stringLiteral(merged));
    opening.attributes.push(classAttr);
    return;
  }

  classAttr.value = t.stringLiteral(merged);
}

/**
 * @param {string} source
 * @param {ShovelLocation} location
 * @param {StyleChange[]} changes
 * @returns {string}
 */
export function applyStyleChanges(source, location, changes) {
  const ast = parse(source, { sourceType: "module", plugins: ["jsx", "typescript"] });
  const opening = findJsxOpeningElement(ast, location);
  if (!opening) {
    throw new Error(`No JSX element at ${location.file}:${location.line}:${location.column}`);
  }

  const target = detectTargetFromOpening(opening);

  for (const change of changes) {
    if (target === "inline") {
      applyInlineChange(opening, change);
    } else if (target === "className") {
      applyClassNameChange(opening, change);
    } else {
      throw new Error("Element uses dynamic styles and cannot be edited");
    }
  }

  return generate(ast, { retainLines: true }, source).code;
}

/**
 * @param {string} source
 * @param {ShovelLocation} location
 * @param {StyleChange} change
 * @returns {string}
 */
export function applyStyleChange(source, location, change) {
  return applyStyleChanges(source, location, [change]);
}
