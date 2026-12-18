#!/usr/bin/env node
import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path) {
      const ctrl = callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visit_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = visit_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path) {
      const ctrl = await callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visitAsync_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path) {
      if (typeof visitor === "function")
        return visitor(key, node, path);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path);
      return void 0;
    }
    function replaceNode(key, path, node) {
      const parent = path[path.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines2 = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines2.push(`%TAG ${handle} ${prefix}`);
        }
        return lines2.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path, value) {
      let v = value;
      for (let i = path.length - 1; i >= 0; --i) {
        const k = path[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path, value) {
        if (isEmptyPath(path))
          this.add(value);
        else {
          const [key, ...rest] = path;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        const [key, ...rest] = path;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text2, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text2;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text2.length <= endStep)
        return text2;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text2, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text2[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text2[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text2, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text2[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text2[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text2;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text2;
      if (onFold)
        onFold();
      let res = text2.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text2.length;
        if (fold === 0)
          res = `
${indent}${text2.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text2[fold]}\\`;
          res += `
${indent}${text2.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text2, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text2[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text2[++i];
        } else {
          do {
            ch = text2[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text2[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json.slice(start) : json;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines2 = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines2.push("");
          addCommentBefore(ctx, lines2, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines2.push("");
            addCommentBefore(ctx, lines2, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines2.push(blockItemPrefix + str2);
      }
      let str;
      if (lines2.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines2[0];
        for (let i = 1; i < lines2.length; ++i) {
          const line = lines2[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines2 = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines2.push("");
          addCommentBefore(ctx, lines2, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines2.push("");
            addCommentBefore(ctx, lines2, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines2.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines2.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines2.push(str);
        linesAtValue = lines2.length;
      }
      const { start, end } = flowChars;
      if (lines2.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines2.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines2)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines2.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines2, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines2.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines2 = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines2[i] = str.substr(o, lineWidth);
          }
          str = lines2.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines2 = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines2.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines2.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines2.length !== 1)
          lines2.unshift("");
        const cs = commentString(doc.commentBefore);
        lines2.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines2.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines2.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines2[lines2.length - 1] === "---") {
          lines2[lines2.length - 1] = `--- ${body}`;
        } else
          lines2.push(body);
      } else {
        lines2.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines2.push("...");
            lines2.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines2.push(`... ${cs}`);
          }
        } else {
          lines2.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines2[lines2.length - 1] !== "")
            lines2.push("");
          lines2.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines2.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        if (Collection.isEmptyPath(path)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        if (Collection.isEmptyPath(path))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path) {
        if (Collection.isEmptyPath(path))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        if (Collection.isEmptyPath(path)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep: sep4, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep4?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep4) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep4 ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep4, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep4 = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep4 + cb;
              sep4 = "";
              break;
            }
            case "newline":
              if (comment)
                sep4 += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep: sep4, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep4?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep4 && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep4 && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep4, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep4 ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep4)
                for (const st of sep4) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep4, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines2 = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines2.length;
      for (let i = lines2.length - 1; i >= 0; --i) {
        const content = lines2[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines2.length > 0 ? "\n".repeat(Math.max(1, lines2.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines2[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines2.length - 1; i >= chompStart; --i) {
        if (lines2[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep4 = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines2[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines2[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep4 + indent.slice(trimIndent) + content;
          sep4 = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep4 === " ")
            sep4 = "\n";
          else if (!prevMoreIndented && sep4 === "\n")
            sep4 = "\n\n";
          value += sep4 + indent.slice(trimIndent) + content;
          sep4 = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep4 === "\n")
            value += "\n";
          else
            sep4 = "\n";
        } else {
          value += sep4 + content;
          sep4 = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines2.length; ++i)
            value += "\n" + lines2[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines2 = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines2.push([split[i], split[i + 1]]);
      return lines2;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep4 = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep4 === "\n")
            res += sep4;
          else
            sep4 = "\n";
        } else {
          res += sep4 + lm;
          sep4 = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep4 + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep: sep4, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep4)
        for (const st of sep4)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path) => {
      let item = cst;
      for (const [field, index] of path) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path) => {
      const parent = visit.itemAtPath(cst, path.slice(0, -1));
      const field = path[path.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path, item, visitor) {
      let ctrl = visitor(item, path);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep4;
          if (scalar.end) {
            sep4 = scalar.end;
            sep4.push(this.sourceToken);
            delete scalar.end;
          } else
            sep4 = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep: sep4 }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep4 = it.sep;
                  sep4.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep: sep4 }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep4 = fc.end.splice(1, fc.end.length);
            sep4.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep: sep4 }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse2(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse2;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// bin/fprime-viz.ts
var import_yaml = __toESM(require_dist(), 1);
import { execFileSync as execFileSync2, spawn as spawn2, spawnSync as spawnSync2 } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync as existsSync5, mkdirSync as mkdirSync2, mkdtempSync as mkdtempSync2, readdirSync as readdirSync3, readFileSync as readFileSync5, realpathSync as realpathSync3, rmSync as rmSync3, statSync as statSync4, symlinkSync, writeFileSync as writeFileSync3 } from "node:fs";
import { createServer as createServer2 } from "node:http";
import { homedir as homedir2, release, tmpdir as tmpdir2 } from "node:os";
import { basename as basename2, dirname as dirname3, extname as extname2, join as join6, relative as relative3, resolve as resolve5, sep as sep3 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// src/core/align.ts
function moduleOf(qualified) {
  const i = qualified.lastIndexOf(".");
  return i < 0 ? "" : qualified.slice(0, i);
}
function renameModel(model, rename) {
  return {
    ...model,
    topology: rename(model.topology),
    topologies: model.topologies.map((t) => ({
      ...t,
      name: rename(t.name),
      imports: t.imports.map(rename),
      instances: t.instances.map(rename),
      ports: t.ports.map((p) => ({ ...p, instance: rename(p.instance) }))
    })),
    instances: model.instances.map((i) => ({ ...i, name: rename(i.name), topology: rename(i.topology) })),
    connections: model.connections.map((c) => ({
      ...c,
      from: { ...c.from, instance: rename(c.from.instance), ...c.from.via ? { via: c.from.via.map((v) => ({ ...v, topology: rename(v.topology) })) } : {} },
      to: { ...c.to, instance: rename(c.to.instance), ...c.to.via ? { via: c.to.via.map((v) => ({ ...v, topology: rename(v.topology) })) } : {} },
      ...c.definedIn ? { definedIn: rename(c.definedIn) } : {}
    })),
    unconnected: model.unconnected.map((u) => ({ ...u, instance: rename(u.instance) }))
  };
}
function alignTopologies(before, after) {
  const renamed = /* @__PURE__ */ new Map();
  if (before.topology === after.topology) return { before, renamed };
  renamed.set(before.topology, after.topology);
  const from = moduleOf(before.topology), to = moduleOf(after.topology);
  if (from && to && from !== to) {
    const consider = (name, taken) => {
      if (!name.startsWith(`${from}.`) || taken.has(name) || renamed.has(name)) return;
      const other = `${to}${name.slice(from.length)}`;
      if (taken.has(other)) renamed.set(name, other);
    };
    const instances = new Set(after.instances.map((i) => i.name));
    for (const i of before.instances) consider(i.name, instances);
    const topologies = new Set(after.topologies.map((t) => t.name));
    for (const t of before.topologies) consider(t.name, topologies);
  }
  return { before: renameModel(before, (name) => renamed.get(name) ?? name), renamed };
}

// src/core/summary.ts
function summarise(u, labels) {
  const loud = u.changes.filter((c) => !c.quiet);
  const quiet = u.changes.filter((c) => c.quiet);
  const out = [];
  const range = labels ? ` (${labels.before ?? "before"} \u2192 ${labels.after ?? "after"})` : "";
  out.push(`## Topology changes: ${u.name}${range}`, "");
  if (!u.changes.length) {
    out.push("No topology changes.", "");
    return out.join("\n");
  }
  const n = (pred) => loud.filter(pred).length;
  out.push(
    `**${n((c) => c.category === "instance" && c.kind === "added")}** components added, **${n((c) => c.category === "instance" && c.kind === "removed")}** removed, **${n((c) => c.category === "instance" && c.kind === "changed")}** changed; **${n((c) => c.category === "component")}** component definitions changed; **${n((c) => c.category === "connection")}** connection changes.`,
    ""
  );
  const section = (title, list, line) => {
    if (!list.length) return;
    out.push(`### ${title}`, "", ...list.map(line), "");
  };
  const detail = (c) => c.detail.length ? ` \u2014 ${c.detail.join("; ")}` : "";
  const pick = (category, kind) => loud.filter((c) => c.category === category && c.kind === kind).sort((x, y) => x.title.localeCompare(y.title));
  section("Components added", pick("instance", "added"), (c) => `- \`${c.title}\` (${c.detail[0]})`);
  section("Components removed", pick("instance", "removed"), (c) => `- \`${c.title}\` (${c.detail[0]})`);
  section("Components changed", pick("instance", "changed"), (c) => `- \`${c.title}\`${detail(c)}`);
  section(
    "Component definitions changed",
    pick("component", "changed"),
    (c) => `- \`${c.title}\`${detail(c)} (used by ${c.instances.map((i) => `\`${i.split(".").pop()}\``).join(", ")})`
  );
  section("Connections rewired", pick("connection", "rewired"), (c) => `- ${c.title}`);
  section("Connections added", pick("connection", "added"), (c) => `- \`${c.title}\`${detail(c)}`);
  section("Connections removed", pick("connection", "removed"), (c) => `- \`${c.title}\`${detail(c)}`);
  section("Connections changed", pick("connection", "changed"), (c) => `- \`${c.title}\`${detail(c)}`);
  section("Topologies", loud.filter((c) => c.category === "topology"), (c) => `- \`${c.title}\` ${c.kind}${detail(c)}`);
  if (quiet.length) {
    out.push(`_${quiet.length} minor changes not listed: port index shifts and pattern connections implied by the changes above._`, "");
  }
  return out.join("\n");
}

// src/core/model.ts
function shortName(qualified) {
  const i = qualified.lastIndexOf(".");
  return i < 0 ? qualified : qualified.slice(i + 1);
}
function namespaceOf(qualified) {
  const i = qualified.indexOf(".");
  return i < 0 ? "" : qualified.slice(0, i);
}
function endpointText(e, withIndex = true) {
  const idx = withIndex && e.index !== void 0 ? `[${e.index}]` : "";
  return `${e.instance}.${e.port}${idx}`;
}

// src/core/unified.ts
var SCHEDULING_LAYER = "Scheduling";
var SCHEDULING_TYPES = /* @__PURE__ */ new Set(["Svc.Sched", "Svc.Cycle"]);
function portKey(p) {
  return [p.direction ?? "", p.kind, p.special ?? "", p.type ?? "", p.size].join("|");
}
function describePort(p) {
  const size = p.size > 1 ? `[${p.size}] ` : "";
  const kind = p.kind === "special" ? p.special : p.kind === "output" ? "output" : `${p.kind} input`;
  return `${kind} ${size}${p.type ?? ""}`.trim();
}
function parentOf(t, all) {
  let best;
  for (const c of all) {
    if (c.imports.includes(t.name) && (!best || c.depth > best.depth)) best = c;
  }
  return best?.name;
}
function hex(n) {
  return "0x" + n.toString(16).toUpperCase();
}
function exactKey(c) {
  return `${endpointText(c.from)}>${endpointText(c.to)}`;
}
function looseKey(c) {
  return `${endpointText(c.from, false)}>${endpointText(c.to, false)}`;
}
function listDiff(label, before, after) {
  const b = new Set(before), a = new Set(after);
  const out = [];
  const added = after.filter((x) => !b.has(x)), removed = before.filter((x) => !a.has(x));
  if (added.length) out.push(`${label} added: ${added.join(", ")}`);
  if (removed.length) out.push(`${label} removed: ${removed.join(", ")}`);
  return out;
}
function unify(after, before) {
  const isDiff = before !== void 0;
  const changes = [];
  const addChange = (c) => {
    changes.push({ ...c, id: changes.length });
  };
  const compB = new Map((before?.components ?? []).map((c) => [c.name, c]));
  const compA = new Map(after.components.map((c) => [c.name, c]));
  const instB = new Map((before?.instances ?? []).map((i) => [i.name, i]));
  const instA = new Map(after.instances.map((i) => [i.name, i]));
  const componentChanges = /* @__PURE__ */ new Map();
  const portStatus = /* @__PURE__ */ new Map();
  if (isDiff) {
    for (const [name, a] of compA) {
      const b = compB.get(name);
      if (!b) continue;
      const detail = [];
      const ports = /* @__PURE__ */ new Map();
      const bPorts = new Map(b.ports.map((p) => [p.name, p]));
      const aPorts = new Map(a.ports.map((p) => [p.name, p]));
      for (const p of a.ports) {
        const old = bPorts.get(p.name);
        if (!old) {
          ports.set(p.name, { status: "added", changes: [] });
          detail.push(`port added: ${p.name} (${describePort(p)})`);
        } else if (portKey(old) !== portKey(p)) {
          const what = `${describePort(old)} \u2192 ${describePort(p)}`;
          ports.set(p.name, { status: "changed", changes: [what] });
          detail.push(`port changed: ${p.name} (${what})`);
        }
      }
      for (const p of b.ports) {
        if (!aPorts.has(p.name)) {
          ports.set(p.name, { status: "removed", changes: [] });
          detail.push(`port removed: ${p.name} (${describePort(p)})`);
        }
      }
      if (a.kind !== b.kind) detail.push(`kind: ${b.kind} \u2192 ${a.kind}`);
      detail.push(...listDiff("commands", b.commands, a.commands));
      detail.push(...listDiff("telemetry", b.telemetry, a.telemetry));
      detail.push(...listDiff("events", b.events, a.events));
      detail.push(...listDiff("parameters", b.params, a.params));
      if (detail.length) {
        componentChanges.set(name, detail);
        portStatus.set(name, ports);
      }
    }
  }
  const instances = [];
  const names = [.../* @__PURE__ */ new Set([...instA.keys(), ...instB.keys()])].sort();
  for (const name of names) {
    const a = instA.get(name), b = instB.get(name);
    const cur = a ?? b;
    const comp = a ? compA.get(a.component) : compB.get(b.component);
    let status = "same";
    const diffs = [];
    if (isDiff && !b) status = "added";
    else if (isDiff && !a) status = "removed";
    else if (isDiff && a && b) {
      if (a.component !== b.component) diffs.push(`component: ${b.component} \u2192 ${a.component}`);
      if (a.topology !== b.topology) diffs.push(`moved: ${b.topology} \u2192 ${a.topology}`);
      if (a.baseId !== b.baseId) diffs.push(`base id: ${hex(b.baseId)} \u2192 ${hex(a.baseId)}`);
      const prop = (label, x, y) => {
        if (x !== y) diffs.push(`${label}: ${x ?? "none"} \u2192 ${y ?? "none"}`);
      };
      prop("queue size", b.queueSize, a.queueSize);
      prop("stack size", b.stackSize, a.stackSize);
      prop("priority", b.priority, a.priority);
      prop("cpu", b.cpu, a.cpu);
      if (diffs.length) {
        addChange({
          category: "instance",
          kind: "changed",
          title: name,
          detail: [...diffs],
          instances: [name],
          connections: []
        });
      }
      if (a.component === b.component) {
        for (const d of componentChanges.get(a.component) ?? []) diffs.push(`${shortName(a.component)}: ${d}`);
      }
      if (diffs.length) status = "changed";
    }
    const statuses = a && b && a.component === b.component ? portStatus.get(a.component) : void 0;
    const ports = comp.ports.map((p) => ({
      ...p,
      status: statuses?.get(p.name)?.status ?? "same",
      changes: statuses?.get(p.name)?.changes ?? []
    }));
    if (statuses && b) {
      for (const p of compB.get(b.component).ports) {
        if (statuses.get(p.name)?.status === "removed") ports.push({ ...p, status: "removed", changes: [] });
      }
    }
    instances.push({
      name,
      short: shortName(name),
      component: cur.component,
      kind: comp.kind,
      topology: cur.topology,
      status,
      changes: diffs,
      ports,
      before: b,
      after: a,
      componentAnnotation: comp.annotation,
      commands: comp.commands,
      telemetry: comp.telemetry,
      events: comp.events,
      params: comp.params
    });
    if (status === "added" || status === "removed") {
      addChange({
        category: "instance",
        kind: status,
        title: name,
        detail: [cur.component],
        instances: [name],
        connections: []
      });
    }
  }
  for (const [name, detail] of componentChanges) {
    const using = instances.filter((i) => i.component === name && i.status !== "added" && i.status !== "removed");
    if (using.length) {
      addChange({
        category: "component",
        kind: "changed",
        title: name,
        detail,
        instances: using.map((i) => i.name),
        connections: []
      });
    }
  }
  const portTypes = /* @__PURE__ */ new Map();
  for (const i of instances) for (const p of i.ports) portTypes.set(`${i.name}.${p.name}`, p.type);
  const connections = [];
  const push = (c, status, extra = {}) => {
    const portType = portTypes.get(`${c.from.instance}.${c.from.port}`) ?? portTypes.get(`${c.to.instance}.${c.to.port}`);
    const pattern = c.pattern === true;
    const layer = pattern ? c.graph : portType && SCHEDULING_TYPES.has(portType) ? SCHEDULING_LAYER : c.graph;
    const u = {
      id: connections.length,
      graph: c.graph,
      layer,
      pattern,
      from: c.from,
      to: c.to,
      portType,
      status,
      definedIn: c.definedIn,
      loc: c.loc,
      ...extra
    };
    connections.push(u);
    return u;
  };
  if (!isDiff) {
    for (const c of after.connections) push(c, "same");
  } else {
    const beforeLeft = /* @__PURE__ */ new Map();
    for (const c of before.connections) {
      const k = exactKey(c);
      beforeLeft.set(k, [...beforeLeft.get(k) ?? [], c]);
    }
    let afterOnly = [];
    for (const c of after.connections) {
      const list = beforeLeft.get(exactKey(c));
      const b = list?.shift();
      if (!b) {
        afterOnly.push(c);
        continue;
      }
      if (b.graph !== c.graph) {
        const u = push(c, "changed", { note: `graph: ${b.graph} \u2192 ${c.graph}`, quiet: true });
        addChange({
          category: "connection",
          kind: "changed",
          quiet: true,
          title: `${endpointText(c.from)} \u2192 ${endpointText(c.to)}`,
          detail: [u.note],
          instances: [c.from.instance, c.to.instance],
          connections: [u.id]
        });
      } else push(c, "same");
    }
    let beforeOnly = [...beforeLeft.values()].flat();
    const loose = /* @__PURE__ */ new Map();
    for (const c of beforeOnly) loose.set(looseKey(c), [...loose.get(looseKey(c)) ?? [], c]);
    const matchedBefore = /* @__PURE__ */ new Set();
    afterOnly = afterOnly.filter((c) => {
      const b = loose.get(looseKey(c))?.shift();
      if (!b) return true;
      matchedBefore.add(b);
      const parts = [];
      if (b.from.index !== c.from.index) parts.push(`${c.from.port}[${b.from.index}] \u2192 [${c.from.index}]`);
      if (b.to.index !== c.to.index) parts.push(`${c.to.port}[${b.to.index}] \u2192 [${c.to.index}]`);
      const u = push(c, "changed", { note: `port index: ${parts.join(", ")}`, quiet: true });
      addChange({
        category: "connection",
        kind: "renumbered",
        quiet: true,
        title: `${endpointText(c.from, false)} \u2192 ${endpointText(c.to, false)}`,
        detail: [u.note],
        instances: [c.from.instance, c.to.instance],
        connections: [u.id]
      });
      return false;
    });
    beforeOnly = beforeOnly.filter((c) => !matchedBefore.has(c));
    const rewire = (same) => {
      const other = same === "from" ? "to" : "from";
      const index = /* @__PURE__ */ new Map();
      for (const c of beforeOnly) {
        const k = endpointText(c[same]);
        index.set(k, [...index.get(k) ?? [], c]);
      }
      const used = /* @__PURE__ */ new Set();
      afterOnly = afterOnly.filter((c) => {
        const candidates = (index.get(endpointText(c[same])) ?? []).filter((b2) => !used.has(b2));
        const sameAfter = afterOnly.filter((x) => endpointText(x[same]) === endpointText(c[same]));
        if (c.pattern || candidates.length !== 1 || sameAfter.length !== 1) return true;
        const b = candidates[0];
        if (b.pattern || !instA.has(c[same].instance) || !instB.has(c[same].instance)) return true;
        used.add(b);
        const removed = push(b, "removed");
        const added = push(c, "added", { rewire: removed.id });
        removed.rewire = added.id;
        const what = same === "from" ? `${endpointText(c.from)}: ${endpointText(b.to)} \u2192 ${endpointText(c.to)}` : `${endpointText(c.to)}: from ${endpointText(b.from)} \u2192 from ${endpointText(c.from)}`;
        addChange({
          category: "connection",
          kind: "rewired",
          title: what,
          detail: [`graph ${c.graph}`],
          instances: [c[same].instance, b[other].instance, c[other].instance],
          connections: [removed.id, added.id]
        });
        return false;
      });
      beforeOnly = beforeOnly.filter((c) => !used.has(c));
    };
    rewire("from");
    rewire("to");
    for (const [list, status] of [[afterOnly, "added"], [beforeOnly, "removed"]]) {
      for (const c of list) {
        const u = push(c, status);
        const other = status === "added" ? instB : instA;
        const implied = !other.has(c.from.instance) || !other.has(c.to.instance);
        addChange({
          category: "connection",
          kind: status,
          quiet: implied && c.pattern === true || void 0,
          title: `${endpointText(c.from)} \u2192 ${endpointText(c.to)}`,
          detail: [`graph ${c.graph}`],
          instances: [c.from.instance, c.to.instance],
          connections: [u.id]
        });
      }
    }
  }
  const topB = new Map((before?.topologies ?? []).map((t) => [t.name, t]));
  const topA = new Map(after.topologies.map((t) => [t.name, t]));
  const topologies = [];
  for (const name of /* @__PURE__ */ new Set([...topA.keys(), ...topB.keys()])) {
    const a = topA.get(name), b = topB.get(name);
    const cur = a ?? b;
    const all = a ? after.topologies : before.topologies;
    let status = !isDiff ? "same" : !b ? "added" : !a ? "removed" : "same";
    const bPorts = new Map((b?.ports ?? []).map((p) => [p.name, p]));
    const aPorts = new Map((a?.ports ?? []).map((p) => [p.name, p]));
    const ports = [];
    const detail = [];
    for (const p of a?.ports ?? []) {
      const old = bPorts.get(p.name);
      let s = "same";
      if (isDiff && b && !old) {
        s = "added";
        detail.push(`port added: ${p.name}`);
      } else if (old && (old.instance !== p.instance || old.port !== p.port)) {
        s = "changed";
        detail.push(`port ${p.name}: ${old.instance}.${old.port} \u2192 ${p.instance}.${p.port}`);
      }
      ports.push({ ...p, status: s });
    }
    for (const p of b?.ports ?? []) {
      if (a && !aPorts.has(p.name)) {
        ports.push({ ...p, status: "removed" });
        detail.push(`port removed: ${p.name}`);
      } else if (!a) ports.push({ ...p, status: "removed" });
    }
    if (detail.length) status = "changed";
    if (status !== "same") {
      addChange({
        category: "topology",
        kind: status === "changed" ? "changed" : status,
        title: name,
        detail,
        instances: [],
        connections: []
      });
    }
    topologies.push({
      name,
      isDeployment: cur.isDeployment,
      depth: cur.depth,
      parent: parentOf(cur, all),
      annotation: cur.annotation,
      ports,
      status
    });
  }
  topologies.sort((x, y) => x.depth - y.depth || x.name.localeCompare(y.name));
  const layerMap = /* @__PURE__ */ new Map();
  for (const c of connections) {
    let l = layerMap.get(c.layer);
    if (!l) {
      l = { name: c.layer, kind: c.pattern ? "pattern" : c.layer === SCHEDULING_LAYER ? "scheduling" : "graph", count: 0, changed: 0 };
      layerMap.set(c.layer, l);
    }
    l.count++;
    if (c.status !== "same" && !c.quiet) l.changed++;
  }
  const order = { graph: 0, scheduling: 1, pattern: 2 };
  const layers = [...layerMap.values()].sort((x, y) => order[x.kind] - order[y.kind] || x.name.localeCompare(y.name));
  return { name: after.topology, isDiff, topologies, instances, connections, changes, layers };
}

// bin/discover.ts
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
var BUILD_PREFIX = "build-fprime-automatic-";
function real(p) {
  const abs = resolve(p);
  try {
    return realpathSync(abs);
  } catch {
    return abs;
  }
}
function isDir(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}
function under(file, dir) {
  const rel = relative(dir, file);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
}
function lines(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}
function isBuildCache(dir) {
  return isDir(dir) && (existsSync(join(dir, "locs.fpp")) || existsSync(join(dir, "CMakeCache.txt")));
}
function findBuildDir(start, wanted) {
  if (wanted && isBuildCache(resolve(wanted))) return { buildDir: real(wanted) };
  for (let dir = real(start); ; dir = dirname(dir)) {
    const found = isDir(dir) ? readdirSync(dir).filter((n) => n.startsWith(BUILD_PREFIX) && isBuildCache(join(dir, n))) : [];
    if (found.length) {
      const age = (n) => statSync(join(dir, n, existsSync(join(dir, n, "locs.fpp")) ? "locs.fpp" : "CMakeCache.txt")).mtimeMs;
      const pick = (wanted && found.find((n) => n === BUILD_PREFIX + wanted)) ?? found.find((n) => n === `${BUILD_PREFIX}native`) ?? [...found].sort((a, b) => age(b) - age(a))[0];
      if (wanted && pick !== BUILD_PREFIX + wanted) {
        throw new Error(`no build cache for "${wanted}" in ${dir}; found: ${found.map((n) => n.slice(BUILD_PREFIX.length)).join(", ")}`);
      }
      const note2 = found.length > 1 && !wanted ? `${dir} has ${found.length} build caches (${found.map((n) => n.slice(BUILD_PREFIX.length)).join(", ")}); using ${pick.slice(BUILD_PREFIX.length)}. Pass --build <platform> to choose.` : void 0;
      return { buildDir: join(dir, pick), note: note2 };
    }
    if (dirname(dir) === dir) return void 0;
  }
}
function moduleDirs(buildDir, out = [], dir = buildDir) {
  for (const name of readdirSync(dir)) {
    if (name === "CMakeFiles" || name === "fpp-cache" || name === "lib" || name === "bin" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (name === "fpp-source-list") out.push(dir);
    else if (isDir(p)) moduleDirs(buildDir, out, p);
  }
  return out;
}
function cacheDirs(buildDir, dir = buildDir, out = []) {
  const names = readdirSync(dir).sort();
  const subdirs = names.filter((n) => isDir(join(dir, n)));
  out.push({ dir, files: names.filter((n) => !subdirs.includes(n)) });
  for (const name of subdirs) {
    if (name === "CMakeFiles" || name === "fpp-cache" || name === "lib" || name === "bin" || name.startsWith(".")) continue;
    if (dir === buildDir && name.startsWith("sub-build-")) continue;
    cacheDirs(buildDir, join(dir, name), out);
  }
  return out;
}
function deploymentsOf(buildDir, projectRoot) {
  const all = cacheDirs(buildDir);
  return all.filter(({ dir, files }) => dir !== buildDir && files.includes("build-targets.fprime-util") && !files.includes("fpp-source-list") && lines(join(dir, "build-targets.fprime-util")).length > 0 && isDir(join(projectRoot, relative(buildDir, dir))) && all.some((m) => m.dir !== dir && under(m.dir, dir) && m.files.includes("fpp-source-list"))).map(({ dir }) => relative(buildDir, dir));
}
function fileList(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split(";").map((f) => f.trim()).filter(Boolean).map(real);
}
function originOf(copy, buildDir, sourceDirs, roots) {
  const name = basename(copy);
  const same = (a) => {
    try {
      return readFileSync(a).equals(readFileSync(copy));
    } catch {
      return false;
    }
  };
  const candidates = sourceDirs.map((d) => join(d, name)).filter((f) => existsSync(f) && !under(f, buildDir));
  const rel = relative(buildDir, copy).split(sep);
  const defaults = roots.flatMap((r) => [join(r, ...rel), join(r, ...rel.slice(1))]).filter(existsSync);
  const overrides = candidates.filter((c) => !defaults.includes(c));
  const identical = [...overrides, ...defaults, ...candidates].find(same);
  if (identical) return { file: identical };
  const likely = overrides.length === 1 ? overrides[0] : !overrides.length ? defaults[0] : void 0;
  return { file: copy, stale: likely };
}
function discover(path, wanted) {
  const target = real(path);
  const found = findBuildDir(target, wanted);
  if (!found) return void 0;
  const { buildDir } = found;
  const projectRoot = dirname(buildDir);
  const notes = found.note ? [found.note] : [];
  let roots = lines(join(buildDir, "fprime-source-locations.fprime-util")).map((l) => real(isAbsolute(l) ? l : resolve(buildDir, l))).filter(isDir);
  if (!roots.length) roots = [projectRoot];
  const sourceDirs = [];
  const collect = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === "CMakeFiles" || name === "fpp-cache" || name.startsWith(".")) continue;
      const p = join(dir, name);
      if (name === "sub-directories.fprime-util") sourceDirs.push(...lines(p).map(real));
      else if (isDir(p)) collect(p);
    }
  };
  collect(buildDir);
  const uniqueDirs = [...new Set(sourceDirs)];
  const mainCopy = (f) => {
    const rel = relative(buildDir, f).split(sep);
    if (rel.length < 2 || !rel[0].startsWith("sub-build-")) return f;
    const main2 = join(buildDir, ...rel.slice(1));
    return existsSync(main2) ? main2 : f;
  };
  const modules = moduleDirs(buildDir).map((dir) => ({
    dir,
    sources: fileList(join(dir, "fpp-source-list")).map(mainCopy),
    imports: fileList(join(dir, "fpp-import-list")).map(mainCopy)
  }));
  const inScope = modules.filter((m) => m.sources.some((f) => under(f, target)));
  if (!inScope.length) {
    throw new Error(`${target} has no FPP modules in the build cache at ${buildDir}.
  If the directory was added recently, run "fprime-util generate" again.`);
  }
  const files = /* @__PURE__ */ new Set();
  for (const m of inScope) for (const f of [...m.imports, ...m.sources]) files.add(f);
  const result = [], missing = [], stale = [];
  const copies = {};
  for (const f of files) {
    let file = f;
    if (under(f, buildDir)) {
      const origin = originOf(f, buildDir, uniqueDirs, roots);
      file = origin.file;
      if (origin.stale) {
        stale.push(origin.stale);
        copies[f] = origin.stale;
      }
    }
    if (!existsSync(file)) missing.push(file);
    else if (!result.includes(file)) result.push(file);
  }
  if (stale.length) {
    notes.push(`${stale.length} configuration file(s) changed since the build cache was generated (${stale.slice(0, 3).map((f) => relative(projectRoot, f)).join(", ")}${stale.length > 3 ? ", ..." : ""}); the build cache copies are shown. Run "fprime-util generate" to pick up the changes.`);
  }
  if (missing.length) {
    notes.push(`${missing.length} file(s) in the build cache no longer exist (${missing.slice(0, 3).map((f) => basename(f)).join(", ")}${missing.length > 3 ? ", ..." : ""}); run "fprime-util generate" to refresh it.`);
  }
  const known = new Set(modules.flatMap((m) => m.sources));
  const extra = [];
  for (const dir of new Set(inScope.flatMap((m) => m.sources.map((f) => dirname(f))))) {
    if (under(dir, buildDir) || !isDir(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (name.endsWith(".fpp") && !known.has(join(dir, name))) extra.push(join(dir, name));
    }
  }
  if (extra.length) {
    notes.push(`${extra.length} FPP file(s) are not part of the build and were left out (${extra.slice(0, 3).map((f) => relative(projectRoot, f)).join(", ")}${extra.length > 3 ? ", ..." : ""}). If they are new, run "fprime-util generate".`);
  }
  return { buildDir, files: result, roots, projectRoot, notes, copies };
}

// bin/mcp.ts
import { execFileSync, spawn } from "node:child_process";
import { existsSync as existsSync2, mkdtempSync, readdirSync as readdirSync2, readFileSync as readFileSync2, realpathSync as realpathSync2, rmSync, statSync as statSync2, writeFileSync } from "node:fs";
import { request } from "node:http";
import { homedir, tmpdir } from "node:os";
import { join as join2, resolve as resolve2, sep as sep2 } from "node:path";
import { createInterface } from "node:readline";

// src/core/groups.ts
function globMatch(glob, text2) {
  let g = 0, t = 0, star = -1, resume = 0;
  while (t < text2.length) {
    if (g < glob.length && (glob[g] === "?" || glob[g] !== "*" && glob[g] === text2[t])) {
      g++;
      t++;
    } else if (g < glob.length && glob[g] === "*") {
      star = g++;
      resume = t;
    } else if (star >= 0) {
      g = star + 1;
      t = ++resume;
    } else {
      return false;
    }
  }
  while (g < glob.length && glob[g] === "*") g++;
  return g === glob.length;
}
var GENERIC_NAMESPACES = /* @__PURE__ */ new Set(["Svc", "Drv", "Fw", "Os", "Utils", "Ccsds", ""]);
var SCHEDULING_COMPONENTS = /* @__PURE__ */ new Set([
  "Svc.ActiveRateGroup",
  "Svc.PassiveRateGroup",
  "Svc.RateGroupDriver",
  "Svc.LinuxTimer"
]);
var GENERIC_LABELS = { Svc: "Services", Drv: "Drivers" };
function buildGroups(u, sidecar) {
  const byId = /* @__PURE__ */ new Map();
  const groupOf = /* @__PURE__ */ new Map();
  const instances = new Map(u.instances.map((i) => [i.name, i]));
  const make = (g) => {
    let id = g.id;
    for (let n = 2; byId.has(id); n++) id = `${g.id}~${n}`;
    const group = { ...g, id, children: [], instances: [], status: g.status ?? "same" };
    byId.set(id, group);
    g.parent?.children.push(group);
    return group;
  };
  const assign = (name, g) => {
    const old = groupOf.get(name);
    if (old) old.instances.splice(old.instances.indexOf(name), 1);
    g.instances.push(name);
    groupOf.set(name, g);
  };
  const deployment = u.topologies.find((t) => t.depth === 0);
  const root = make({
    id: `top:${deployment.name}`,
    label: u.name.split(".").pop(),
    kind: "root",
    origin: "Deployment topology",
    description: deployment.annotation,
    topology: deployment.name
  });
  const topGroup = /* @__PURE__ */ new Map([[deployment.name, root]]);
  for (const t of u.topologies) {
    if (t === deployment) continue;
    const parent = topGroup.get(t.parent ?? deployment.name) ?? root;
    const module = namespaceOf(t.name);
    const local = t.name.slice(module.length + 1);
    const label = local === "Subtopology" || local === "" ? module : local;
    topGroup.set(t.name, make({
      id: `top:${t.name}`,
      label,
      kind: "subtopology",
      origin: `Subtopology ${t.name}`,
      description: t.annotation,
      topology: t.name,
      parent,
      status: t.status
    }));
  }
  for (const i of u.instances) assign(i.name, topGroup.get(i.topology) ?? root);
  const neighbours = /* @__PURE__ */ new Map();
  for (const c of u.connections) {
    if (c.pattern || c.layer === "Scheduling") continue;
    if (c.from.instance === c.to.instance) continue;
    neighbours.set(c.from.instance, [...neighbours.get(c.from.instance) ?? [], c.to.instance]);
    neighbours.set(c.to.instance, [...neighbours.get(c.to.instance) ?? [], c.from.instance]);
  }
  const matches = (i, m) => {
    const matcher = typeof m === "string" ? { instance: m } : m;
    if (matcher.instance !== void 0) {
      const glob = matcher.instance;
      if (!globMatch(glob, i.name) && !globMatch(glob, i.short)) return false;
    }
    if (matcher.component !== void 0 && !globMatch(matcher.component, i.component)) return false;
    if (matcher.connectedTo !== void 0) {
      const glob = matcher.connectedTo;
      const hit = (neighbours.get(i.name) ?? []).some((n) => globMatch(glob, n) || globMatch(glob, instances.get(n).short));
      if (!hit) return false;
    }
    return matcher.instance !== void 0 || matcher.component !== void 0 || matcher.connectedTo !== void 0;
  };
  const applyRules = (rules, parent, pool, path) => {
    for (const rule of rules) {
      const id = `${path}/${rule.name}`;
      const g = make({
        id: `rule:${id}`,
        label: rule.name,
        kind: "rule",
        origin: "Rule in the groups file",
        description: rule.description,
        parent
      });
      for (const name of pool()) {
        if ((rule.match ?? []).some((m) => matches(instances.get(name), m))) assign(name, g);
      }
      if (rule.groups) applyRules(rule.groups, g, () => [...g.instances, ...pool()], id);
    }
  };
  if (sidecar?.groups) applyRules(sidecar.groups, root, () => [...root.instances], "");
  if (sidecar?.auto !== false) {
    const autoGroups = /* @__PURE__ */ new Map();
    const auto = (key, label, origin) => {
      let g = autoGroups.get(key);
      if (!g) {
        g = root.children.find((c) => c.kind === "rule" && c.label === label) ?? make({ id: `auto:${key}`, label, kind: "auto", origin, parent: root });
        autoGroups.set(key, g);
      }
      return g;
    };
    for (const name of [...root.instances]) {
      const ns = namespaceOf(instances.get(name).component);
      if (!GENERIC_NAMESPACES.has(ns)) {
        assign(name, auto(ns, ns, `Components from module ${ns}`));
      }
    }
    const targets = () => root.children.filter((g) => g.kind !== "subtopology");
    for (let pass = 0; pass < 2; pass++) {
      for (const name of [...root.instances]) {
        const tally = /* @__PURE__ */ new Map();
        let total = 0;
        for (const n of neighbours.get(name) ?? []) {
          total++;
          let g = groupOf.get(n);
          while (g && g.parent && g.parent !== root) g = g.parent;
          if (g && g !== root && targets().includes(g)) tally.set(g, (tally.get(g) ?? 0) + 1);
        }
        const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] / total >= 0.5) assign(name, best[0]);
      }
    }
    for (const name of [...root.instances]) {
      const component = instances.get(name).component;
      if (SCHEDULING_COMPONENTS.has(component)) {
        assign(name, auto("scheduling", "Rate groups", "Rate group and timer components"));
      } else {
        const ns = namespaceOf(component);
        assign(name, auto(`ns:${ns}`, GENERIC_LABELS[ns] ?? (ns || "Other"), `Framework components from ${ns || "the global scope"}`));
      }
    }
  }
  const prune = (g) => {
    g.children = g.children.filter(prune);
    if (g !== root && g.children.length === 0 && g.instances.length === 0) {
      byId.delete(g.id);
      return false;
    }
    g.instances.sort();
    if (g.status === "same") {
      const members = allInstances(g).map((n) => instances.get(n).status);
      if (members.length && members.every((s) => s === "added")) g.status = "added";
      else if (members.length && members.every((s) => s === "removed")) g.status = "removed";
    }
    return true;
  };
  prune(root);
  const rests = /* @__PURE__ */ new Map();
  for (const g of byId.values()) {
    if (g.kind === "root" || !g.children.length || !g.instances.length) continue;
    g.rest = {
      id: `${g.id}#rest`,
      label: "Other components",
      kind: "auto",
      origin: `Components of ${g.label} that are not in a nested group`,
      parent: g,
      children: [],
      instances: g.instances,
      status: "same",
      restOf: g
    };
    rests.set(g.rest.id, g.rest);
  }
  return { root, byId, groupOf, rests };
}
function allInstances(g) {
  return [...g.instances, ...g.children.flatMap(allInstances)];
}
function ancestors(g) {
  const out = [];
  for (let p = g.parent; p; p = p.parent) out.unshift(p);
  return out;
}

