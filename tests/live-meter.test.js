// liveMeter tests: public cost-meter aggregates, window split, no user data.
// Isolated temp database — never app.db.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { rmSync } from "node:fs";

const dbPath = join(dirname(fileURLToPath(import.meta.url)), `.meter-test-${Date.now()}.db`);
process.env.APP_DB_PATH = dbPath;
process.env.AUTH_PEPPER = "test-pepper";

const { sqlite } = await import("../server/local/ctx.ts");
const { localPlatform } = await import("../server/local/platform.ts");
const { Actions } = await import("../server/src/actions.ts");
const P = localPlatform();

after(() => {
  sqlite.close();
  rmSync(dbPath, { force: true });
});

const WINDOW_START = Date.UTC(2026, 10, 23, 14, 0, 0);
const DAY = 86400 * 1000;

function addEvent(userId, runId, action, i, o, r, at) {
  sqlite
    .prepare(
      "INSERT INTO usage_events (user_id, run_id, action, provider, model, input_tokens, output_tokens, reasoning_tokens, latency_ms, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    )
    .run(userId, runId, action, "meta", "muse-ember-1.0", i, o, r, 100, at);
}

// One plate pre-window, two plates in-window.
addEvent("u1", 1, "transcribe", 1000, 2000, 3000, WINDOW_START - DAY);
addEvent("u1", 2, "transcribe", 100, 200, 300, WINDOW_START + DAY);
addEvent("u2", 3, "compare", 10, 20, 30, WINDOW_START + DAY);

describe("liveMeter", () => {
  it("aggregates totals and the hackathon window split with no user data", async () => {
    const def = Actions.liveMeter;
    const fake = { user: null, platform: P };
    const r = await def.handler(fake, {});
    assert.equal(r.meter.plates, 3);
    assert.equal(r.meter.inputTokens, 1110);
    assert.equal(r.meter.outputTokens, 2220);
    assert.equal(r.meter.reasoningTokens, 3330);
    assert.equal(r.meter.event.plates, 2);
    assert.equal(r.meter.event.inputTokens, 110);
    assert.equal(r.meter.event.outputTokens, 220);
    assert.equal(r.meter.event.reasoningTokens, 330);
    const flat = JSON.stringify(r);
    assert.ok(!flat.includes("u1") && !flat.includes("u2"), "must not leak user ids");
  });

  it("returns zeros on an empty database", async () => {
    sqlite.prepare("DELETE FROM usage_events").run();
    const def = Actions.liveMeter;
    const r = await def.handler({ user: null, platform: P }, {});
    assert.equal(r.meter.plates, 0);
    assert.equal(r.meter.event.plates, 0);
  });
});
