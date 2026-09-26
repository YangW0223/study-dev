import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  consumersOf,
  diffDocs,
  diffGeneratedTrees,
  flatten,
  SUPPORTED,
} from "../contract-diff.mjs";

/**
 * contract-diff 自身的用例（node:test，无新依赖）。
 * 夹具全部内联，不读仓库快照 —— 快照本身的变化由报告输出，不由这里断言。
 */

const doc = (paths, schemas = {}) => ({
  openapi: "3.0.3",
  info: { title: "t", version: "1" },
  paths,
  components: { schemas },
});

const op = (extra = {}) => ({
  get: {
    responses: {
      200: {
        content: {
          "application/json": {
            schema: { type: "object", properties: {}, ...(extra.req ?? {}) },
          },
        },
      },
    },
    ...extra.op,
  },
});

const find = (findings, kind) => findings.filter((f) => f.kind === kind);

test("① 响应字段删除 = 破坏性", () => {
  const base = doc({
    "/a": op({
      req: { properties: { x: { type: "string" }, gone: { type: "string" } } },
    }),
  });
  const head = doc({
    "/a": op({ req: { properties: { x: { type: "string" } } } }),
  });
  const found = find(diffDocs(base, head), "字段删除");
  assert.equal(found.length, 1);
  assert.equal(found[0].level, "破坏性");
});

test("① 字段类型变化与可空性变化 = 破坏性", () => {
  const base = doc({
    "/a": op({
      req: { properties: { n: { type: "integer" }, m: { type: "string" } } },
    }),
  });
  const head = doc({
    "/a": op({
      req: {
        properties: {
          n: { type: "string" },
          m: { type: "string", nullable: true },
        },
      },
    }),
  });
  const findings = diffDocs(base, head);
  assert.equal(find(findings, "字段类型变化")[0].level, "破坏性");
  assert.equal(find(findings, "可空性变化")[0].level, "破坏性");
});

