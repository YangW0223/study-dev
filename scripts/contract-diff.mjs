#!/usr/bin/env node
/**
 * C：契约三栏报告（《三端自动化测试实施方案》第一批 C）。
 *
 * 三栏固定为：
 *   ① OpenAPI 语义变化（首版只做四类判定，其余进"需人工确认"）
 *   ② 生成物是否落后于指定快照
 *   ③ 可能受影响的消费点（weapp 生成客户端 / back 手写 api）
 *
 * 两条不可逾越的边界，报告里也会印出来：
 *   · **搜不到引用 ≠ 没有影响**（动态拼 URL、别名导出、字符串路由名都会漏）
 *   · **生成成功 ≠ 跟上了后端**（`pnpm gen:api` 拉不到后端时会静默回退旧快照，
 *     所以漂移只能在"给定快照之间"下结论；本工具不联网）
 *
 * 用法：
 *   node study-dev/scripts/contract-diff.mjs --base <openapi.json> --head <openapi.json> \
 *        [--weapp <weapp 仓库目录>] [--back <back 仓库目录>] [--generated-drift] [--json <出参文件>]
 *
 * 默认只读：不写源码、不改快照；--generated-drift 也只在临时目录里生成后再比对。
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const BREAKING = "破坏性";
const NON_BREAKING = "兼容";
const MANUAL = "需人工确认";

/** 首版承认的能力边界：四类语义 + 三类组合"看不懂就交人工"。 */
export const SUPPORTED = [
  "operation 增删",
  "参数位置/必填",
  "字段类型/可空/新增/删除（含嵌套对象逐层）",
  "枚举扩缩",
];
export const UNSUPPORTED_HINT =
  "oneOf/anyOf/allOf、判别式多态、回调/webhook、非 JSON 媒体类型 —— 首版一律标需人工确认，不猜兼容性";