// bin/mcp.ts
var ToolError = class extends Error {
};
var TARGET = {
  deployment_dir: {
    type: "string",
    description: "Deployment folder of a generated F Prime project (the folder that holds Top/), absolute or relative to where the server runs. Leave out to use the server's default."
  },
  deployment: {
    type: "string",
    description: "Deployment name, needed only when the folder holds several."
  }
};
var TOOLS = [
  {
    name: "topology_overview",
    description: "Summary of an F Prime deployment topology: component count, the groups and subtopologies with their sizes (nested), and the connection layers. Start here to learn the names that the other tools take.",
    inputSchema: {
      type: "object",
      properties: {
        ...TARGET,
        reload: { type: "boolean", description: "Read the project again instead of using the copy read earlier. Use after the FPP has changed." }
      }
    }
  },
  {
    name: "list_components",
    description: "Lists component instances of the topology: full name, component type, kind (active, queued, passive) and group. Narrow it with a filter on the name or type, or to one group.",
    inputSchema: {
      type: "object",
      properties: {
        ...TARGET,
        filter: { type: "string", description: "Text that the instance name or component type must contain (case does not matter)." },
        group: { type: "string", description: "Only members of this group or subtopology, nested ones included." }
      }
    }
  },
  {
    name: "describe_component",
    description: "Everything about one component instance: its type, group, where it is declared, and each connected port with the port type and what it connects to. Infrastructure connections (scheduling, commands, events, telemetry and the like) are summarised unless include_infrastructure is set.",
    inputSchema: {
      type: "object",
      properties: {
        ...TARGET,
        name: { type: "string", description: "Instance name: the full name (Gnc.imu) or the short one (imu) when that is unambiguous." },
        include_infrastructure: { type: "boolean", description: "List the infrastructure connections too." }
      },
      required: ["name"]
    }
  },
  {
    name: "show_changes",
    description: `Compares the topology between two git revisions: reports the components and connections added, removed and changed, and shows the comparison diagram to the user. Use it for "what did this commit change", "what does this branch or pull request change" or "what have I changed". Give exactly one of commit, since or base. For a pull request, pass the target branch as "since" and the pull request's branch as "head" (leave "head" out when that branch is checked out; uncommitted changes are then included). Find branch names and commit ids with git first if the user did not give them. Only topology changes are reported (instances, ports, connections), not changes inside component implementations.`,
    inputSchema: {
      type: "object",
      properties: {
        ...TARGET,
        commit: { type: "string", description: "A commit: compares it with its parent, showing what that one commit changed." },
        since: { type: "string", description: 'A branch (for example dev or origin/dev): compares with the point where "head" left it, showing what the branch or pull request changes regardless of what has happened on that branch since.' },
        base: { type: "string", description: "Any older revision to compare with (commit, tag or branch), taken exactly as given." },
        head: { type: "string", description: 'The newer revision, for "since" and "base". Left out: the files as they are now.' },
        show: { type: "boolean", description: "Show the comparison diagram to the user (default true). False only returns the list of changes." },
        only_changes: { type: "boolean", description: "Draw only the parts that changed (default true); false draws the whole topology with the changes marked." },
        generate: { type: "boolean", description: 'Check each revision out and run "fprime-util generate" there. Slow (minutes); use only after a call without it said the quick comparison did not work.' },
        where: { type: "string", enum: ["auto", "browser"], description: '"browser" forces a browser window even when a VS Code panel is available.' }
      }
    }
  },
  {
    name: "current_view",
    description: 'What the user is looking at in the topology diagram right now: which components are shown (a custom view or the whole system), what is selected, the detail level and the connection layers that are on. Call this when the user refers to "this", "these components", "what I have selected" or "what is on screen", before answering. Takes no arguments.',
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "show_topology",
    description: "Shows the topology diagram to the user, limited to the components that matter for the question at hand. It opens in the VS Code panel when the fprime-viz extension is running there, otherwise in a browser window, and a diagram that is already open is updated in place. Give components and/or groups to show only those (a custom view); give neither to show the whole system. The user sees the diagram; the result of this call only confirms what was shown.",
    inputSchema: {
      type: "object",
      properties: {
        ...TARGET,
        components: { type: "array", items: { type: "string" }, description: "Instance names to show (full or unambiguous short names)." },
        groups: { type: "array", items: { type: "string" }, description: "Groups or subtopologies to show with all their members." },
        include_neighbours: { type: "boolean", description: "Also show every component directly connected to the chosen ones on the visible layers." },
        detail: { type: "string", enum: ["auto", "groups", "components", "ports"], description: 'How much detail: "ports" draws each port and connection, "components" one line per pair of components, "groups" only the groups, "auto" follows the zoom. Default: "ports" for up to 12 components, else "components".' },
        select: { type: "string", description: "Instance to select: it is framed, its connections are highlighted and its details are shown." },
        show_layers: { type: "array", items: { type: "string" }, description: "Infrastructure layers to switch on as well (names from topology_overview), for example Scheduling or Command." },
        where: { type: "string", enum: ["auto", "browser"], description: '"browser" forces a browser window even when a VS Code panel is available.' }
      }
    }
  }
];
function endpoint(e) {
  return `${e.instance}.${e.port}${e.index !== void 0 ? `[${e.index}]` : ""}`;
}
function groupPath(g) {
  return g ? [...ancestors(g).slice(1), g].filter((x) => x.kind !== "root").map((x) => x.label).join(" > ") : "";
}
function runMcp(ctx) {
  const loaded = /* @__PURE__ */ new Map();
  const run2 = (args) => new Promise((done) => {
    const child = spawn(ctx.self[0], [...ctx.self[1], ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => {
      stderr += String(d);
    });
    child.on("error", (e) => done({ code: 1, stderr: e.message }));
    child.on("close", (code) => done({ code: code ?? 1, stderr }));
  });
  const load = async (t, revisions) => {
    const dir = resolve2(t.deployment_dir ?? ctx.defaultDir);
    if (!existsSync2(dir) || !statSync2(dir).isDirectory()) throw new ToolError(`${dir} is not a folder. Give deployment_dir: the deployment folder of a generated F Prime project.`);
    const key = `${dir}
${t.deployment ?? ""}
${revisions ? `${revisions.base}..${revisions.head ?? ""}` : ""}`;
    const had = loaded.get(key);
    if (had && !t.reload && !(revisions && !revisions.head)) return had;
    const out = join2(mkdtempSync(join2(tmpdir(), "fprime-viz-mcp-")), "session.json");
    const args = ["session", dir, "-o", out, ...ctx.passFlags];
    if (t.deployment) args.push("--deployment", t.deployment);
    if (revisions) {
      args.push("--base", revisions.base);
      if (revisions.head) args.push("--head", revisions.head);
      if (revisions.generate) args.push("--full");
    }
    const result = await run2(args);
    const said = result.stderr.replace(/^fprime-viz: /gm, "").trim();
    if (result.code === 3 && revisions && !revisions.generate) {
      throw new ToolError(`The quick comparison did not work for these revisions, which happens when modules or generated FPP files were added, removed or moved between them.
Call show_changes again with "generate": true. Each revision is then checked out in a folder of its own and "fprime-util generate" is run there, which can take several minutes the first time; tell the user before doing so.

Details:
${said.split("\n").slice(0, 12).join("\n")}`);
    }
    if (result.code !== 0 || !existsSync2(out)) {
      throw new ToolError(`Could not read the topology in ${dir}:
${said || "no reason given"}
The folder must be a deployment of an F Prime project on which "fprime-util generate" has been run.`);
    }
    const session = JSON.parse(readFileSync2(out, "utf8"));
    if (session.choose) {
      rmSync(out, { force: true });
      throw new ToolError(`${dir} holds several deployments: ${session.choose.join(", ")}. Pass one of them as "deployment".`);
    }
    if (revisions && session.labels) session.labels.before = revisions.baseLabel;
    const u = unify(session.after, session.before);
    const hidden = new Set(u.layers.filter((l) => l.kind !== "graph").map((l) => l.name));
    for (const name of session.sidecar?.layers?.hidden ?? []) hidden.add(name);
    for (const name of session.sidecar?.layers?.shown ?? []) hidden.delete(name);
    const entry = {
      dir,
      session,
      sessionFile: out,
      u,
      tree: buildGroups(u, session.sidecar),
      instances: new Map(u.instances.map((i) => [i.name, i])),
      hidden,
      revisions,
      key: `${session.after.topology}|${revisions ? `${revisions.base}..${revisions.head ?? "now"}` : ""}`
    };
    if (revisions) writeSession(entry);
    loaded.set(key, entry);
    return entry;
  };
  const writeSession = (l) => {
    writeFileSync(l.sessionFile, JSON.stringify(l.session));
  };
  const instance = (l, name) => {
    const exact = l.instances.get(name);
    if (exact) return exact;
    const lower = name.toLowerCase();
    const matches = l.u.instances.filter((i) => i.short.toLowerCase() === lower || i.name.toLowerCase() === lower);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) throw new ToolError(`"${name}" is ambiguous: ${matches.map((i) => i.name).join(", ")}. Use the full name.`);
    const near = l.u.instances.filter((i) => i.name.toLowerCase().includes(lower) || i.component.toLowerCase().includes(lower)).slice(0, 8);
    throw new ToolError(`There is no component instance "${name}".${near.length ? ` Close: ${near.map((i) => i.name).join(", ")}.` : " Use list_components to see the names."}`);
  };
  const group = (l, name) => {
    const lower = name.toLowerCase();
    const all = [...l.tree.byId.values()].filter((g) => g.kind !== "root");
    const matches = all.filter((g) => g.label.toLowerCase() === lower || g.id.toLowerCase() === lower || g.topology?.toLowerCase() === lower);
    if (matches.length >= 1) return matches[0];
    throw new ToolError(`There is no group "${name}". Groups: ${all.map((g) => g.label).join(", ")}.`);
  };
  const overview = async (a) => {
    const l = await load(a);
    const outline = (g, depth) => [
      `${"  ".repeat(depth)}- ${g.label} (${g.kind === "subtopology" ? "subtopology" : "group"}, ${allInstances(g).length} components)`,
      ...g.children.flatMap((c) => outline(c, depth + 1))
    ];
    const root = l.tree.root;
    return [
      `Topology ${l.u.name}: ${l.u.instances.length} component instances, ${l.u.connections.length} connections.`,
      `Deployment folder: ${l.dir}`,
      "",
      "Groups (subtopologies come from the model, other groups from the groups file or worked out automatically):",
      ...root.children.flatMap((c) => outline(c, 0)),
      root.instances.length ? `- (not in a group: ${root.instances.length} components)` : "",
      "",
      "Connection graphs (shown by default):",
      ...l.u.layers.filter((x) => !l.hidden.has(x.name)).map((x) => `- ${x.name}: ${x.count} connections`),
      "",
      "Infrastructure layers (hidden by default; switch on with show_layers):",
      ...l.u.layers.filter((x) => l.hidden.has(x.name)).map((x) => `- ${x.name}: ${x.count} connections`)
    ].filter((line) => line !== "").join("\n").replace(/\n(Groups|Connection graphs|Infrastructure layers)/g, "\n\n$1");
  };
  const listComponents = async (a) => {
    const l = await load(a);
    let list = l.u.instances;
    if (a.group) {
      const members = new Set(allInstances(group(l, a.group)));
      list = list.filter((i) => members.has(i.name));
    }
    if (a.filter) {
      const q = a.filter.toLowerCase();
      list = list.filter((i) => i.name.toLowerCase().includes(q) || i.component.toLowerCase().includes(q));
    }
    if (!list.length) return "No component instance matches.";
    return [
      `${list.length} component instance${list.length === 1 ? "" : "s"} (name | component type | kind | group):`,
      ...[...list].sort((x, y) => x.name.localeCompare(y.name)).map((i) => `${i.name} | ${i.component} | ${i.kind} | ${groupPath(l.tree.groupOf.get(i.name)) || "-"}`)
    ].join("\n");
  };
  const describe = async (a) => {
    const l = await load(a);
    if (!a.name) throw new ToolError("Give the instance name.");
    const i = instance(l, a.name);
    const cur = i.after ?? i.before;
    const conns = l.u.connections.filter((c) => c.from.instance === i.name || c.to.instance === i.name);
    const shown = a.include_infrastructure ? conns : conns.filter((c) => !l.hidden.has(c.layer));
    const rest = conns.filter((c) => !shown.includes(c));
    const byLayer = /* @__PURE__ */ new Map();
    for (const c of rest) byLayer.set(c.layer, (byLayer.get(c.layer) ?? 0) + 1);
    const lines3 = [
      `${i.name}: ${i.kind} component of type ${i.component}`,
      `Group: ${groupPath(l.tree.groupOf.get(i.name)) || "none"}`,
      cur.loc?.file ? `Declared at: ${cur.loc.file}${cur.loc.line ? `:${cur.loc.line}` : ""}` : "",
      cur.annotation ?? i.componentAnnotation ?? "",
      `Dictionary: ${i.commands.length} commands, ${i.telemetry.length} telemetry channels, ${i.events.length} events, ${i.params.length} parameters`,
      "",
      `Connected ports (${a.include_infrastructure ? "all layers" : "connection graphs only"}):`
    ].filter((line, k) => line !== "" || k === 5);
    for (const p of i.ports) {
      const mine = shown.filter((c) => c.from.instance === i.name && c.from.port === p.name || c.to.instance === i.name && c.to.port === p.name);
      if (!mine.length) continue;
      lines3.push(`- ${p.name}${p.size > 1 ? `[${p.size}]` : ""} (${[p.kind === p.direction ? "" : p.kind, p.direction, p.type].filter(Boolean).join(" ")})`);
      for (const c of mine) {
        const out = c.from.instance === i.name && c.from.port === p.name;
        lines3.push(`    ${out ? "->" : "<-"} ${endpoint(out ? c.to : c.from)}  [${c.graph}]`);
      }
    }
    if (!shown.length) lines3.push("(none)");
    if (rest.length) {
      lines3.push("", `Infrastructure connections not listed: ${[...byLayer.entries()].map(([name, n]) => `${name} ${n}`).join(", ")}.`);
    }
    return lines3.join("\n");
  };
  const editors = (dir) => {
    const folder = join2(process.env.XDG_CACHE_HOME || join2(homedir(), ".cache"), "fprime-viz", "editors");
    if (!existsSync2(folder)) return [];
    let real2 = dir;
    try {
      if (dir) real2 = realpathSync2(dir);
    } catch {
    }
    const found = [];
    for (const name of readdirSync2(folder)) {
      try {
        const e = JSON.parse(readFileSync2(join2(folder, name), "utf8"));
        try {
          process.kill(e.pid, 0);
        } catch {
          rmSync(join2(folder, name), { force: true });
          continue;
        }
        const holds = real2 === void 0 ? [""] : e.folders.filter((f) => real2 === f || real2.startsWith(f.endsWith(sep2) ? f : f + sep2));
        if (holds.length) found.push({ port: e.port, token: e.token, depth: Math.max(...holds.map((f) => f.length)) });
      } catch {
      }
    }
    return found.sort((x, y) => y.depth - x.depth);
  };
  const editorStates = async () => {
    const all = await Promise.all(editors(void 0).map((e) => new Promise((done) => {
      const req = request({ host: "127.0.0.1", port: e.port, path: "/state", method: "GET", timeout: 5e3, headers: { "x-fprime-viz-token": e.token } }, (res) => {
        let text2 = "";
        res.on("data", (d) => {
          text2 += String(d);
        });
        res.on("end", () => {
          try {
            done(res.statusCode === 200 ? JSON.parse(text2) : []);
          } catch {
            done([]);
          }
        });
      });
      req.on("timeout", () => {
        req.destroy();
        done([]);
      });
      req.on("error", () => done([]));
      req.end();
    })));
    return all.flat().map((s) => ({ ...s, where: "the fprime-viz panel in VS Code" }));
  };
  const currentView = async () => {
    const states = await editorStates();
    for (const l of loaded.values()) {
      const s2 = l.viewer?.state();
      if (s2) states.push({ ...s2, folder: l.dir, where: "the browser window" });
    }
    if (!states.length) {
      return "No topology diagram is open that this server can see. Diagrams it can see: the fprime-viz panel in a VS Code window, and a browser window opened by show_topology. Use show_topology to open one.";
    }
    states.sort((x, y) => (y.at ?? 0) - (x.at ?? 0));
    const s = { ...states[0], drawn: states[0].drawn ?? [], collapsed: states[0].collapsed ?? [], layersOn: states[0].layersOn ?? [], layersOff: states[0].layersOff ?? [], detail: states[0].detail ?? "auto" };
    const lines3 = [
      `Diagram: ${s.topology}, in ${s.where}.`,
      s.folder ? `Deployment folder: ${s.folder} (pass it as deployment_dir to the other tools)` : "",
      s.compare ? `It is a comparison: ${s.compare.before} -> ${s.compare.after}, showing ${s.compare.side === "unified" ? "both with changes marked" : `the ${s.compare.side} side`}${s.compare.onlyChanges ? ", only the changed parts" : ""}.` : "",
      s.view ? `Custom view of ${s.view.length} components (everything else is hidden): ${s.view.join(", ")}` : "No custom view: the whole topology is in the diagram.",
      `Detail level: ${s.detail}.`,
      !s.view && s.drawn.length ? `Components drawn individually (their groups are open): ${s.drawn.join(", ")}` : "",
      s.collapsed.length ? `Groups drawn closed: ${s.collapsed.map((g) => `${g.group} (${g.components})`).join(", ")}` : "",
      `Connection layers on: ${s.layersOn.join(", ") || "none"}`,
      s.layersOff.length ? `Layers off: ${s.layersOff.join(", ")}` : ""
    ];
    const sel = s.selection;
    if (!sel) lines3.push("Nothing is selected.");
    else if (sel.kind === "component") lines3.push(`Selected: component ${sel.name}`);
    else if (sel.kind === "group") lines3.push(`Selected: group ${sel.label} (${sel.components.length} components: ${sel.components.join(", ")})`);
    else if (sel.kind === "several") lines3.push(`Selected: ${sel.items.length} items (${sel.items.join(", ")}), covering components ${sel.components.join(", ")}`);
    else lines3.push(`Selected: a line carrying ${sel.connections.length} connection${sel.connections.length === 1 ? "" : "s"}:`, ...sel.connections.map((c) => `  ${c}`));
    if (states.length > 1) lines3.push("", `(${states.length - 1} other diagram${states.length === 2 ? " is" : "s are"} open; this is the one used most recently.)`);
    return lines3.filter((line) => line !== "").join("\n");
  };
  const askEditor = (e, body) => new Promise((done) => {
    const text2 = JSON.stringify(body);
    const req = request({
      host: "127.0.0.1",
      port: e.port,
      path: "/show",
      method: "POST",
      timeout: 2e4,
      headers: { "content-type": "application/json", "content-length": Buffer.byteLength(text2), "x-fprime-viz-token": e.token }
    }, (res) => {
      res.resume();
      res.on("end", () => done(res.statusCode === 200));
    });
    req.on("timeout", () => {
      req.destroy();
      done(false);
    });
    req.on("error", () => done(false));
    req.end(text2);
  });
  const show2 = async (a) => {
    const l = await load(a);
    const names = /* @__PURE__ */ new Set();
    for (const n of a.components ?? []) names.add(instance(l, n).name);
    for (const g of a.groups ?? []) for (const n of allInstances(group(l, g))) names.add(n);
    const layers = (a.show_layers ?? []).map((name) => {
      const layer = l.u.layers.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!layer) throw new ToolError(`There is no layer "${name}". Layers: ${l.u.layers.map((x) => x.name).join(", ")}.`);
      return layer.name;
    });
    const select = a.select ? instance(l, a.select).name : void 0;
    if (select && names.size) names.add(select);
    const chosen = names.size;
    if (a.include_neighbours && names.size) {
      const visible = (layer) => !l.hidden.has(layer) || layers.includes(layer);
      const start = new Set(names);
      for (const c of l.u.connections) {
        if (!visible(c.layer)) continue;
        if (start.has(c.from.instance)) names.add(c.to.instance);
        if (start.has(c.to.instance)) names.add(c.from.instance);
      }
    }
    const detail = a.detail && ["auto", "groups", "components", "ports"].includes(a.detail) ? a.detail : names.size ? names.size <= 12 ? "ports" : "components" : "auto";
    const command = { view: names.size ? [...names].sort() : null, detail, showLayers: layers, select };
    const where = await deliver(l, command, a.where);
    const what = names.size ? `${names.size} of ${l.u.instances.length} components${a.include_neighbours ? ` (${chosen} chosen, ${names.size - chosen} neighbours)` : ""}: ${[...names].sort().join(", ")}` : `the whole topology (${l.u.instances.length} components)`;
    return [
      `Shown in ${where}.`,
      `View: ${what}.`,
      `Detail: ${detail}.${layers.length ? ` Extra layers on: ${layers.join(", ")}.` : ""}${select ? ` Selected: ${select}.` : ""}`,
      names.size ? "A dashed mark on a component counts its connections to components left out of this view." : ""
    ].filter(Boolean).join("\n");
  };
  const deliver = async (l, command, target) => {
    let where = "";
    if (target !== "browser") {
      for (const e of editors(l.dir)) {
        const sent = {
          folder: l.dir,
          deployment: l.session.after.topology,
          sessionFile: l.sessionFile,
          command,
          key: l.key,
          base: l.revisions?.base,
          baseLabel: l.revisions?.baseLabel,
          head: l.revisions?.head
        };
        if (await askEditor(e, sent)) {
          where = "the fprime-viz panel in VS Code";
          break;
        }
      }
    }
    if (!where) {
      const fresh = !l.viewer;
      l.viewer ??= ctx.startViewer(l.session);
      let url;
      try {
        url = await l.viewer.url;
      } catch (e) {
        l.viewer = void 0;
        throw new ToolError(`The local viewer could not start: ${e.message}`);
      }
      if (!fresh && l.viewer.push(command) > 0) {
        where = `the browser window already open at ${url}`;
      } else {
        ctx.openBrowser(url);
        const up = await l.viewer.connected(15e3);
        if (up) l.viewer.push(command);
        where = up ? `a browser window at ${url}` : `a browser window at ${url} (the page did not report back; if no window opened, open that address and ask again)`;
      }
    }
    return where;
  };
  const git3 = (dir, ...argv) => {
    try {
      return execFileSync("git", ["-C", dir, ...argv], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    } catch (e) {
      const said = String(e.stderr ?? "").trim().split("\n")[0];
      throw new ToolError(`git ${argv.join(" ")} failed in ${dir}${said ? `: ${said}` : ""}`);
    }
  };
  const showChanges = async (a) => {
    const dir = resolve2(a.deployment_dir ?? ctx.defaultDir);
    if (!existsSync2(dir)) throw new ToolError(`${dir} is not a folder.`);
    const given = [a.commit, a.base, a.since].filter(Boolean).length;
    if (given !== 1) throw new ToolError('Give exactly one of: "commit" (what one commit changed), "since" (what a branch changed since it left another branch) or "base" (an older revision to compare with).');
    const sha = (ref) => {
      try {
        return git3(dir, "rev-parse", "--verify", "--quiet", `${ref}^{commit}`);
      } catch {
        throw new ToolError(`The repository holding ${dir} has no revision "${ref}". Check the name with git (a remote branch is written origin/name).`);
      }
    };
    const name = (ref) => `${ref.length >= 40 ? ref.slice(0, 9) : ref}`;
    let revisions;
    if (a.commit) {
      const commit = sha(a.commit);
      const parent = git3(dir, "rev-parse", "--verify", "--quiet", `${commit}^`);
      revisions = { base: parent, head: commit, baseLabel: `before ${name(a.commit)}` };
    } else if (a.since) {
      const point = git3(dir, "merge-base", a.head ?? "HEAD", a.since);
      revisions = { base: point, head: a.head, baseLabel: `where ${a.head ?? "this branch"} left ${a.since} (${point.slice(0, 9)})` };
    } else {
      revisions = { base: sha(a.base), head: a.head, baseLabel: name(a.base) };
    }
    revisions.generate = a.generate;
    const l = await load(a, revisions);
    if (a.commit && l.session.labels) {
      l.session.labels.after = name(a.commit);
      writeSession(l);
    }
    const labels = l.session.labels;
    const loud = l.u.changes.filter((c) => !c.quiet);
    const lines3 = [];
    if (a.show !== false && loud.length) {
      const touched = new Set(loud.flatMap((c) => c.instances)).size;
      const detail = a.only_changes !== false && touched <= 30 ? "components" : "auto";
      const where = await deliver(l, { onlyChanges: a.only_changes !== false, side: "unified", detail, view: null }, a.where);
      lines3.push(`The comparison is shown in ${where}: added parts in green, removed in red, changed in amber${a.only_changes !== false ? ", with only the changed parts drawn" : ""}.`, "");
    } else if (a.show !== false) {
      lines3.push("Nothing to show: the topology is the same on both sides.", "");
    }
    lines3.push(summarise(l.u, labels));
    if (!revisions.head) lines3.push("The newer side is the files as they are now, including changes not yet committed.");
    return lines3.join("\n");
  };
  const tools = {
    topology_overview: overview,
    list_components: listComponents,
    describe_component: describe,
    show_topology: show2,
    current_view: currentView,
    show_changes: showChanges
  };
  const send = (message) => {
    process.stdout.write(`${JSON.stringify(message)}
`);
  };
  const handle = async (m) => {
    const reply = (result) => {
      if (m.id !== void 0) send({ jsonrpc: "2.0", id: m.id, result });
    };
    switch (m.method) {
      case "initialize":
        reply({
          protocolVersion: typeof m.params?.protocolVersion === "string" ? m.params.protocolVersion : "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "fprime-viz", version: ctx.version },
          instructions: "Reads F Prime (F\xB4) deployment topologies and shows them as a diagram. Use topology_overview, list_components and describe_component to answer questions about components and connections, and show_topology to put the relevant components on the user's screen."
        });
        return;
      case "ping":
        reply({});
        return;
      case "tools/list":
        reply({ tools: TOOLS });
        return;
      case "tools/call": {
        const name = String(m.params?.name ?? "");
        const tool = tools[name];
        if (!tool) {
          if (m.id !== void 0) send({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message: `Unknown tool: ${name}` } });
          return;
        }
        try {
          const text2 = await tool(m.params?.arguments ?? {});
          reply({ content: [{ type: "text", text: text2 }] });
        } catch (e) {
          const text2 = e instanceof ToolError ? e.message : `fprime-viz failed: ${e.stack ?? String(e)}`;
          reply({ content: [{ type: "text", text: text2 }], isError: true });
        }
        return;
      }
      default:
        if (m.id !== void 0 && m.method) send({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: `Method not found: ${m.method}` } });
    }
  };
  let queue = Promise.resolve();
  const lines2 = createInterface({ input: process.stdin });
  lines2.on("line", (line) => {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
      return;
    }
    queue = queue.then(() => handle(message)).catch((e) => {
      process.stderr.write(`fprime-viz mcp: ${String(e)}
`);
    });
  });
  lines2.on("close", () => {
    for (const l of loaded.values()) rmSync(l.sessionFile, { force: true });
    process.exit(0);
  });
}

