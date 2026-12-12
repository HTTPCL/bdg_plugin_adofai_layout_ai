const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

test("renderer collects visible ordinary markers and preserves simultaneous count", async () => {
  let exporter;
  let panel;
  const snapshot = {
    name: "fixture",
    tracks: [
      { id: "a", type: "notes", name: "Notes", hidden: false },
      { id: "b", type: "plugin:bpm", name: "Tempo", hidden: false },
      { id: "c", type: "notes", name: "Hidden", hidden: true },
    ],
    markers: [
      { trackId: "a", beat: 0.3, timeMs: 120, attrs: {} },
      { trackId: "a", beat: 0.30000000001, timeMs: 120, attrs: {} },
      { trackId: "b", beat: 0.3, timeMs: 120, attrs: {} },
      { trackId: "c", beat: 1, timeMs: 500, attrs: {} },
      { trackId: "a", beat: 1, timeMs: 500, attrs: {} },
    ],
  };
  const notices = [];
  const api = {
    id: "test", version: "0.1", log() {},
    project: { snapshot: () => snapshot, bpmAtBeat: () => 120 },
    storage: { get: (_key, fallback) => fallback, set() {} },
    ui: {
      notify: (item) => notices.push(item), openPanel() {},
      registerPanel: (def) => { panel = def; return { uid: 1, dispose() {} }; },
      registerExporter: (def) => { exporter = def; return () => {}; },
    },
    system: { saveFile: async () => ({ canceled: false, filePath: "C:/out/chart.adofai" }) },
    callMain: async (_method, payload) => {
      assert.equal(JSON.stringify(payload.request.groups.map((g) => g.count)), "[2,1]");
      assert.equal(payload.request.groups[0].beat, 0.3);
      return { ok: true, report: { tiles: 3, pseudo_tiles: [] } };
    },
  };
  const context = { window: { __bdgPluginRegister: (activate) => { context.dispose = activate(api); } }, document: {} };
  vm.runInNewContext(await fs.readFile(path.join(__dirname, "..", "renderer.js"), "utf8"), context);
  await exporter.run();
  assert.equal(notices[0].type, "success");
  assert.ok(panel);
});

test("main handler executes argv without shell and refuses overwrite", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "bdg-plugin-test-"));
  const destination = path.join(root, "result.adofai");
  const entry = path.join(root, "stub.js");
  await fs.writeFile(entry, `
    const fs=require('node:fs');
    const args=process.argv.slice(2);
    const get=k=>args[args.indexOf(k)+1];
    fs.writeFileSync(get('--out'), 'chart');
    fs.writeFileSync(get('--out')+'.report.json', JSON.stringify({tiles:2,pseudo_tiles:[]}));
  `);
  let handler;
  require("../main.js")({ registerHandler: (_name, fn) => { handler = fn; }, onDispose() {}, log() {} });
  const payload = {
    command: process.execPath,
    commandArgs: [entry],
    request: { schema_version: 1, groups: [{ beat: 0, time_ms: 0, bpm: 120, count: 1 }] },
    outputPath: destination,
  };
  try {
    const result = await handler(payload);
    assert.equal(result.ok, true, result.error);
    assert.equal(await fs.readFile(destination, "utf8"), "chart");
    const again = await handler(payload);
    assert.equal(again.ok, false);
    assert.match(again.error, /already exists|已存在/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