function parseArgs(argv) {
  const args = { weapp: null, back: null, generatedDrift: false, json: null };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === "--generated-drift") {
      args.generatedDrift = true;
      continue;
    }
    if (!key.startsWith("--")) throw new Error(`无法识别的参数：${key}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--"))
      throw new Error(`${key} 缺参数值`);
    args[key.slice(2)] = value;
    i += 1;
  }
  for (const need of ["base", "head"]) {
    if (!args[need]) throw new Error(`缺少 --${need}（OpenAPI 快照文件路径）`);
  }
  return args;
}

const loadDoc = (path) => {
  const doc = JSON.parse(readFileSync(resolve(path), "utf8"));
  if (!doc.openapi || !doc.paths)
    throw new Error(`${path} 不像一份 OpenAPI 3 文档`);
  return doc;
};

/** 把 operations 摊平成 `METHOD /path` → { params, req, res }。 */
export function flatten(doc) {
  const out = new Map();
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const [method, op] of Object.entries(item ?? {})) {
      if (!op || typeof op !== "object" || method.startsWith("x-")) continue;
      const params = new Map();
      for (const p of [...(item.parameters ?? []), ...(op.parameters ?? [])]) {
        if (!p || !p.name) {
          continue;
        }
        params.set(`${p.in}:${p.name}`, {
          required: Boolean(p.required),
          schema: describeSchema(p.schema ?? {}, doc),
        });
      }
      out.set(`${method.toUpperCase()} ${path}`, {
        params,
        request: readBodySchema(op, doc),
        responses: readResponses(op, doc),
        tags: op.tags ?? [],
      });
    }
  }
  return out;
}

function readBodySchema(op, doc) {
  const content = op.requestBody?.content ?? {};
  const media = Object.keys(content);
  if (media.length === 0) return null;
  if (media.some((m) => m !== "application/json"))
    return { opaque: `媒体类型 ${media.join(",")}` };
  return describeSchema(content["application/json"].schema ?? {}, doc);
}

function readResponses(op, doc) {
  const out = new Map();
  for (const [status, resp] of Object.entries(op.responses ?? {})) {
    const content = resp?.content ?? {};
    const media = Object.keys(content);
    if (media.length === 0) {
      out.set(status, null);
      continue;
    }
    if (!media.every((m) => m === "application/json")) {
      out.set(status, { opaque: `媒体类型 ${media.join(",")}` });
      continue;
    }
    out.set(
      status,
      describeSchema(content["application/json"].schema ?? {}, doc),
    );
  }
  return out;
}

const OPAQUE_KEYS = ["oneOf", "anyOf", "allOf"];

/** 解析到"字段名 → {type, nullable, enum}"的扁平视图；解析不动就标 opaque。 */
export function describeSchema(raw, doc, depth = 0, seen = null) {
  let schema = raw;
  // 自指/互指 schema（节点树、评论树等）会无限展开；撞到重名就停下交人工，
  // 而不是 RangeError 把整份报告带崩。
  const visited = seen ?? new Set();
  if (schema?.$ref) {
    const name = schema.$ref.split("/").pop();
    if (visited.has(name)) return { opaque: `递归引用 ${name}` };
    visited.add(name);
    schema = doc?.components?.schemas?.[name] ?? { unresolvedRef: name };
  }
  if (!schema || typeof schema !== "object") return { opaque: "空 schema" };
  if (OPAQUE_KEYS.some((k) => schema[k]))
    return { opaque: "组合 schema（oneOf/anyOf/allOf）" };
  if (schema.type === "array") {
    return {
      kind: "array",
      items: describeSchema(schema.items ?? {}, doc, depth + 1, visited),
    };
  }
  const props = schema.properties;
  if (!props) {
    const type =
      schema.type ??
      (schema.unresolvedRef
        ? `未解析引用 ${schema.unresolvedRef}`
        : schema.enum
          ? "enum"
          : "未知类型");
    return {
      kind: "scalar",
      type,
      format: schema.format ?? null,
      nullable: Boolean(schema.nullable),
      enum: schema.enum ?? null,
    };
  }
  const fields = new Map();
  for (const [name, sub] of Object.entries(props)) {
    fields.set(name, {
      meta: describeSchema(sub ?? {}, doc, depth + 1, visited),
      required: (schema.required ?? []).includes(name),
    });
  }
  return {
    kind: "object",
    fields,
    requiredRaw: schema.required ?? null,
    unresolvedRef: schema.unresolvedRef,
  };
}

const typeName = (meta) =>
  meta.kind === "array"
    ? `array<${typeName(meta.items)}>`
    : (meta.opaque ??
      (meta.format ? `${meta.type}|format=${meta.format}` : meta.type) ??
      "未知结构");

function diffFields(base, head, doc, prefix, findings, direction = "response") {
  if (!base?.fields || !head?.fields) {
    if (
      (base?.opaque ?? null) !== (head?.opaque ?? null) ||
      typeName(base ?? {}) !== typeName(head ?? {})
    ) {
      findings.push({
        level: MANUAL,
        kind: "响应/请求结构",
        path: prefix,
        detail: "两侧不都是可展开对象，交人工核对",
      });
    }
    return;
  }
  for (const [name, entry] of head.fields) {
    const key = `${prefix}.${name}`;
    const before = base.fields.get(name);
    // 任一侧解析不动（oneOf/anyOf/allOf、未落地引用、非 JSON 媒体）→ 只交人工，
    // 不产出"类型变化=破坏性"这种看似精判的结论 —— 首版的能力边界就在这里。
    if (before && (before.meta.opaque || entry.meta.opaque)) {
      findings.push({
        level: MANUAL,
        kind: "结构无法可靠比对",
        path: key,
        detail: `${typeName(before.meta)} ⇄ ${typeName(entry.meta)}`,
      });
      continue;
    }
    if (!before) {
      // 请求侧新增必填 = 老请求会被拒；响应侧新增只是多给一个字段，读端可忽略。
      const requestSide = direction === "request";
      findings.push({
        level: requestSide && entry.required ? BREAKING : NON_BREAKING,
        kind: "字段新增",
        path: key,
        detail: requestSide
          ? `类型 ${typeName(entry.meta)}${entry.required ? "（必填 → 老请求会被拒）" : "（可选）"}`
          : `类型 ${typeName(entry.meta)}${entry.required ? "（必填）" : ""}`,
      });
      continue;
    }
    if (before.required !== entry.required) {
      findings.push({
        level: BREAKING,
        kind: "字段必填变化",
        path: key,
        detail: `${before.required} → ${entry.required}`,
      });
    }
    if (before.meta.kind === "object" && entry.meta.kind === "object") {
      // 两侧都是对象就逐层下去比：嵌套字段的删除/新增/类型变化不能再静默
      diffFields(
        { fields: before.meta.fields },
        { fields: entry.meta.fields },
        doc,
        key,
        findings,
        direction,
      );
    }
    if (typeName(before.meta) !== typeName(entry.meta)) {
      const formatOnly =
        before.meta.type &&
        entry.meta.type &&
        before.meta.type === entry.meta.type &&
        (before.meta.format ?? null) !== (entry.meta.format ?? null);
      findings.push({
        level: formatOnly ? MANUAL : BREAKING,
        kind: formatOnly ? "字段格式变化" : "字段类型变化",
        path: key,
        detail: formatOnly
          ? `format ${before.meta.format ?? "无"} → ${entry.meta.format ?? "无"}（type 没变，值形状可能变）`
          : `${typeName(before.meta)} → ${typeName(entry.meta)}`,
      });
    }
    if (before.meta.nullable !== entry.meta.nullable) {
      findings.push({
        level: BREAKING,
        kind: "可空性变化",
        path: key,
        detail: `${before.meta.nullable} → ${entry.meta.nullable}`,
      });
    }
    diffEnum(before.meta.enum, entry.meta.enum, key, findings);
  }
  for (const name of base.fields.keys()) {
    if (!head.fields.has(name)) {
      findings.push({
        // 请求侧删字段：老客户端还在传，服务端是否忽略要人判
        level: direction === "request" ? MANUAL : BREAKING,
        kind: direction === "request" ? "请求字段删除" : "字段删除",
        path: `${prefix}.${name}`,
        detail: direction === "request" ? "老客户端仍会发送，确认服务端处理" : "消费端读到的会是 undefined",
      });
    }
  }
}

function diffEnum(before, after, path, findings) {
  if (!before || !after) return;
  const added = after.filter((v) => !before.includes(v));
  const removed = before.filter((v) => !after.includes(v));
  if (removed.length)
    findings.push({
      level: BREAKING,
      kind: "枚举收缩",
      path,
      detail: `去掉 ${removed.join("、")}`,
    });
  if (added.length)
    findings.push({
      level: MANUAL,
      kind: "枚举扩展",
      path,
      detail: `新增 ${added.join("、")}；请求侧要确认可否传，响应侧要确认前端是否会遇到未知值`,
    });
}

function diffOperation(key, baseOp, headOp, doc, findings) {
  for (const [id, before] of baseOp.params) {
    const after = headOp.params.get(id);
    if (!after) {
      findings.push({
        level: BREAKING,
        kind: "参数删除",
        path: `${key} ?${id}`,
        detail: "老调用会静默丢参数",
      });
      continue;
    }
    if (before.required !== after.required) {
      findings.push({
        level: after.required ? BREAKING : NON_BREAKING,
        kind: "参数必填变化",
        path: `${key} ?${id}`,
        detail: `${before.required} → ${after.required}`,
      });
    }
    if (typeName(before.schema) !== typeName(after.schema)) {
      findings.push({
        level: BREAKING,
        kind: "参数类型变化",
        path: `${key} ?${id}`,
        detail: `${typeName(before.schema)} → ${typeName(after.schema)}`,
      });
    }
  }
  for (const id of headOp.params.keys()) {
    if (!baseOp.params.has(id)) {
      findings.push({
        level: headOp.params.get(id).required ? BREAKING : NON_BREAKING,
        kind: "参数新增",
        path: `${key} ?${id}`,
        detail: headOp.params.get(id).required ? "必填 → 老请求会被拒" : "可选",
      });
    }
  }
  diffFields(baseOp.request, headOp.request, doc, `${key} req`, findings, "request");
  for (const [status, headRes] of headOp.responses) {
    diffFields(
      baseOp.responses.get(status) ?? null,
      headRes,
      doc,
      `${key} res[${status}]`,
      findings,
      "response",
    );
  }
  for (const status of baseOp.responses.keys()) {
    if (!headOp.responses.has(status)) {
      findings.push({
        level: MANUAL,
        kind: "响应状态删除",
        path: `${key} res[${status}]`,
        detail: "确认客户端原本怎么处理该状态",
      });
    }
  }
}

export function diffDocs(baseDoc, headDoc) {
  const base = flatten(baseDoc);
  const head = flatten(headDoc);
  const findings = [];
  for (const [key, op] of head) {
    if (!base.has(key)) {
      findings.push({
        level: NON_BREAKING,
        kind: "operation 新增",
        path: key,
        detail: "",
      });
      continue;
    }
    diffOperation(key, base.get(key), op, headDoc, findings);
  }
  for (const key of base.keys()) {
    if (!head.has(key)) {
      findings.push({
        level: BREAKING,
        kind: "operation 删除",
        path: key,
        detail: "生成客户端会一起消失",
      });
    }
  }
  return findings;
}

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (
      entry === "node_modules" ||
      entry === ".git" ||
      entry === "dist" ||
      entry === "weapp-dist"
    )
      continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
};

/** 消费点：路径字面量 → 生成客户端/手写 api → 引用处。置信度如实分级。 */
export function consumersOf(path, weappDir, backDir) {
  const hits = [];
  const needle = `"${path}"`;
  const scan = (root, label) => {
    if (!root || !existsSync(root)) return;
    for (const file of walk(join(root, "src"))) {
      if (!/\.(ts|tsx|js|vue)$/.test(file)) continue;
      const text = readFileSync(file, "utf8");
      if (
        !text.includes(needle) &&
        !text.includes(`'${path}'`) &&
        !text.includes(`${path}\``)
      )
        continue;
      const lines = text
        .split("\n")
        .map((l, i) => [i + 1, l])
        .filter(([, l]) => l.includes(path));
      const rel = relative(root, file);
      hits.push({
        side: label,
        file: rel,
        lines: lines
          .slice(0, 3)
          .map(([n, l]) => `${n}: ${l.trim().slice(0, 90)}`),
      });
      const fnNames = lines.flatMap(([, l]) =>
        [...l.matchAll(/export (?:async )?function (\w+)/g)].map((m) => m[1]),
      );
      for (const fn of fnNames) {
        for (const file2 of walk(join(root, "src"))) {
          if (file2 === file || !/\.(ts|tsx|js|vue)$/.test(file2)) continue;
          const t2 = readFileSync(file2, "utf8");
          const used = t2
            .split("\n")
            .map((l, i) => [i + 1, l])
            .filter(([, l]) => new RegExp(`\\b${fn}\\s*\\(`).test(l));
          if (used.length) {
            hits.push({
              side: label,
              file: relative(root, file2),
              lines: used
                .slice(0, 2)
                .map(([n, l]) => `${n}: ${l.trim().slice(0, 90)}`),
              via: fn,
            });
          }
        }
      }
    }
  };
  scan(weappDir, "weapp");
  scan(backDir, "back");
  return hits;
}