// bin/exporter.ts
import { existsSync as existsSync3, readFileSync as readFileSync3 } from "node:fs";
import { dirname as dirname2, join as join3, resolve as resolve3 } from "node:path";
import { fileURLToPath } from "node:url";
var here = dirname2(fileURLToPath(import.meta.url));
var packaged = existsSync3(resolve3(here, "../VERSION"));
var repo = resolve3(here, "../..");
var dist = packaged ? join3(here, "viewer") : resolve3(here, "../dist");
var exporterTool = packaged ? resolve3(here, "../bin/fpp-to-model") : join3(repo, "tools/bin/fpp-to-model");
var fppVersionFile = packaged ? join3(here, "fpp.version") : join3(repo, "tools/bin/fpp.version");
function toolVersion() {
  try {
    if (packaged) return readFileSync3(resolve3(here, "../VERSION"), "utf8").trim();
    return JSON.parse(readFileSync3(resolve3(here, "../package.json"), "utf8")).version;
  } catch {
    return "unknown";
  }
}
function exporterFppVersion() {
  try {
    return readFileSync3(fppVersionFile, "utf8").trim();
  } catch {
    return "unknown";
  }
}

// bin/host.ts
import { timingSafeEqual } from "node:crypto";
import { existsSync as existsSync4, mkdirSync, readFileSync as readFileSync4, renameSync, rmSync as rmSync2, statSync as statSync3, writeFileSync as writeFileSync2 } from "node:fs";
import { createServer } from "node:http";
import { extname, join as join4, resolve as resolve4 } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