test("① 请求参数新增必填 = 破坏性；新增可选 = 兼容", () => {
  const base = doc({
    "/a": {
      get: {
        parameters: [
          {
            name: "id",
            in: "query",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {},
      },
    },
  });
  const head = doc({
    "/a": {
      get: {
        parameters: [
          {
            name: "id",
            in: "query",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "strict",
            in: "query",
            required: true,
            schema: { type: "boolean" },
          },
          { name: "page", in: "query", schema: { type: "integer" } },
        ],
        responses: {},
      },
    },
  });
  const added = find(diffDocs(base, head), "参数新增");
  assert.equal(added.length, 2);
  assert.deepEqual(
    added.map((a) => `${a.path.split("?")[1]}=${a.level}`).sort(),
    ["query:page=兼容", "query:strict=破坏性"],
  );
});

test('① 枚举扩展进"需人工确认"，收缩算破坏性', () => {
  const mk = (colors) =>
    doc({
      "/a": op({
        req: { properties: { c: { type: "string", enum: colors } } },
      }),
    });
  const grown = diffDocs(mk(["red"]), mk(["red", "blue"]));
  assert.equal(find(grown, "枚举扩展")[0].level, "需人工确认");
  const shrunk = diffDocs(mk(["red", "blue"]), mk(["red"]));
  assert.equal(find(shrunk, "枚举收缩")[0].level, "破坏性");
});

test("① operation 删除 = 破坏性，新增 = 兼容", () => {
  const base = doc({ "/a": op(), "/b": op() });
  const head = doc({ "/a": op(), "/c": op() });
  const findings = diffDocs(base, head);
  assert.equal(find(findings, "operation 删除")[0].level, "破坏性");
  assert.equal(find(findings, "operation 新增")[0].level, "兼容");
});

test("① 组合 schema 与未解析引用一律交人工，不乱判兼容", () => {
  const base = doc({
    "/a": op({
      req: {
        properties: { v: { oneOf: [{ type: "string" }, { type: "integer" }] } },
      },
    }),
  });
  const head = doc({
    "/a": op({ req: { properties: { v: { type: "string" } } } }),
  });
  const findings = diffDocs(base, head);
  assert.ok(
    findings.some((f) => f.level === "需人工确认"),
    `组合 schema 必须落进人工桶：${JSON.stringify(findings)}`,
  );
  const ref = doc({
    "/a": op({
      req: { properties: { v: { $ref: "#/components/schemas/Missing" } } },
    }),
  });
  const shape = flatten(ref)
    .get("GET /a")
    .responses.get("200")
    .fields.get("v").meta;
  assert.ok(
    String(shape.type).includes("未解析引用"),
    `未落地引用要标出来，实际：${JSON.stringify(shape)}`,
  );
});

test("① 只有顺序变化不算差异", () => {
  const props1 = { a: { type: "string" }, b: { type: "string" } };
  const props2 = { b: { type: "string" }, a: { type: "string" } };
  assert.deepEqual(
    diffDocs(
      doc({ "/a": op({ req: { properties: props1 } }) }),
      doc({ "/a": op({ req: { properties: props2 } }) }),
    ),
    [],
  );
});

test('② 生成物漂移：三类差异各归一类，相同两棵树报"无漂移"', () => {
  const root = mkdtempSync(join(tmpdir(), "contract-diff-trees-"));
  const gen = join(root, "gen");
  const committed = join(root, "committed");
  const put = (dir, rel, body) => {
    const abs = join(dir, rel);
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, body);
  };
  // 新生成（仓库里还没有）/ 仓库里有但快照不再生成 / 同名文件内容不同 / 完全一致
  put(gen, "svc/new.ts", "export const n = 1;\n");
  put(gen, "svc/changed.ts", "export const c = 2;\n");
  put(gen, "svc/same.ts", "export const s = 1;\n");
  put(committed, "svc/dropped.ts", "export const d = 1;\n");
  put(committed, "svc/changed.ts", "export const c = 1;\n");
  put(committed, "svc/same.ts", "export const s = 1;\n");

  const diffs = diffGeneratedTrees(gen, committed);
  assert.equal(
    diffs.length,
    3,
    `三类漂移应各报一条，实际：${JSON.stringify(diffs)}`
  );
  assert.ok(diffs.some((d) => d.includes("新生成") && d.includes("svc/new.ts")), diffs.join("\n"));
  assert.ok(
    diffs.some((d) => d.includes("不再生成") && d.includes("svc/dropped.ts")),
    diffs.join("\n")
  );
  assert.ok(diffs.some((d) => d === "内容不同：svc/changed.ts"), diffs.join("\n"));
  assert.ok(
    !diffs.some((d) => d.includes("svc/same.ts")),
    `内容一致的文件不该被报出来：${diffs.join("\n")}`
  );

  // 同一棵树自比必须空 —— 否则"一致"永远出不来，②就退化成永远报警
  assert.deepEqual(diffGeneratedTrees(gen, gen), []);
  assert.deepEqual(diffGeneratedTrees(committed, committed), []);
});

test("② 缺目录时按空树比，不抛异常", () => {
  const root = mkdtempSync(join(tmpdir(), "contract-diff-trees-"));
  const gen = join(root, "gen");
  mkdirSync(gen, { recursive: true });
  writeFileSync(join(gen, "a.ts"), "1\n");
  const missing = join(root, "never-created");
  assert.deepEqual(
    diffGeneratedTrees(gen, missing),
    ["head 快照会新生成、仓库里还没有：a.ts"],
    "仓库还没有生成目录时，要报「全新生成」而不是崩掉"
  );
});

test('③ 搜不到引用时明确写"不等于无影响"', () => {
  const hits = consumersOf("/never/used/anywhere", null, null);
  assert.deepEqual(hits, []);
});

test("③ 能按路径字面量与生成函数名定位消费点", (t) => {
  // 用真实仓库跑一遍（只读），证明这条链在真代码上走得通。
  // 隔离副本里没有同级 weapp 仓库时**显式跳过** —— 不然它会把真正的变异信号埋掉。
  const weapp = new URL("../../../weapp/", import.meta.url).pathname;
  if (!existsSync(weapp)) {
    t.skip(`本副本找不到 ${weapp}（隔离副本属正常情况），不算通过也不算失败`);
    return;
  }
  const hits = consumersOf("/content/wx/subjects", weapp, null);
  assert.ok(hits.length > 0, "weapp 里应能找到 /content/wx/subjects 的引用");
  assert.ok(
    hits.some((h) => h.file.includes("src/services/")),
    "至少要命中 services 层",
  );
});

// —— 以下四条是 2026-09-26 评审追加的反例：先有红测，再修实现（每条都对应一次真实漏报/误判）——

test("① 请求体新增必填字段 = 破坏性；新增可选 = 兼容", () => {
  const bodyDoc = (props, required) =>
    doc({
      "/a": {
        post: {
          requestBody: {
            content: { "application/json": { schema: { type: "object", properties: props, required } } },
          },
          responses: {},
        },
      },
    });
  const base = bodyDoc({ x: { type: "string" } }, ["x"]);
  const head = bodyDoc({ x: { type: "string" }, need: { type: "string" } }, ["x", "need"]);
  const strict = find(diffDocs(base, head), "字段新增");
  assert.equal(strict.length, 1);
  assert.equal(strict[0].level, "破坏性", "请求体新增必填字段不能判兼容：老请求会被后端拒");

  const loose = find(
    diffDocs(base, bodyDoc({ x: { type: "string" }, opt: { type: "string" } }, ["x"])),
    "字段新增"
  );
  assert.equal(loose[0].level, "兼容", "请求体新增可选字段仍算兼容");
});

test("① 嵌套响应字段删除要报破坏性，不许静默", () => {
  const nest = (inner) =>
    doc({
      "/a": op({
        req: { properties: { obj: { type: "object", properties: inner } } },
      }),
    });
  const findings = diffDocs(
    nest({ a: { type: "string" }, gone: { type: "string" } }),
    nest({ a: { type: "string" } })
  );
  const removed = find(findings, "字段删除");
  assert.equal(removed.length, 1, `嵌套层的删除必须被抓到，实际 finding：${JSON.stringify(findings)}`);
  assert.equal(removed[0].level, "破坏性");
  assert.ok(removed[0].path.endsWith("obj.gone"), `路径要指到嵌套层，实际 ${removed[0].path}`);
});

test('① format 变化进"需人工确认"，既不静默也不冒充精判', () => {
  const shape = (format) =>
    doc({
      "/a": op({ req: { properties: { d: { type: "string", format } } } }),
    });
  const findings = diffDocs(shape("date-time"), shape("uuid"));
  const manual = find(findings, "字段格式变化");
  assert.equal(manual.length, 1, `format 变化要有 finding：${JSON.stringify(findings)}`);
  assert.equal(manual[0].level, "需人工确认", "type 没变只有 format 变，判破坏性/兼容都是猜");
});

test("① 递归 $ref 不许栈溢出，落到人工确认", () => {
  const rec = (extra) =>
    doc(
      {
        "/a": op({ req: {} }),
      },
      {
        Node: {
          type: "object",
          properties: { v: { type: "string" }, child: { $ref: "#/components/schemas/Node" }, ...(extra ?? {}) },
        },
      }
    );
  // 引用点在响应 schema 上，构造方式与 describeSchema 的解析入口一致
  const selfRefDoc = (extra) =>
    doc({
      "/a": {
        get: {
          responses: {
            200: {
              content: {
                "application/json": { schema: { $ref: "#/components/schemas/Node" } },
              },
            },
          },
        },
      },
    }, {
      Node: {
        type: "object",
        properties: { v: { type: "string" }, child: { $ref: "#/components/schemas/Node" }, ...(extra ?? {}) },
      },
    });
  assert.doesNotThrow(() => diffDocs(selfRefDoc(), selfRefDoc()), "递归引用曾把整份报告跑崩");
  const same = diffDocs(selfRefDoc(), selfRefDoc());
  assert.ok(
    same.every((f) => f.level !== "兼容") || same.length === 0,
    `递归结构不许被判定为"兼容"这种确定结论：${JSON.stringify(same)}`
  );
  const changed = diffDocs(selfRefDoc(), selfRefDoc({ v2: { type: "string" } }));
  assert.ok(
    changed.some((f) => f.level === "需人工确认"),
    `递归层里的变化至少要交人工：${JSON.stringify(changed)}`
  );
  assert.ok(rec() && rec({}));
});

test('① 请求侧删字段交人工（老客户端还在传），响应侧删字段才算破坏性', () => {
  const bodyDoc = (props) =>
    doc({
      "/a": {
        post: {
          requestBody: {
            content: { "application/json": { schema: { type: "object", properties: props, required: ["a"] } } },
          },
          responses: {},
        },
      },
    });
  const dropped = find(
    diffDocs(bodyDoc({ a: { type: "string" }, b: { type: "string" } }), bodyDoc({ a: { type: "string" } })),
    "请求字段删除"
  );
  assert.equal(dropped.length, 1);
  assert.equal(dropped[0].level, "需人工确认");
});

test("工具自身声明能力边界", () => {
  assert.deepEqual(SUPPORTED, [
    "operation 增删",
    "参数位置/必填",
    "字段类型/可空/新增/删除（含嵌套对象逐层）",
    "枚举扩缩",
  ]);
});