/**
 * ②的实际判定：临时生成目录 vs 仓库里已提交的生成客户端。
 * 抽出来是为了能被单测直接喂两棵目录树 —— 跑真生成器要几秒且依赖 node_modules，
 * 而"漂移"这件事错在第 3 个分支就会静默漏掉。
 */
export function diffGeneratedTrees(generatedDir, committedDir) {
  const listing = (dir) =>
    (existsSync(dir) ? walk(dir) : []).map((f) => relative(dir, f)).sort();
  const genFiles = listing(generatedDir);
  const committedFiles = listing(committedDir);
  const diffs = [];
  for (const rel of new Set([...genFiles, ...committedFiles])) {
    const a = join(generatedDir, rel);
    const b = join(committedDir, rel);
    if (!existsSync(b)) diffs.push(`head 快照会新生成、仓库里还没有：${rel}`);
    else if (!existsSync(a))
      diffs.push(`仓库里有、head 快照不再生成：${rel}`);
    else if (readFileSync(a, "utf8") !== readFileSync(b, "utf8"))
      diffs.push(`内容不同：${rel}`);
  }
  return diffs;
}

function generatedDrift(headSnapshot, weappDir) {
  if (
    !weappDir ||
    !existsSync(join(weappDir, "openapi-ts-request.config.js"))
  ) {
    return {
      status: "未执行",
      detail: "没给 --weapp 或缺 openapi-ts-request.config.js",
    };
  }
  const work = mkdtempSync(join(tmpdir(), "contract-diff-"));
  try {
    symlinkSync(join(weappDir, "node_modules"), join(work, "node_modules"));
    writeFileSync(
      join(work, "api-docs.json"),
      readFileSync(resolve(headSnapshot)),
    );
    // 复用项目锁定的生成器与它的选项，只改两条路径：读临时快照、写到临时目录，
    // 并且只跑生成器本体 —— 不跑 pnpm gen:api（它会联网拉取，失败时静默回退旧快照）。
    const original = readFileSync(
      join(weappDir, "openapi-ts-request.config.js"),
      "utf8",
    );
    const patched = original
      .replace(/schemaPath:\s*'[^']*'/, "schemaPath: './api-docs.json'")
      .replace(/serversPath:\s*'[^']*'/, "serversPath: './gen-out'")
      .replace(
        /apiDocsUrl:\s*[^,\n]+/,
        "apiDocsUrl: 'http://127.0.0.1:1/never-fetch'",
      );
    writeFileSync(join(work, "openapi-ts-request.config.js"), patched);
    const output = execFileSync("npx", ["--no-install", "openapi"], {
      cwd: work,
      encoding: "utf8",
      stdio: "pipe",
    });
    const generated = join(work, "gen-out");
    const committed = join(weappDir, "src/services/gen");
    if (!existsSync(generated)) {
      return {
        status: "失败",
        detail: `生成器没有产出目录。输出：${String(output).slice(0, 300)}`,
      };
    }
    const diffs = diffGeneratedTrees(generated, committed);
    return {
      status: diffs.length ? "有漂移" : "一致",
      detail: diffs.slice(0, 20).join("\n  "),
    };
  } catch (err) {
    return {
      status: "失败",
      detail: String(err?.stderr ?? err?.stdout ?? err?.message ?? err).slice(
        0,
        400,
      ),
    };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const baseDoc = loadDoc(args.base);
  const headDoc = loadDoc(args.head);
  const weappDir = args.weapp ? resolve(args.weapp) : null;
  const backDir = args.back ? resolve(args.back) : null;

  const findings = diffDocs(baseDoc, headDoc);
  const byLevel = { [BREAKING]: [], [NON_BREAKING]: [], [MANUAL]: [] };
  for (const f of findings) (byLevel[f.level] ??= []).push(f);

  const weappSnapshot = loadDocIfExists(join(weappDir ?? "", "api-docs.json"));
  const snapshotMismatch = weappSnapshot
    ? JSON.stringify(weappSnapshot) !== JSON.stringify(headDoc)
    : null;
  const drift = args.generatedDrift
    ? generatedDrift(args.head, weappDir)
    : { status: "未执行", detail: "需要 --generated-drift（隔离生成，禁网）" };

  const lines = [];
  lines.push("# 契约三栏报告");
  lines.push("");
  lines.push(`- base：${args.base}`);
  lines.push(`- head：${args.head}`);
  lines.push(
    `- 首版语义判定范围：${SUPPORTED.join("、")}；${UNSUPPORTED_HINT}`,
  );
  lines.push("");
  lines.push("## ① OpenAPI 语义变化");
  if (findings.length === 0) lines.push("- 无差异");
  for (const level of [BREAKING, MANUAL, NON_BREAKING]) {
    const items = byLevel[level] ?? [];
    if (!items.length) continue;
    lines.push(`### ${level}（${items.length}）`);
    for (const f of items.slice(0, 60))
      lines.push(`- ${f.kind}｜${f.path}${f.detail ? `｜${f.detail}` : ""}`);
    if (items.length > 60) lines.push(`- …另有 ${items.length - 60} 条同类`);
  }
  lines.push("");
  lines.push("## ② 生成物是否落后于指定快照");
  lines.push(
    `- 隔离生成比对：**${drift.status}**${drift.detail ? `\n  ${drift.detail}` : ""}`,
  );
  lines.push(
    `- weapp 自带快照 vs head 快照（结构摘要）：**${
      weappSnapshot
        ? snapshotMismatch
          ? `不一致 —— weapp ${Object.keys(weappSnapshot.paths ?? {}).length} paths / head ${Object.keys(headDoc.paths ?? {}).length} paths，说明 weapp 的快照不是这份 head（或二者已分叉）`
          : "一致"
        : "未比较（没给 --weapp 或没有 api-docs.json）"
    }**`,
  );
  lines.push(
    "- 提醒：**生成成功 ≠ 跟上后端** —— `pnpm gen:api` 拉不到后端时会静默回退旧快照，本报告只在给定两份快照之间下结论。",
  );
  lines.push("");
  lines.push("## ③ 可能受影响的消费点");
  const touchedPaths = [
    ...new Set(
      findings
        .map((f) => (f.path.match(/^\S+ (\/[^ ?]*)/) ?? [])[1])
        .filter(Boolean),
    ),
  ];
  if (touchedPaths.length === 0)
    lines.push("- 本次无 operation 级变化涉及的具体路径");
  for (const p of touchedPaths.slice(0, 25)) {
    const hits = consumersOf(p, weappDir, backDir);
    if (hits.length === 0) {
      lines.push(
        `- \`${p}\`：**未搜到直接引用** —— 不等于无影响（动态拼 URL、别名导出、路由名不在本栏能力内）`,
      );
      continue;
    }
    for (const h of hits.slice(0, 6)) {
      lines.push(
        `- \`${p}\` → ${h.side}/${h.file}${h.via ? `（经函数 ${h.via}）` : ""}${h.lines.length ? `：${h.lines.join(" / ")}` : ""}`,
      );
    }
  }
  lines.push("");
  lines.push(
    `统计：破坏性 ${(byLevel[BREAKING] ?? []).length}｜需人工确认 ${(byLevel[MANUAL] ?? []).length}｜兼容 ${(byLevel[NON_BREAKING] ?? []).length}｜涉及路径 ${touchedPaths.length}`,
  );
  const report = lines.join("\n");
  console.log(report);
  if (args.json) {
    writeFileSync(
      resolve(args.json),
      JSON.stringify(
        { findings, drift, touchedPaths, snapshotMismatch },
        null,
        2,
      ),
    );
  }
}

function loadDocIfExists(path) {
  return path && existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : null;
}

if (process.argv[1] && process.argv[1].endsWith("contract-diff.mjs")) {
  main();
}