// src/core/version.ts
var VERSION_FORMAT = "fprime-viz/version";
var SHA = /^[0-9a-f]{7,64}$/;
function text(v, what, max = 4096) {
  if (typeof v !== "string" || !v || v.length > max) throw new Error(`${what} is missing or not text`);
  return v;
}
var show = (v) => JSON.stringify(String(v).slice(0, 80));
function utc(t) {
  if (typeof t !== "string") return "";
  const ms = Date.parse(t);
  return Number.isNaN(ms) ? t : new Date(ms).toISOString();
}
function parseVersionFile(v) {
  const f = v;
  if (!f || typeof f !== "object" || f.format !== VERSION_FORMAT) throw new Error("not an fprime-viz version file (format is not fprime-viz/version)");
  if (f.formatVersion !== 1) throw new Error(`version file format version ${show(f.formatVersion)} is not supported`);
  text(f.repo, "repo", 512);
  if (!SHA.test(text(f.commit, "commit", 64))) throw new Error("commit is not a git commit id");
  if (f.branch != null && typeof f.branch !== "string") throw new Error("branch is not text");
  if (f.tags != null && (!Array.isArray(f.tags) || !f.tags.every((t) => typeof t === "string"))) throw new Error("tags is not a list of text");
  for (const k of ["committedAt", "author", "message", "exportedAt"]) {
    if (f[k] != null && typeof f[k] !== "string") throw new Error(`${k} is not text`);
  }
  if (f.fppVersion != null && typeof f.fppVersion !== "string") throw new Error("fppVersion is not text");
  const ex = f.exporter;
  if (!ex || typeof ex !== "object" || typeof ex.fprimeViz !== "string" || typeof ex.fpp !== "string") throw new Error("exporter is missing or not { fprimeViz, fpp }");
  const deps = f.deployments;
  if (!deps || typeof deps !== "object" || Array.isArray(deps) || !Object.keys(deps).length) throw new Error("the version file names no deployment");
  for (const [key, d] of Object.entries(deps)) {
    const name = show(key);
    if (!d || typeof d !== "object") throw new Error(`deployment ${name} is not an object`);
    if (typeof d.path !== "string" || d.path.startsWith("/") || /^[A-Za-z]:|\\/.test(d.path) || d.path.split("/").includes("..")) {
      throw new Error(`deployment ${name} has a path that is not inside the project`);
    }
    const m = d.model;
    if (!m || typeof m !== "object" || m.schema !== 1 || typeof m.topology !== "string" || !Array.isArray(m.instances) || !Array.isArray(m.connections)) {
      throw new Error(`deployment ${name} has no topology model of schema 1`);
    }
    if (d.groups != null && typeof d.groups !== "object") throw new Error(`deployment ${name} has groups that are not an object`);
  }
  return {
    ...f,
    branch: typeof f.branch === "string" ? f.branch : null,
    tags: Array.isArray(f.tags) ? f.tags : [],
    committedAt: utc(f.committedAt),
    author: typeof f.author === "string" ? f.author : "",
    message: typeof f.message === "string" ? f.message : "",
    fppVersion: typeof f.fppVersion === "string" ? f.fppVersion : null,
    exportedAt: typeof f.exportedAt === "string" ? f.exportedAt : ""
  };
}
function isVersionFile(v) {
  const f = v;
  return !!f && typeof f === "object" && f.format === VERSION_FORMAT && typeof f.deployments === "object";
}
function pickDeployment(file, wanted) {
  const names = Object.keys(file.deployments);
  const match = wanted ? names.filter((n) => n === wanted || n.split(".").pop() === wanted || file.deployments[n].path === wanted) : names;
  if (match.length !== 1) {
    throw new Error(wanted ? `${file.repo} @ ${file.commit.slice(0, 12)} has no deployment "${wanted}"; it has: ${names.join(", ")}` : `${file.repo} @ ${file.commit.slice(0, 12)} holds ${names.length} deployments: ${names.join(", ")}; pass --deployment <name>`);
  }
  return { name: match[0], deployment: file.deployments[match[0]] };
}
function shortLabel(p) {
  return p.tags[0] ?? `${p.commit.slice(0, 9)}${p.branch ? ` (${p.branch})` : ""}`;
}

