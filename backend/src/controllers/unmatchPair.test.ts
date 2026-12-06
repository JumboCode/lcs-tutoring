/***********************************************
 * Tests for the unmatchPair request handler (#159). The database driver is
 * replaced by an in-memory fake that only records what the handler asks for,
 * and fetch throws, so nothing here can reach a real database.
 ***********************************************/

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Request, Response } from "express";
import { getTableName, Table } from "drizzle-orm";

type Write = { op: string; table: string; values?: object; set?: object };

const fake = vi.hoisted(() => {
  // Must be set before the controller is imported, in case the mocks below ever fail
  process.env.DATABASE_URL = "postgres://test:test@localhost:1/not-a-real-db";

  return {
    selectResults: [] as unknown[][], // one entry per select, in call order
    selectCount: 0,
    batches: [] as unknown[][],
    directWrites: [] as unknown[], // writes run on their own, outside a batch
    batchError: null as Error | null,
  };
});

// A write is inert until db.batch receives it; awaiting it directly is recorded
const write = (entry: Record<string, unknown>) => ({
  ...entry,
  then: (resolve: (v: unknown) => void) => {
    fake.directWrites.push(entry);
    resolve(undefined);
  },
});

vi.mock("dotenv/config", () => ({}));
vi.mock("node-mailjet", () => ({ default: { Client: class {} } }));
vi.mock("drizzle-orm/neon-http", () => ({
  drizzle: () => ({
    select: () => {
      fake.selectCount++;
      const result = Promise.resolve(fake.selectResults.shift() ?? []);
      const query: Record<string, unknown> = {
        from: () => query,
        where: () => query,
        limit: () => query,
        then: (a: never, b: never) => result.then(a, b),
      };
      return query;
    },
    insert: (table: unknown) => ({
      values: (values: object) => write({ op: "insert", table, values }),
    }),
    delete: (table: unknown) => ({
      where: () => write({ op: "delete", table }),
    }),
    update: (table: unknown) => ({
      set: (set: object) => ({ where: () => write({ op: "update", table, set }) }),
    }),
    batch: async (writes: unknown[]) => {
      if (fake.batchError) throw fake.batchError;
      fake.batches.push(writes);
      return [];
    },
  }),
}));

import { unmatchPair } from "./approvedMatchesController";

const match = { id: 10, tutor_id: "abc1234", tutee_id: 5, flagged: false, active: true };

const unmatch = async (...selects: unknown[][]) => {
  fake.selectResults = selects;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  await unmatchPair({ body: { pairId: match.id } } as Request, res as unknown as Response);
  return { status: res.status.mock.calls[0]?.[0] ?? 200, body: res.json.mock.calls[0][0] };
};

// The writes of the one batch, in a readable form
const batched = (): Write[] => {
  expect(fake.batches).toHaveLength(1);
  return (fake.batches[0] as Record<string, unknown>[]).map(({ op, table, values, set }) => ({
    op: op as string,
    table: getTableName(table as Table),
    ...(values ? { values: values as object } : {}),
    ...(set ? { set: set as object } : {}),
  }));
};

const endMatch: Write = {
  op: "update",
  table: "approved_matches",
  set: { active: false, inactive_date: expect.any(String), sent_email: false, flagged: false },
};

describe("unmatchPair", () => {
  const fetchSpy = vi.fn(() => {
    throw new Error("Tests must not use the network");
  });

  beforeEach(() => {
    fake.selectResults = [];
    fake.selectCount = 0;
    fake.batches = [];
    fake.directWrites = [];
    fake.batchError = null;
    fetchSpy.mockClear();
    vi.stubGlobal("fetch", fetchSpy);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    expect(fetchSpy).not.toHaveBeenCalled();
    // every write must go through the single batch, never one at a time
    expect(fake.directWrites).toEqual([]);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("frees the tutor and tutee and ends the match in one batch", async () => {
    const result = await unmatch([match], [{ id: 1 }], [{ id: 2 }]);

    expect(result).toEqual({ status: 200, body: { success: true, message: "Pair unmatched" } });
    expect(batched()).toEqual([
      { op: "insert", table: "unmatched", values: { tutor_id: "abc1234" } },
      { op: "delete", table: "matched" },
      { op: "delete", table: "matched" },
      { op: "insert", table: "unmatched", values: { tutee_id: 5 } },
      endMatch,
    ]);
  });

  it("gives both people priority when the match was flagged", async () => {
    await unmatch([{ ...match, flagged: true }], [{ id: 1 }], [{ id: 2 }]);

    const writes = batched();
    expect(writes).toContainEqual({ op: "update", table: "tutor", set: { priority: true } });
    expect(writes).toContainEqual({ op: "update", table: "tutee", set: { priority: true } });
    expect(writes.at(-1)).toEqual(endMatch);
  });

  it("still unmatches when the tutee has no matched row (bad data)", async () => {
    const result = await unmatch([match], [{ id: 1 }], []);

    expect(result.status).toBe(200);
    expect(batched()).toEqual([
      { op: "insert", table: "unmatched", values: { tutor_id: "abc1234" } },
      { op: "delete", table: "matched" },
      { op: "insert", table: "unmatched", values: { tutee_id: 5 } },
      endMatch,
    ]);
    expect(console.warn).toHaveBeenCalled();
  });

  it("refuses an already-unmatched pair without changing anything", async () => {
    const result = await unmatch([{ ...match, active: false }]);

    expect(result.status).toBe(400);
    expect(result.body.error).toMatch(/already unmatched/);
    expect(fake.selectCount).toBe(1);
    expect(fake.batches).toEqual([]);
  });

  it("returns 404 for an unknown match without changing anything", async () => {
    const result = await unmatch([]);

    expect(result).toEqual({ status: 404, body: { error: "Match not found" } });
    expect(fake.batches).toEqual([]);
  });

  it("refuses when the tutor has no matched row, without changing anything", async () => {
    const result = await unmatch([match], []);

    expect(result.status).toBe(400);
    expect(result.body.error).toMatch(/tutor/i);
    expect(fake.batches).toEqual([]);
  });

  it("returns a readable 500 when the batch fails", async () => {
    fake.batchError = new Error("connection string leaked here");

    const result = await unmatch([match], [{ id: 1 }], [{ id: 2 }]);

    expect(result).toEqual({ status: 500, body: { error: "Error unmatching pair" } });
  });
});