// bin/host.ts
var TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml"
};
var HttpError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function summary(r) {
  return {
    id: r.id,
    repo: r.repo,
    commit: r.commit_id,
    branch: r.branch,
    tags: JSON.parse(r.tags),
    committedAt: r.committed_at,
    author: r.author,
    message: r.message,
    fppVersion: r.fpp_version,
    exportedAt: r.exported_at,
    deployments: JSON.parse(r.deployments),
    bytes: r.bytes,
    url: `/v/${r.id}/`
  };
}
function ftsQuery(q) {
  const words = q.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
  return words.length ? words.map((w) => `"${w}"*`).join(" ") : void 0;
}
var Store = class {
  db;
  files;
  constructor(dataDir) {
    mkdirSync(dataDir, { recursive: true });
    this.files = join4(dataDir, "versions");
    mkdirSync(this.files, { recursive: true });
    const sqlite = process.getBuiltinModule?.("node:sqlite");
    if (!sqlite) throw new Error(`the host needs Node 22.13 or newer for its database; this is Node ${process.versions.node}`);
    this.db = new sqlite.DatabaseSync(join4(dataDir, "fprime-viz.db"));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS versions (
        id INTEGER PRIMARY KEY,
        repo TEXT NOT NULL,
        commit_id TEXT NOT NULL,
        branch TEXT,
        tags TEXT NOT NULL,
        committed_at TEXT NOT NULL,
        author TEXT NOT NULL,
        message TEXT NOT NULL,
        fpp_version TEXT,
        exported_at TEXT NOT NULL,
        deployments TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        UNIQUE (repo, commit_id)
      );
      CREATE VIRTUAL TABLE IF NOT EXISTS versions_fts USING fts5(repo, commit_id, branch, tags, author, message, deployments);
    `);
  }
  find(repo2, commit) {
    const r = this.db.prepare("SELECT * FROM versions WHERE repo = ? AND commit_id = ?").get(repo2, commit);
    return r && summary(r);
  }
  get(id) {
    const r = this.db.prepare("SELECT * FROM versions WHERE id = ?").get(id);
    return r && summary(r);
  }
  put(v) {
    const stored = this.find(v.repo, v.commit);
    if (stored) return { version: this.refresh(stored, v), created: false };
    return { version: this.add(v), created: true };
  }
  refresh(stored, v) {
    const branch = v.branch ?? stored.branch;
    const tags = [.../* @__PURE__ */ new Set([...stored.tags, ...v.tags])];
    this.db.exec("BEGIN");
    try {
      this.db.prepare("UPDATE versions SET branch = ?, tags = ? WHERE id = ?").run(branch, JSON.stringify(tags), stored.id);
      this.db.prepare("UPDATE versions_fts SET branch = ?, tags = ? WHERE rowid = ?").run(branch ?? "", tags.join(" "), stored.id);
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
    return this.get(stored.id);
  }
  add(v) {
    const deployments = Object.entries(v.deployments).map(([name, d]) => ({
      name,
      path: d.path,
      instances: d.model.instances.length,
      connections: d.model.connections.length
    }));
    const gz = gzipSync(JSON.stringify(v));
    const tmp = join4(this.files, `.upload-${process.pid}-${Date.now()}.json.gz`);
    writeFileSync2(tmp, gz);
    try {
      this.db.exec("BEGIN");
      const { lastInsertRowid } = this.db.prepare(`INSERT INTO versions
        (repo, commit_id, branch, tags, committed_at, author, message, fpp_version, exported_at, deployments, bytes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        v.repo,
        v.commit,
        v.branch,
        JSON.stringify(v.tags),
        v.committedAt,
        v.author,
        v.message,
        v.fppVersion,
        v.exportedAt,
        JSON.stringify(deployments),
        gz.length
      );
      const id = Number(lastInsertRowid);
      this.db.prepare("INSERT INTO versions_fts (rowid, repo, commit_id, branch, tags, author, message, deployments) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
        id,
        v.repo,
        v.commit,
        v.branch ?? "",
        v.tags.join(" "),
        v.author,
        v.message,
        deployments.map((d) => `${d.name} ${d.path}`).join(" ")
      );
      renameSync(tmp, join4(this.files, `${id}.json.gz`));
      this.db.exec("COMMIT");
      return this.get(id);
    } catch (e) {
      this.db.exec("ROLLBACK");
      rmSync2(tmp, { force: true });
      throw e;
    }
  }
  list(opts) {
    const where = [], params = [];
    if (opts.repo) {
      where.push("repo = ?");
      params.push(opts.repo);
    }
    const q = opts.q?.trim();
    if (q) {
      const fts = ftsQuery(q);
      const hex2 = /^[0-9a-f]{4,64}$/i.test(q) ? q.toLowerCase() : void 0;
      const parts = [];
      if (fts) {
        parts.push("id IN (SELECT rowid FROM versions_fts WHERE versions_fts MATCH ?)");
        params.push(fts);
      }
      if (hex2) {
        parts.push("commit_id LIKE ?");
        params.push(`${hex2}%`);
      }
      if (!parts.length) return { total: 0, versions: [] };
      where.push(`(${parts.join(" OR ")})`);
    }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = this.db.prepare(`SELECT count(*) AS n FROM versions ${clause}`).get(...params).n;
    const limit = Math.min(Math.max(1, opts.limit ?? 50), 200), offset = Math.max(0, opts.offset ?? 0);
    const rows = this.db.prepare(`SELECT * FROM versions ${clause} ORDER BY committed_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`).all(...params);
    return { total, versions: rows.map(summary) };
  }
  repos() {
    return this.db.prepare("SELECT repo, count(*) AS versions, max(committed_at) AS latest FROM versions GROUP BY repo ORDER BY repo").all();
  }
  gz(id) {
    const file = join4(this.files, `${id}.json.gz`);
    if (!existsSync4(file)) throw new HttpError(404, `version ${id} does not exist`);
    return readFileSync4(file);
  }
};
function createHost(opts) {
  const store = new Store(opts.dataDir);
  const cache = /* @__PURE__ */ new Map();
  const load = (id) => {
    const hit = cache.get(id);
    if (hit) {
      cache.delete(id);
      cache.set(id, hit);
      return hit;
    }
    const v = JSON.parse(gunzipSync(store.gz(id)).toString("utf8"));
    cache.set(id, v);
    while (cache.size > 4) cache.delete(cache.keys().next().value);
    return v;
  };
  const parse2 = (raw) => {
    let doc;
    try {
      doc = JSON.parse(raw.toString("utf8"));
    } catch {
      throw new HttpError(400, "the version file is not JSON");
    }
    try {
      return parseVersionFile(doc);
    } catch (e) {
      throw new HttpError(400, e.message);
    }
  };
  const authorized = (req) => {
    if (!opts.token) return true;
    const given = Buffer.from(/^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? "")?.[1] ?? "");
    const want = Buffer.from(opts.token);
    return given.length === want.length && timingSafeEqual(given, want);
  };
  const body = (req) => new Promise((done, fail) => {
    const declared = Number(req.headers["content-length"] ?? 0);
    if (declared > opts.maxUpload) {
      fail(new HttpError(413, `the version file is larger than ${opts.maxUpload >> 20} MiB`));
      req.resume();
      return;
    }
    const parts = [];
    let size = 0;
    req.on("data", (d) => {
      size += d.length;
      if (size > opts.maxUpload) {
        fail(new HttpError(413, `the version file is larger than ${opts.maxUpload >> 20} MiB`));
        req.destroy();
        return;
      }
      parts.push(d);
    });
    req.on("end", () => done(Buffer.concat(parts)));
    req.on("error", fail);
  });
  const send = (res, status, data) => {
    res.writeHead(status, { "content-type": TYPES[".json"], "cache-control": "no-store" });
    res.end(JSON.stringify(data));
  };
  const file = (res, path, root = dist) => {
    const f = resolve4(root, `.${path}`);
    if (!f.startsWith(root) || !existsSync4(f) || statSync3(f).isDirectory()) throw new HttpError(404, "not found");
    const immutable = /\/assets\//.test(f);
    res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream", "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache" });
    res.end(readFileSync4(f));
  };
  const deploymentOf = (v, name) => {
    const d = v.deployments[name];
    if (!d) throw new HttpError(404, `${v.repo} @ ${v.commit.slice(0, 12)} has no deployment ${name}`);
    return d;
  };
  const viewer = (res, rest, session) => {
    if (rest === "" || rest === "index.html") return file(res, "/index.html");
    if (rest === "session.json") return send(res, 200, session());
    if (rest === "events") {
      res.writeHead(204).end();
      return;
    }
    file(res, `/${rest}`);
  };
  const route = async (req, res) => {
    const url = new URL(req.url ?? "/", "http://host");
    const path = url.pathname;
    let seg;
    try {
      seg = path.split("/").slice(1).map(decodeURIComponent);
    } catch {
      throw new HttpError(400, "bad path");
    }
    const method = req.method ?? "GET";
    if (path === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok\n");
      return;
    }
    if (seg[0] === "api") {
      if (path === "/api/info") return send(res, 200, { version: toolVersion(), uploadsNeedToken: !!opts.token, maxUploadMiB: opts.maxUpload >> 20 });
      if (path === "/api/repos") return send(res, 200, { repos: store.repos() });
      if (path === "/api/versions" && method === "GET") {
        return send(res, 200, store.list({
          q: url.searchParams.get("q") ?? void 0,
          repo: url.searchParams.get("repo") ?? void 0,
          limit: Number(url.searchParams.get("limit") ?? 50),
          offset: Number(url.searchParams.get("offset") ?? 0)
        }));
      }
      if (path === "/api/versions" && method === "POST") {
        if (!authorized(req)) throw new HttpError(401, "uploads need a token: send it as Authorization: Bearer <token>");
        const { version, created } = store.put(parse2(await body(req)));
        return send(res, created ? 201 : 200, created ? { version } : { version, alreadyStored: true });
      }
      if (seg[1] === "versions" && /^\d+$/.test(seg[2] ?? "") && method === "GET") {
        const id = Number(seg[2]);
        if (seg.length === 3) {
          const v = store.get(id);
          if (!v) throw new HttpError(404, `version ${id} does not exist`);
          return send(res, 200, { version: v });
        }
        if (seg[3] === "file" && seg.length === 4) {
          const v = store.get(id);
          if (!v) throw new HttpError(404, `version ${id} does not exist`);
          res.writeHead(200, {
            "content-type": TYPES[".json"],
            "content-encoding": "gzip",
            "content-disposition": `attachment; filename="${v.repo.split("/").pop()}-${v.commit.slice(0, 12)}.version.json"`
          });
          res.end(store.gz(id));
          return;
        }
      }
      throw new HttpError(404, `no API at ${method} ${path}`);
    }
    if (seg[0] === "v" && /^\d+$/.test(seg[1] ?? "") && seg.length >= 3) {
      const id = Number(seg[1]);
      if (!store.get(id)) throw new HttpError(404, `version ${id} does not exist`);
      if (seg.length === 3 && seg[2] === "") return file(res, "/hub.html");
      if (seg[2] === "assets") return file(res, `/${seg.slice(2).join("/")}`);
      if (seg.length === 3) {
        res.writeHead(301, { location: `${path}/` }).end();
        return;
      }
      const name = seg[2], rest = seg.slice(3).join("/");
      return viewer(res, rest, () => {
        const v = load(id), d = deploymentOf(v, name);
        return { after: d.model, sidecar: d.groups, labels: { after: shortLabel(store.get(id)) }, home: `../../../?repo=${encodeURIComponent(v.repo)}` };
      });
    }
    if (seg[0] === "c" && /^\d+$/.test(seg[1] ?? "")) {
      const cross = !/^\d+$/.test(seg[2] ?? "") && /^\d+$/.test(seg[3] ?? "");
      const lead = cross ? 5 : 4;
      if (seg.length >= lead && (cross || /^\d+$/.test(seg[2] ?? ""))) {
        const a = Number(seg[1]), b = Number(cross ? seg[3] : seg[2]);
        const nameA = cross ? seg[2] : seg[3], nameB = cross ? seg[4] : seg[3];
        for (const id of [a, b]) if (!store.get(id)) throw new HttpError(404, `version ${id} does not exist`);
        if (seg.length === lead) {
          res.writeHead(301, { location: `${path}/` }).end();
          return;
        }
        const rest = seg.slice(lead).join("/");
        const pair = () => {
          const va = load(a), vb = load(b);
          const before = deploymentOf(va, nameA), after = deploymentOf(vb, nameB);
          const label = (v, name) => nameA === nameB ? shortLabel(v) : a === b ? name : `${name} (${shortLabel(v)})`;
          return {
            before: alignTopologies(before.model, after.model).before,
            after: after.model,
            groups: after.groups ?? before.groups,
            labels: { before: label(store.get(a), nameA), after: label(store.get(b), nameB) },
            repo: vb.repo
          };
        };
        if (rest === "summary.md") {
          const { before, after, labels } = pair();
          res.writeHead(200, { "content-type": "text/markdown; charset=utf-8" });
          res.end(summarise(unify(after, before), labels));
          return;
        }
        return viewer(res, rest, () => {
          const { before, after, groups, labels, repo: repo2 } = pair();
          return { before, after, sidecar: groups, labels, home: `${"../".repeat(lead)}?repo=${encodeURIComponent(repo2)}` };
        });
      }
    }
    if (path === "/" || path === "/index.html") return file(res, "/hub.html");
    if (seg[0] === "assets") return file(res, path);
    throw new HttpError(404, "not found");
  };
  const server = createServer((req, res) => {
    route(req, res).catch((e) => {
      const err = e instanceof HttpError ? e : new HttpError(500, e.message);
      if (!res.headersSent) send(res, err.status, { error: err.message });
      else res.end();
    });
  });
  server.on("close", () => store.db.close());
  return { server, store };
}
function runHost(opts) {
  if (!existsSync4(join4(dist, "hub.html"))) {
    console.error(`fprime-viz: the viewer is not built; run "npm run build" in ${resolve4(dist, "..")}`);
    process.exit(1);
  }
  const { server } = createHost(opts);
  server.on("error", (e) => {
    console.error(`fprime-viz: ${e.message}`);
    process.exit(1);
  });
  server.listen(opts.port, opts.listen, () => {
    console.log(`fprime-viz: host at http://${opts.listen}:${opts.port}/, data in ${opts.dataDir}${opts.token ? ", uploads need the token" : ""}`);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

// bin/provenance.ts
import { spawnSync } from "node:child_process";
import { isAbsolute as isAbsolute2, join as join5, relative as relative2 } from "node:path";
function run(cwd, argv, input) {
  const r = spawnSync("git", ["-C", cwd, ...argv], { encoding: "utf8", input, maxBuffer: 1 << 28 });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr || r.error?.message || "" };
}
function git(cwd, ...argv) {
  const r = run(cwd, argv);
  if (r.status !== 0) throw new Error(`git ${argv.join(" ")} failed in ${cwd}: ${r.stderr.trim()}`);
  return r.stdout.trimEnd();
}
function maybeGit(cwd, ...argv) {
  const r = run(cwd, argv);
  return r.status === 0 ? r.stdout.trimEnd() : void 0;
}
function normalizeRepo(url) {
  let u = url.trim();
  u = u.replace(/^[a-z+]+:\/\//, "");
  u = u.replace(/^[^@/]+@/, "");
  const scp = /^([^/:]+):(?!\d+\/)(.*)$/.exec(u);
  if (scp) u = `${scp[1]}/${scp[2]}`;
  u = u.replace(/^([^/:]+):\d+\//, "$1/");
  u = u.replace("/scm/", "/");
  u = u.replace(/\/+$/, "").replace(/\.git$/, "");
  return u.toLowerCase();
}
function ignored(top, paths) {
  const subs = (maybeGit(top, "submodule", "status", "--recursive") ?? "").split("\n").map((l) => l.trim().split(/\s+/)[1]).filter(Boolean).map((s) => join5(top, s));
  const byRepo = /* @__PURE__ */ new Map();
  for (const p of paths) {
    const owner = subs.filter((s) => under(p, s)).sort((a, b) => b.length - a.length)[0] ?? top;
    byRepo.set(owner, [...byRepo.get(owner) ?? [], p]);
  }
  const out = /* @__PURE__ */ new Set();
  for (const [repo2, ps] of byRepo) {
    const r = run(repo2, ["check-ignore", "--stdin", "-z"], ps.join("\0"));
    for (const n of r.stdout.split("\0").filter(Boolean)) out.add(isAbsolute2(n) ? n : real(join5(repo2, n)));
  }
  return out;
}
function provenance(project, files, given = {}) {
  const shown = maybeGit(project, "rev-parse", "--show-toplevel");
  if (!shown) throw new Error(`${project} is not in a git repository: a version is a repository and a commit`);
  const top = real(shown);
  const dirty = git(top, "status", "--porcelain", "--untracked-files=no");
  if (dirty) throw new Error(`the working tree has uncommitted changes; commit or stash them first:
  ${dirty.split("\n").slice(0, 5).join("\n  ")}`);
  const tracked = new Set(git(top, "ls-files", "-z", "--recurse-submodules").split("\0").filter(Boolean).map((n) => join5(top, n)));
  const candidates = files.filter((f) => under(f, top) && !tracked.has(f));
  const skip = candidates.length ? ignored(top, candidates) : /* @__PURE__ */ new Set();
  const untracked = candidates.filter((f) => !skip.has(f));
  if (untracked.length) {
    throw new Error(`${untracked.length} FPP file(s) the build uses are not committed:
  ${untracked.slice(0, 5).map((f) => relative2(top, f)).join("\n  ")}`);
  }
  const remote = given.repo ?? maybeGit(top, "remote", "get-url", "origin");
  if (!remote) throw new Error("the repository has no remote named origin; pass --repo <name>");
  const branch = given.branch ?? maybeGit(top, "rev-parse", "--abbrev-ref", "HEAD");
  const [committedAt = "", author = "", message = ""] = git(top, "log", "-1", "--format=%cI%x00%an%x00%s").split("\0");
  return {
    repo: given.repo ?? normalizeRepo(remote),
    commit: git(top, "rev-parse", "HEAD"),
    branch: !branch || branch === "HEAD" ? null : branch,
    tags: (maybeGit(top, "tag", "--points-at", "HEAD") ?? "").split("\n").filter(Boolean),
    committedAt,
    author,
    message
  };
}

// bin/fprime-viz.ts
var USAGE = `fprime-viz: topology viewer for F Prime

Usage:
  fprime-viz view <deployment-dir | model.json> [--groups file]
  fprime-viz diff <before> <after> [--groups file]
      <before> and <after> are deployment directories or model files
  fprime-viz diff --base <git-ref> [deployment-dir] [--groups file]
      compare the deployment as it is now against a git revision
  fprime-viz diff --since <branch> [deployment-dir] [--groups file]
      compare against the point where the current branch left <branch>: what this
      branch changes, whatever has happened on <branch> since
      Add --head <git-ref> to either form to compare two revisions with each other
      (what a commit or a branch changed) instead of with the files as they are now.
      Add --full when the quick comparison fails or the build generates FPP files:
      the revision is checked out in a folder of its own and "fprime-util generate"
      is run there. Slow the first time; the folder is kept and reused.
  fprime-viz summary <before> <after>             Markdown summary of the changes
  fprime-viz summary --base <git-ref> | --since <branch> [deployment-dir]
  fprime-viz export <deployment-dir> [-o out-dir] write the model JSON
  fprime-viz version <project-dir> [-o file] [--repo name] [--branch name]
      export every deployment of the project's commit into one version file, with
      where it came from; for uploading to a host. The working tree must be committed.
      --repo names the repository (default: from origin); --branch names the branch,
      for a CI checkout that is detached (default: the current branch)
  fprime-viz host [--data dir] [--port n] [--listen address]
      serve stored versions: take version files, search, view and compare (see README)
  fprime-viz open <session.json>                  show a document written by "session"
  fprime-viz clean [dir] | clean --all            remove the checkout that --full keeps
      for the repository holding <dir> (default: here), or for every repository
  fprime-viz mcp [deployment-dir]                 MCP server for coding agents: tools to
      read the topology and to show a chosen part of it (VS Code panel or browser)

A deployment directory is any directory inside an F Prime project that has been
generated (fprime-util generate): the deployment's own directory, or the project root.
The FPP files are found through the project's build cache, exactly as the build sees them.
A plain directory of .fpp files with no build cache is scanned instead.
<before>, <after> and the file given to view can also be version files written by
"version"; pick the deployment with --deployment when there are several.

Options:
  --deployment <name>  which deployment to show when the directory holds several
  --before-deployment <name>  with diff or summary of two inputs: the deployment to take
                       from <before>, to compare two different topologies. Components
                       are matched by name, leaving out each deployment's own module
  --build <platform>   which build cache to read (build-fprime-automatic-<platform>), or its path
  --fprime <dir>       F Prime checkout; only needed for a directory with no build cache
                       (default: $FPRIME_ROOT, or upstream/fprime next to this tool)
  --groups <file>      groups file (YAML); defaults to <Deployment>.viz.yaml in the project
  --full               with --base or --since: generate the old revision (see above)
  --generate-command <cmd>  command that --full runs in the old revision's project
                       folder, in place of "fprime-util generate"
  --port <n>           port for the viewer (default 4470)
  --no-open            do not open a browser
`;
function parseArgs(argv) {
  const positional = [], flags = /* @__PURE__ */ new Map();
  const valued = /* @__PURE__ */ new Set(["--groups", "--port", "--fprime", "--base", "--since", "--head", "--build", "--deployment", "--before-deployment", "--generate-command", "-o", "--data", "--listen", "--repo", "--branch"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (valued.has(a)) flags.set(a, argv[++i] ?? "");
    else if (a.startsWith("-")) flags.set(a, true);
    else positional.push(a);
  }
  return { positional, flags };
}
var NEEDS_FULL = 3;
function die(message, code = 1) {
  console.error(`fprime-viz: ${message}`);
  process.exit(code);
}
function note(message) {
  console.error(`fprime-viz: ${message}`);
}
function walk(dir, out = []) {
  for (const name of readdirSync3(dir)) {
    if (name === "node_modules" || name.startsWith(".") || name.startsWith("build-")) continue;
    const p = join6(dir, name);
    if (statSync4(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".fpp")) out.push(p);
  }
  return out;
}
function fprimeRoot(args) {
  const root = args.flags.get("--fprime") ?? process.env.FPRIME_ROOT ?? join6(repo, "upstream/fprime");
  if (!existsSync5(join6(root, "Fw"))) die(`no F Prime checkout at ${root}; pass --fprime <dir> or set FPRIME_ROOT`);
  return resolve5(root);
}
function inputsFor(project, args) {
  const dir = resolve5(project);
  let found;
  try {
    found = discover(dir, args.flags.get("--build"));
  } catch (e) {
    die(e.message);
  }
  if (found) {
    for (const n of found.notes) note(n);
    const fprime2 = args.flags.get("--fprime") ?? found.roots.find((r) => existsSync5(join6(r, "Fw")) && existsSync5(join6(r, "Svc")));
    return { files: found.files, roots: found.roots, fprime: fprime2, projectRoot: found.projectRoot, buildDir: found.buildDir, copies: found.copies };
  }
  if (existsSync5(join6(dir, "settings.ini")) || existsSync5(join6(dir, "..", "settings.ini"))) {
    note(`no F Prime build cache found for ${dir}; scanning for .fpp files, which can miss or double-count files.
  Run "fprime-util generate" in the project for exact results.`);
  }
  const fprime = fprimeRoot(args);
  const projectFiles = walk(dir);
  const overrides = new Set(projectFiles.filter((f) => f.split(sep3).includes("config")).map((f) => basename2(f)));
  const framework = ["Fpp", "Fw", "Svc", "Drv", "Os", "Utils", "CFDP", "default/config", "cmake/platform/unix/Platform"].map((d) => join6(fprime, d)).filter(existsSync5).flatMap((d) => walk(d)).filter((f) => !/\/(test|ut|docs)\//i.test(f) && !/Tester/.test(f)).filter((f) => !overrides.has(basename2(f)));
  return { files: [...framework, ...projectFiles], roots: [fprime, dir], fprime, projectRoot: dir };
}
function fppPin(fprime) {
  const file = fprime && join6(fprime, "requirements.txt");
  if (!file || !existsSync5(file)) return null;
  return /^fprime-fpp==([^\s;]+)/m.exec(readFileSync5(file, "utf8"))?.[1] ?? null;
}
function fppVersionNote(fprime) {
  if (!fprime) return void 0;
  const built = existsSync5(fppVersionFile) ? readFileSync5(fppVersionFile, "utf8").trim() : "";
  const pinned = fppPin(fprime);
  if (!pinned || built === pinned) return void 0;
  const what = built ? `was built on FPP ${built}` : "does not record which FPP version it was built on";
  return `the exporter ${what}, but ${fprime} uses FPP ${pinned}.
` + (packaged ? "  Use a release built for that FPP version, or build one from source (tools/build-exporter.sh, then tools/package.sh)." : `  To rebuild it to match: tools/build-exporter.sh --fprime ${fprime}`);
}
function runExporter(inputs, outDir) {
  const tool = exporterTool;
  if (!existsSync5(tool)) die(`exporter not found at ${tool}`);
  mkdirSync2(outDir, { recursive: true });
  const listFile = join6(mkdtempSync2(join6(tmpdir2(), "fprime-viz-files-")), "files.txt");
  writeFileSync3(listFile, inputs.files.join("\n"));
  try {
    execFileSync2(tool, ["-d", outDir, ...inputs.roots.flatMap((r) => ["-r", r]), "-f", listFile], {
      stdio: ["ignore", "ignore", "pipe"],
      maxBuffer: 1 << 26
    });
  } catch (e) {
    const err = e;
    return { error: err.stderr?.toString() ?? String(e) };
  }
  return { models: readdirSync3(outDir).filter((f) => f.endsWith(".model.json")).map((f) => join6(outDir, f)) };
}
function exportInputs(inputs, what, outDir) {
  const version = fppVersionNote(inputs.fprime);
  if (version) note(`warning: ${version}`);
  const result = runExporter(inputs, outDir);
  if ("error" in result) {
    die(`could not analyse ${what}:
${result.error}${version ? `
This may be the cause: ${version}` : ""}`);
  }
  if (!result.models.length) die(`${what} has no deployment topology`);
  return result.models;
}
function chooseModel(models, what, args) {
  const all = models.map((f) => JSON.parse(readFileSync5(f, "utf8")));
  const wanted = args.flags.get("--deployment");
  const names = all.map((m) => m.topology);
  let model = all[0];
  if (wanted) {
    const match = all.filter((m) => m.topology === wanted || m.topology.split(".").pop() === wanted);
    if (match.length !== 1) die(`${what} has no deployment "${wanted}"; it has: ${names.join(", ")}`);
    model = match[0];
  } else if (all.length > 1) {
    die(`${what} holds ${all.length} deployments: ${names.join(", ")}.
  Point at one deployment's directory, or pass --deployment <name>.`);
  }
  if (model.schema !== 1) die(`${what} did not give a topology model (schema ${model.schema})`);
  return model;
}
function loadModel(source, args) {
  if (!existsSync5(source)) die(`${source} does not exist`);
  if (!statSync4(source).isDirectory()) {
    const doc = JSON.parse(readFileSync5(source, "utf8"));
    if (isVersionFile(doc)) {
      try {
        const { deployment } = pickDeployment(doc, args.flags.get("--deployment"));
        return { model: deployment.model, groups: deployment.groups, label: shortLabel(doc) };
      } catch (e) {
        die(`${source}: ${e.message}`);
      }
    }
    const model = doc;
    if (model.schema !== 1) die(`${source} is not a topology model (schema ${model.schema})`);
    return { model };
  }
  const inputs = inputsFor(source, args);
  const models = exportInputs(inputs, source, mkdtempSync2(join6(tmpdir2(), "fprime-viz-")));
  return { model: chooseModel(models, source, args), inputs };
}
function loadSidecar(args, model, project, inputs) {
  let file = args.flags.get("--groups");
  if (!file && project && statSync4(project).isDirectory()) {
    const name = `${model.topology.split(".").pop()}.viz.yaml`;
    file = [resolve5(project), inputs?.projectRoot].filter((d) => !!d).map((d) => join6(d, name)).find(existsSync5);
  }
  if (!file) return void 0;
  if (!existsSync5(file)) die(`groups file ${file} does not exist`);
  return (0, import_yaml.parse)(readFileSync5(file, "utf8"));
}
function git2(dir, ...argv) {
  return execFileSync2("git", ["-C", dir, ...argv], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
}
function inputsAtRevision(project, ref, current) {
  let top;
  try {
    top = realpathSync3(git2(project, "rev-parse", "--show-toplevel").trim());
    git2(top, "rev-parse", "--verify", "--quiet", `${ref}^{commit}`);
  } catch {
    die(`${project} is not in a git repository that has a revision named "${ref}"`);
  }
  const old = mkdtempSync2(join6(tmpdir2(), "fprime-viz-base-"));
  const archive = execFileSync2("git", ["-C", top, "archive", ref, "--", "*.fpp", "*.fppi"], { maxBuffer: 1 << 29 });
  execFileSync2("tar", ["-x", "-C", old], { input: archive });
  const generated = git2(top, "ls-files", "--others", "--ignored", "--exclude-standard", "--", "*.fppi").split("\n").filter((rel) => rel.endsWith(".fppi") && !/(^|\/)build-(fprime-automatic-[^/]*|artifacts)\//.test(rel));
  for (const rel of generated) {
    const to = join6(old, rel);
    if (existsSync5(to)) continue;
    mkdirSync2(dirname3(to), { recursive: true });
    try {
      copyFileSync(join6(top, rel), to);
    } catch {
    }
  }
  const submodules = git2(top, "ls-files", "--stage").split("\n").filter((l) => l.startsWith("160000")).map((l) => l.split("	")[1]);
  const inSubmodule = (rel) => submodules.find((s) => rel === s || rel.startsWith(`${s}/`));
  const used = /* @__PURE__ */ new Set();
  const within = (f) => !relative3(top, f).startsWith("..");
  const known = new Set([
    ...git2(top, "ls-files", "--", "*.fpp", "*.fppi").split("\n"),
    ...git2(top, "ls-files", "--others", "--exclude-standard", "--", "*.fpp", "*.fppi").split("\n")
  ].filter(Boolean));
  const files = [];
  for (const listed of current.files) {
    const f = current.copies?.[listed] ?? listed;
    const rel = relative3(top, f);
    if (!within(f)) files.push(f);
    else if (inSubmodule(rel)) {
      used.add(inSubmodule(rel));
      files.push(f);
    } else if (existsSync5(join6(old, rel))) files.push(join6(old, rel));
    else if (current.buildDir && !relative3(current.buildDir, f).startsWith("..")) files.push(f);
    else if (!known.has(rel)) files.push(f);
  }
  for (const s of used) {
    const then = /^160000 commit ([0-9a-f]+)/.exec(git2(top, "ls-tree", ref, "--", s))?.[1];
    let now = "";
    try {
      now = git2(join6(top, s), "rev-parse", "HEAD").trim();
    } catch {
    }
    if (then && now && then !== now) {
      note(`warning: ${s} is at a different commit in ${ref} (${then.slice(0, 9)}) than now (${now.slice(0, 9)}); its files are read as they are now, so changes inside ${s} will not show.`);
    }
  }
  const dirs = new Set(current.files.filter(within).map((f) => dirname3(relative3(top, f))));
  const beside = (rel) => {
    const d = dirname3(rel), parent = dirname3(d);
    return [...dirs].some((x) => x === d || parent !== "." && (x === parent || x.startsWith(`${parent}/`)));
  };
  const restored = git2(top, "diff", "--name-status", "--no-renames", ref, "--", "*.fpp").split("\n").filter((l) => l.startsWith("D	")).map((l) => l.slice(2)).filter((rel) => !/(^|\/)(test|ut|docs)\//i.test(rel) && !inSubmodule(rel) && beside(rel)).map((rel) => join6(old, rel)).filter(existsSync5);
  const roots = current.roots.flatMap((r) => within(r) && !inSubmodule(relative3(top, r)) ? [join6(old, relative3(top, r)), r] : [r]);
  return { inputs: { ...current, files: [...files, ...restored], roots }, restored };
}
function loadModelAtRevision(project, ref, current, args, rootsOut) {
  if (args.flags.has("--full")) return loadModelByGenerating(project, ref, current, args, rootsOut);
  const what = `${project} at ${ref}`;
  const { inputs, restored } = inputsAtRevision(project, ref, current);
  rootsOut?.push(...inputs.roots);
  const out = () => mkdtempSync2(join6(tmpdir2(), "fprime-viz-"));
  let result = runExporter(inputs, out());
  if ("error" in result && restored.length) {
    const without = { ...inputs, files: inputs.files.filter((f) => !restored.includes(f)) };
    const retry = runExporter(without, out());
    if (!("error" in retry)) {
      note(`warning: ${restored.length} FPP file(s) deleted since ${ref} could not be included, so what they defined will not show as removed.`);
      result = retry;
    }
  }
  if ("error" in result) {
    die(`could not analyse ${what}:
${result.error}
The file list for ${ref} is derived from the current build cache, which goes wrong when modules or generated files were added, removed or moved since ${ref}.
Run the comparison again with --full: the revision is then checked out in a folder of its own and "fprime-util generate" is run there (slow the first time).`, NEEDS_FULL);
  }
  if (!result.models.length) die(`${what} has no deployment topology`);
  return chooseModel(result.models, what, args);
}
var BUILD_PREFIX2 = "build-fprime-automatic-";
function logged(log, cwd, command, argv, env) {
  writeFileSync3(log, `
$ ${[command, ...argv].join(" ")}   (in ${cwd})
`, { flag: "a" });
  const done = spawnSync2(command, argv, { cwd, env, encoding: "utf8", maxBuffer: 1 << 28 });
  writeFileSync3(log, `${done.stdout ?? ""}${done.stderr ?? ""}${done.error ? `${done.error.message}
` : ""}`, { flag: "a" });
  return done.status === 0;
}
function tail(file, count = 25) {
  return readFileSync5(file, "utf8").trimEnd().split("\n").slice(-count).join("\n");
}
function checkoutCache() {
  return join6(process.env.XDG_CACHE_HOME || join6(homedir2(), ".cache"), "fprime-viz", "worktrees");
}
function checkoutFor(top) {
  return join6(checkoutCache(), `${basename2(top)}-${createHash("sha1").update(top).digest("hex").slice(0, 8)}`);
}
function removeCheckout(dir) {
  if (dirname3(dir) !== checkoutCache()) return false;
  const had = existsSync5(dir);
  if (had) {
    try {
      const common = git2(dir, "rev-parse", "--path-format=absolute", "--git-common-dir").trim();
      execFileSync2("git", [`--git-dir=${common}`, "worktree", "remove", "--force", "--force", dir], { stdio: "ignore" });
    } catch {
    }
    rmSync3(dir, { recursive: true, force: true });
  }
  rmSync3(`${dir}.json`, { force: true });
  rmSync3(`${dir}.log`, { force: true });
  return had;
}
function updateSubmodules(log, wt, main2) {
  const links = git2(wt, "ls-files", "--stage").split("\n").filter((l) => l.startsWith("160000")).map((l) => ({ path: l.split("	")[1], sha: l.split(" ")[1] }));
  if (!links.length) return void 0;
  const names = /* @__PURE__ */ new Map();
  try {
    for (const line of git2(wt, "config", "-f", ".gitmodules", "--get-regexp", "^submodule\\..*\\.path$").split("\n")) {
      const found = /^submodule\.(.+)\.path (.+)$/.exec(line);
      if (found) names.set(found[2], found[1]);
    }
  } catch {
  }
  for (const { path, sha } of links) {
    const local = main2 && existsSync5(join6(main2, path, ".git")) ? join6(main2, path) : void 0;
    const plain = ["submodule", "update", "--init", "--", path];
    let ok = false;
    if (local) {
      const fromLocal = ["-c", "protocol.file.allow=always", "-c", `submodule.${names.get(path) ?? path}.url=${local}`, ...plain];
      ok = logged(log, wt, "git", fromLocal);
      if (!ok && existsSync5(join6(wt, path, ".git"))) {
        let url = "";
        try {
          url = git2(local, "remote", "get-url", "origin").trim();
        } catch {
        }
        if (url && logged(log, join6(wt, path), "git", ["fetch", url, sha])) ok = logged(log, wt, "git", fromLocal);
      }
    }
    if (!ok) ok = logged(log, wt, "git", plain);
    if (!ok) return path;
    const nested = updateSubmodules(log, join6(wt, path), local);
    if (nested) return join6(path, nested);
  }
  return void 0;
}
function cmakeSetting(buildDir, name) {
  const file = join6(buildDir, "CMakeCache.txt");
  if (!existsSync5(file)) return void 0;
  for (const line of readFileSync5(file, "utf8").split("\n")) {
    if (!line.startsWith(`${name}:`)) continue;
    const eq = line.indexOf("=");
    const type = line.slice(name.length + 1, eq);
    if (eq < 0 || !/^[A-Z]+$/.test(type)) continue;
    const value = line.slice(eq + 1).trim();
    if (value) return value;
  }
  return void 0;
}
function generatedCheckout(top, sha, current, args) {
  const cache = checkoutCache();
  const dir = checkoutFor(top);
  const marker = `${dir}.json`, log = `${dir}.log`;
  const buildName = basename2(current.buildDir);
  const projectRel = relative3(top, current.projectRoot);
  const override = args.flags.get("--generate-command");
  const state = JSON.stringify({ sha, build: buildName, command: override ?? "" });
  if (existsSync5(marker) && readFileSync5(marker, "utf8") === state && existsSync5(join6(dir, projectRel, buildName))) {
    note(`using the checkout of ${sha.slice(0, 9)} generated earlier (${dir})`);
    return dir;
  }
  mkdirSync2(cache, { recursive: true });
  rmSync3(marker, { force: true });
  writeFileSync3(log, `fprime-viz: generating ${sha} of ${top}
`);
  const fail = (step) => die(`${step} failed for ${sha.slice(0, 9)}. The end of the log (${log}):
${tail(log)}`);
  note(`checking out ${sha.slice(0, 9)} into ${dir} \u2026`);
  if (existsSync5(join6(dir, ".git"))) {
    if (!logged(log, dir, "git", ["checkout", "--detach", "--force", sha])) fail("git checkout");
    logged(log, dir, "git", ["clean", "-ffdxq"]);
    logged(log, dir, "git", ["submodule", "foreach", "--recursive", "git clean -ffdxq"]);
  } else {
    rmSync3(dir, { recursive: true, force: true });
    logged(log, top, "git", ["worktree", "prune"]);
    if (!logged(log, top, "git", ["worktree", "add", "--detach", "--force", dir, sha])) fail("git worktree add");
  }
  note("updating submodules \u2026");
  const failed = updateSubmodules(log, dir, top);
  if (failed) {
    die(`the submodule ${failed} could not be updated for ${sha.slice(0, 9)}. The end of the log (${log}):
${tail(log)}
If git could not reach or log in to the remote, run the comparison once from a terminal where git works, with --full; the checkout it makes is reused here.`);
  }
  for (const root of current.roots) {
    const rel = relative3(top, root);
    if (!rel || rel.startsWith("..") || isAbsolutePath(rel) || existsSync5(join6(dir, rel))) continue;
    if (git2(top, "ls-files", "--", rel).trim()) continue;
    mkdirSync2(dirname3(join6(dir, rel)), { recursive: true });
    symlinkSync(root, join6(dir, rel));
  }
  const where = join6(dir, projectRel);
  if (!existsSync5(where)) die(`${projectRel || "the project"} does not exist at ${sha.slice(0, 9)}, so it cannot be generated`);
  const fputil = cmakeSetting(current.buildDir, "FPUTIL");
  const toolDirs = ["FPUTIL", "FPP_DEPEND", "FPP_LOCATE_DEFS", "PYTHON"].map((n) => cmakeSetting(current.buildDir, n)).filter((f) => !!f && existsSync5(f)).map((f) => dirname3(f));
  const env = { ...process.env, PATH: [...new Set(toolDirs), process.env.PATH ?? ""].join(":") };
  const platform = buildName.slice(BUILD_PREFIX2.length);
  const ut = platform.endsWith("-ut");
  const name = ut ? platform.slice(0, -3) : platform;
  note(`running ${override ?? "fprime-util generate"} there (this takes as long as a generate) \u2026`);
  const ok = override ? logged(log, where, "sh", ["-c", override], env) : logged(
    log,
    where,
    fputil && existsSync5(fputil) ? fputil : "fprime-util",
    ["generate", ...ut ? ["--ut"] : [], ...name && name !== "native" && name !== "default" ? [name] : []],
    env
  );
  if (!ok) fail(override ?? "fprime-util generate");
  writeFileSync3(marker, state);
  return dir;
}
function isAbsolutePath(p) {
  return resolve5(p) === p;
}
function loadModelByGenerating(project, ref, current, args, rootsOut) {
  let top, sha;
  try {
    top = realpathSync3(git2(project, "rev-parse", "--show-toplevel").trim());
    sha = git2(top, "rev-parse", "--verify", "--quiet", `${ref}^{commit}`).trim();
  } catch {
    die(`${project} is not in a git repository that has a revision named "${ref}"`);
  }
  const checkout = generatedCheckout(top, sha, current, args);
  const target = join6(checkout, relative3(top, realpathSync3(resolve5(project))));
  const what = `${project} at ${ref}`;
  if (!existsSync5(target)) die(`${what}: the folder does not exist at that revision`);
  let found;
  try {
    found = discover(target, basename2(current.buildDir).slice(BUILD_PREFIX2.length));
  } catch (e) {
    die(`${what}: ${e.message}`);
  }
  if (!found) die(`${what}: no build cache was generated in ${checkout}`);
  for (const n of found.notes) note(`${ref}: ${n}`);
  const inputs = { files: found.files, roots: found.roots, projectRoot: found.projectRoot, buildDir: found.buildDir, copies: found.copies };
  rootsOut?.push(...inputs.roots);
  const result = runExporter(inputs, mkdtempSync2(join6(tmpdir2(), "fprime-viz-")));
  if ("error" in result) {
    die(`could not analyse ${what}, generated in ${checkout}:
${result.error}
If files are missing that the build makes after generating, pass --generate-command with a command that also builds them.`);
  }
  if (!result.models.length) die(`${what} has no deployment topology`);
  return chooseModel(result.models, what, args);
}
function atRevision(project, ref) {
  const top = execFileSync2("git", ["-C", project, "rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  const rel = relative3(top, resolve5(project)) || ".";
  const out = mkdtempSync2(join6(tmpdir2(), "fprime-viz-base-"));
  const archive = execFileSync2("git", ["-C", top, "archive", ref, "--", rel], { maxBuffer: 1 << 28 });
  execFileSync2("tar", ["-x", "-C", out], { input: archive });
  return join6(out, rel);
}
function baseRevision(args, project) {
  const since = args.flags.get("--since");
  if (since) {
    let point;
    try {
      point = git2(resolve5(project), "merge-base", args.flags.get("--head") ?? "HEAD", since).trim();
    } catch {
      die(`could not find where ${args.flags.has("--head") ? `"${args.flags.get("--head")}"` : "the current branch"} left "${since}" (is ${project} in a git repository that has both?)`);
    }
    return { ref: point, label: `branch point with ${since} (${point.slice(0, 9)})` };
  }
  const base = args.flags.get("--base");
  return base ? { ref: base, label: base } : void 0;
}
var TYPES2 = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml"
};
function openBrowser(url) {
  const wsl = process.platform === "linux" && (!!process.env.WSL_DISTRO_NAME || /microsoft/i.test(release()));
  const openers = process.platform === "darwin" ? [["open", [url]]] : process.platform === "win32" ? [["cmd", ["/c", "start", "", url]]] : wsl ? [["wslview", [url]], ["explorer.exe", [url]], ["xdg-open", [url]]] : [["xdg-open", [url]]];
  const attempt = (i) => {
    if (i >= openers.length) return;
    const child = spawn2(openers[i][0], openers[i][1], { stdio: "ignore", detached: true });
    child.on("error", () => attempt(i + 1));
    child.unref();
  };
  attempt(0);
}
function serve(session, args, quiet = false) {
  const fail = (message) => {
    if (quiet) throw new Error(message);
    die(message);
  };
  if (!existsSync5(join6(dist, "index.html"))) fail(`the viewer is not built; run "npm run build" in ${resolve5(here, "..")}`);
  const body = JSON.stringify(session);
  const pages = /* @__PURE__ */ new Set();
  const waiters = /* @__PURE__ */ new Set();
  let state;
  const server = createServer2((req, res) => {
    const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
    if (path === "/events") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      res.write(": connected\n\n");
      pages.add(res);
      req.on("close", () => {
        pages.delete(res);
        if (!pages.size) state = void 0;
      });
      for (const w of [...waiters]) w();
      return;
    }
    if (path === "/state" && req.method === "POST") {
      let text2 = "";
      req.on("data", (d) => {
        if (text2.length < 1 << 20) text2 += String(d);
      });
      req.on("end", () => {
        try {
          state = JSON.parse(text2);
        } catch {
        }
        res.writeHead(204).end();
      });
      return;
    }
    if (path === "/session.json") {
      res.writeHead(200, { "content-type": TYPES2[".json"], "cache-control": "no-store" });
      res.end(body);
      return;
    }
    const file = resolve5(dist, `.${path === "/" ? "/index.html" : path}`);
    if (!file.startsWith(dist) || !existsSync5(file) || statSync4(file).isDirectory()) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES2[extname2(file)] ?? "application/octet-stream" });
    res.end(readFileSync5(file));
  });
  let port = Number(args.flags.get("--port") ?? 4470);
  const url = new Promise((ready, failed) => {
    server.on("error", (e) => {
      if (e.code === "EADDRINUSE" && !args.flags.has("--port")) server.listen(++port, "127.0.0.1");
      else if (quiet) failed(e);
      else die(e.message);
    });
    server.on("listening", () => {
      const address = `http://127.0.0.1:${port}/`;
      if (!quiet) {
        console.log(`fprime-viz: viewer at ${address}  (Ctrl+C to stop)`);
        if (!args.flags.has("--no-open")) openBrowser(address);
      }
      ready(address);
    });
  });
  url.catch(() => {
  });
  server.listen(port, "127.0.0.1");
  return {
    url,
    push(command) {
      for (const res of pages) res.write(`data: ${JSON.stringify(command)}

`);
      return pages.size;
    },
    state: () => pages.size ? state : void 0,
    connected(ms) {
      if (pages.size) return Promise.resolve(true);
      return new Promise((done) => {
        const finish = (ok) => {
          clearTimeout(timer);
          waiters.delete(arrived);
          done(ok);
        };
        const arrived = () => finish(true);
        const timer = setTimeout(() => finish(false), ms);
        waiters.add(arrived);
      });
    }
  };
}
function main() {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const [a, b] = args.positional;
  switch (command) {
    case "view": {
      if (!a) die("usage: fprime-viz view <model.json | version.json | project-dir>");
      const { model: after, inputs, groups } = loadModel(a, args);
      serve({ after, sidecar: loadSidecar(args, after, a, inputs) ?? groups }, args);
      break;
    }
    case "diff":
    case "summary": {
      let before, after, labels, project;
      let inputs, groups;
      const base = baseRevision(args, a ?? ".");
      if (base) {
        project = a ?? ".";
        ({ model: after, inputs } = loadModel(project, args));
        before = inputs?.buildDir ? loadModelAtRevision(project, base.ref, inputs, args) : loadModel(atRevision(project, base.ref), args).model;
        const head = args.flags.get("--head");
        if (head) {
          after = inputs?.buildDir ? loadModelAtRevision(project, head, inputs, args) : loadModel(atRevision(project, head), args).model;
        }
        labels = { before: base.label, after: head ?? "working tree" };
      } else {
        if (!a || !b) die(`usage: fprime-viz ${command} <before> <after>`);
        const first = args.flags.get("--before-deployment");
        const old = loadModel(a, first === void 0 ? args : { ...args, flags: new Map(args.flags).set("--deployment", first) });
        const now = loadModel(b, args);
        ({ model: before } = old);
        ({ model: after, inputs, groups } = now);
        const pa = resolve5(a).split(sep3).reverse(), pb = resolve5(b).split(sep3).reverse();
        const i = pa.findIndex((part, k) => part !== pb[k]);
        labels = { before: old.label ?? pa[Math.max(0, i)], after: now.label ?? pb[Math.max(0, i)] };
        if (before.topology !== after.topology) {
          const same = labels.before === labels.after;
          labels = {
            before: same ? before.topology : `${before.topology} (${labels.before})`,
            after: same ? after.topology : `${after.topology} (${labels.after})`
          };
          const aligned = alignTopologies(before, after);
          if (aligned.renamed.size > 1) note(`matched ${aligned.renamed.size - 1} names of ${before.topology} with the same names in ${after.topology}`);
          before = aligned.before;
        }
        project = b;
      }
      if (command === "summary") {
        process.stdout.write(summarise(unify(after, before), labels));
        break;
      }
      serve({ before, after, labels, sidecar: loadSidecar(args, after, project, inputs) ?? groups }, args);
      break;
    }
    case "session": {
      const project = a ?? ".";
      if (!existsSync5(project) || !statSync4(project).isDirectory()) die(`${project} is not a directory`);
      const emit = (doc) => {
        const out = args.flags.get("-o");
        if (out) writeFileSync3(out, JSON.stringify(doc));
        else process.stdout.write(JSON.stringify(doc));
      };
      const inputs = inputsFor(project, args);
      const models = exportInputs(inputs, project, mkdtempSync2(join6(tmpdir2(), "fprime-viz-")));
      if (models.length > 1 && !args.flags.has("--deployment")) {
        emit({ choose: models.map((f) => JSON.parse(readFileSync5(f, "utf8")).topology) });
        break;
      }
      let after = chooseModel(models, project, args);
      const base = baseRevision(args, project);
      const baseRoots = [], headRoots = [];
      let before;
      const head = base ? args.flags.get("--head") : void 0;
      if (base) {
        before = inputs.buildDir ? loadModelAtRevision(project, base.ref, inputs, args, baseRoots) : loadModel(atRevision(project, base.ref), args).model;
        if (head) {
          after = inputs.buildDir ? loadModelAtRevision(project, head, inputs, args, headRoots) : loadModel(atRevision(project, head), args).model;
        }
      }
      emit({
        after,
        before,
        labels: base ? { before: base.label, after: head ?? "working tree" } : void 0,
        sidecar: loadSidecar(args, after, project, inputs),
        roots: headRoots.length ? headRoots : inputs.roots,
        baseRoots: baseRoots.length ? baseRoots : void 0,
        projectRoot: inputs.projectRoot
      });
      break;
    }
    case "open": {
      if (!a || !existsSync5(a)) die("usage: fprime-viz open <session.json>");
      serve(JSON.parse(readFileSync5(a, "utf8")), args);
      break;
    }
    case "mcp": {
      const defaultDir = resolve5(a ?? ".");
      const passFlags = ["--build", "--fprime", "--groups", "--generate-command"].flatMap((f) => args.flags.has(f) ? [f, String(args.flags.get(f))] : []);
      runMcp({
        defaultDir,
        passFlags,
        version: toolVersion(),
        self: [process.execPath, [...process.execArgv, fileURLToPath2(import.meta.url)]],
        startViewer: (session) => serve(session, args, true),
        openBrowser: (url) => {
          if (!args.flags.has("--no-open")) openBrowser(url);
        }
      });
      break;
    }
    case "clean": {
      let dirs;
      if (args.flags.has("--all")) {
        const cache = checkoutCache();
        dirs = existsSync5(cache) ? readdirSync3(cache).map((n) => join6(cache, n)).filter((d) => statSync4(d).isDirectory()) : [];
      } else {
        let top;
        try {
          top = realpathSync3(git2(resolve5(a ?? "."), "rev-parse", "--show-toplevel").trim());
        } catch {
          die(`${resolve5(a ?? ".")} is not in a git repository; use "fprime-viz clean --all" to remove every kept checkout`);
        }
        dirs = [checkoutFor(top)];
      }
      const removed = dirs.filter(removeCheckout);
      if (!args.flags.has("--all")) {
        try {
          git2(resolve5(a ?? "."), "worktree", "prune");
        } catch {
        }
      }
      note(removed.length ? `removed ${removed.length === 1 ? removed[0] : `${removed.length} checkouts from ${checkoutCache()}`}` : "there is no generated checkout to remove");
      break;
    }
    case "export": {
      if (!a) die("usage: fprime-viz export <project-dir> [-o out-dir]");
      const files = exportInputs(inputsFor(a, args), a, args.flags.get("-o") ?? ".");
      for (const f of files) console.log(f);
      break;
    }
    case "version": {
      const start = resolve5(a ?? ".");
      let found;
      try {
        found = findBuildDir(start, args.flags.get("--build"));
      } catch (e) {
        die(e.message);
      }
      if (!found) die(`${start} is not inside a generated F Prime project; run "fprime-util generate" first`);
      const { buildDir } = found;
      const projectRoot = dirname3(buildDir);
      const paths = deploymentsOf(buildDir, projectRoot);
      if (!paths.length) die(`found no deployment in the build cache at ${buildDir}`);
      const all = paths.map((path) => ({ path, inputs: inputsFor(join6(projectRoot, path), args) }));
      let meta;
      try {
        const sources = [...new Set(all.flatMap((d) => d.inputs.files))].filter((f) => !under(f, buildDir));
        meta = provenance(projectRoot, sources, { repo: args.flags.get("--repo"), branch: args.flags.get("--branch") });
      } catch (e) {
        die(e.message);
      }
      const deployments = {};
      for (const { path, inputs } of all) {
        for (const f of exportInputs(inputs, path, mkdtempSync2(join6(tmpdir2(), "fprime-viz-")))) {
          const model = JSON.parse(readFileSync5(f, "utf8"));
          if (deployments[model.topology]) continue;
          deployments[model.topology] = { path, model, groups: loadSidecar(args, model, join6(projectRoot, path), inputs) };
        }
      }
      let version;
      try {
        version = parseVersionFile({
          format: VERSION_FORMAT,
          formatVersion: 1,
          ...meta,
          fppVersion: fppPin(all[0].inputs.fprime),
          exporter: { fprimeViz: toolVersion(), fpp: exporterFppVersion() },
          exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
          deployments
        });
      } catch (e) {
        die(e.message);
      }
      const out = args.flags.get("-o") ?? `${version.repo.split("/").pop()}-${version.commit.slice(0, 12)}.version.json`;
      writeFileSync3(out, `${JSON.stringify(version)}
`);
      note(`${version.repo} @ ${version.commit.slice(0, 12)}${version.branch ? ` (${version.branch})` : ""}: ${Object.keys(deployments).join(", ")}`);
      console.log(out);
      break;
    }
    case "host": {
      runHost({
        dataDir: resolve5(args.flags.get("--data") ?? process.env.FPVIZ_DATA ?? "fprime-viz-data"),
        port: Number(args.flags.get("--port") ?? process.env.PORT ?? 8080),
        listen: args.flags.get("--listen") ?? process.env.FPVIZ_LISTEN ?? "127.0.0.1",
        token: process.env.FPVIZ_UPLOAD_TOKEN || void 0,
        maxUpload: Number(process.env.FPVIZ_MAX_UPLOAD_MB ?? 64) << 20
      });
      break;
    }
    default:
      process.stdout.write(USAGE);
      process.exit(command && command !== "help" && command !== "--help" && command !== "-h" ? 1 : 0);
  }
}
main();
