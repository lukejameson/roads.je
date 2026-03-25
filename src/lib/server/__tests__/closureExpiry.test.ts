import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockReturning = vi.fn();
const mockWhere = vi.fn(() => ({ returning: mockReturning }));
const mockSet = vi.fn(() => ({ where: mockWhere }));
const mockUpdate = vi.fn(() => ({ set: mockSet }));

const mockSelectDistinctWhere = vi.fn();
const mockInnerJoin = vi.fn(() => ({ where: mockSelectDistinctWhere }));
const mockFrom = vi.fn(() => ({ innerJoin: mockInnerJoin }));
const mockSelectDistinct = vi.fn(() => ({ from: mockFrom }));

vi.mock("../db", () => ({
  db: {
    update: () => mockUpdate(),
    selectDistinct: () => mockSelectDistinct(),
  },
  userClosures: {
    id: "id",
    type: "type",
    status: "status",
    endTime: "endTime",
    createdAt: "createdAt",
    resolvedAt: "resolvedAt",
    updatedAt: "updatedAt",
  },
  votes: {
    userClosureId: "userClosureId",
    voteType: "voteType",
    createdAt: "votes_createdAt",
  },
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn((a, b) => ({ type: "eq", field: a, value: b })),
  ne: vi.fn((a, b) => ({ type: "ne", field: a, value: b })),
  and: vi.fn((...conditions) => ({ type: "and", conditions })),
  lt: vi.fn((a, b) => ({ type: "lt", field: a, value: b })),
  gt: vi.fn((a, b) => ({ type: "gt", field: a, value: b })),
  isNull: vi.fn((a) => ({ type: "isNull", field: a })),
  isNotNull: vi.fn((a) => ({ type: "isNotNull", field: a })),
  inArray: vi.fn((a, b) => ({ type: "inArray", field: a, value: b })),
}));

import { expireOldClosures } from "../closureExpiry";

describe("closureExpiry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-15T12:00:00Z"));
    mockReturning.mockResolvedValue([]);
    mockSelectDistinctWhere.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("expireOldClosures", () => {
    it("should return 0 when no closures need to be updated", async () => {
      const result = await expireOldClosures();
      expect(result).toBe(0);
    });

    it("should call db.update four times (one per update rule)", async () => {
      await expireOldClosures();
      expect(mockUpdate).toHaveBeenCalledTimes(4);
    });

    it("should call db.selectDistinct once for the un-resolve check", async () => {
      await expireOldClosures();
      expect(mockSelectDistinct).toHaveBeenCalledTimes(1);
    });

    describe("rule 1: auto-resolve accidents after 24 hours", () => {
      it("should set status to resolved for matching accidents", async () => {
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        expect(calls[0]?.[0]?.status).toBe("resolved");
      });

      it("should set resolvedAt on auto-resolved accidents", async () => {
        const now = new Date("2025-01-15T12:00:00Z");
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        expect(calls[0]?.[0]?.resolvedAt).toEqual(now);
      });

      it("should return the count of auto-resolved accidents", async () => {
        mockReturning
          .mockResolvedValueOnce([{ id: "1" }, { id: "2" }])
          .mockResolvedValue([]);
        const result = await expireOldClosures();
        expect(result).toBe(2);
      });

      it("should log when accidents are auto-resolved", async () => {
        const consoleSpy = vi
          .spyOn(console, "log")
          .mockImplementation(() => {});
        mockReturning
          .mockResolvedValueOnce([{ id: "1" }])
          .mockResolvedValue([]);
        await expireOldClosures();
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            "Auto-resolved 1 accidents older than 24 hours",
          ),
        );
        consoleSpy.mockRestore();
      });

      it("should use a 24-hour window based on createdAt", async () => {
        const expectedTwentyFourHoursAgo = new Date("2025-01-14T12:00:00Z");
        const { lt } = await import("drizzle-orm");
        await expireOldClosures();
        expect(lt).toHaveBeenCalledWith(
          "createdAt",
          expectedTwentyFourHoursAgo,
        );
      });
    });

    describe("rule 2: un-resolve accidents with confirm vote after auto-resolve", () => {
      it("should query selectDistinct for confirm votes after resolvedAt", async () => {
        await expireOldClosures();
        expect(mockSelectDistinct).toHaveBeenCalledTimes(1);
        expect(mockInnerJoin).toHaveBeenCalledTimes(1);
      });

      it("should reset status to active, clear resolvedAt, reset createdAt when un-resolving", async () => {
        mockSelectDistinctWhere.mockResolvedValueOnce([{ id: "abc" }]);
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        const unResolveCall = calls[1]?.[0];
        expect(unResolveCall?.status).toBe("active");
        expect(unResolveCall?.resolvedAt).toBeNull();
        expect(unResolveCall?.createdAt).toBeInstanceOf(Date);
      });

      it("should return count of un-resolved accidents", async () => {
        mockReturning.mockResolvedValueOnce([]);
        mockSelectDistinctWhere.mockResolvedValueOnce([
          { id: "x" },
          { id: "y" },
        ]);
        mockReturning
          .mockResolvedValueOnce([{ id: "x" }, { id: "y" }])
          .mockResolvedValue([]);
        const result = await expireOldClosures();
        expect(result).toBe(2);
      });

      it("should log when accidents are un-resolved", async () => {
        const consoleSpy = vi
          .spyOn(console, "log")
          .mockImplementation(() => {});
        mockReturning.mockResolvedValueOnce([]);
        mockSelectDistinctWhere.mockResolvedValueOnce([{ id: "x" }]);
        mockReturning
          .mockResolvedValueOnce([{ id: "x" }])
          .mockResolvedValue([]);
        await expireOldClosures();
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            "Un-resolved 1 accidents due to confirm votes after auto-resolve",
          ),
        );
        consoleSpy.mockRestore();
      });

      it("should not call update for un-resolve when no qualifying votes exist", async () => {
        mockSelectDistinctWhere.mockResolvedValueOnce([]);
        await expireOldClosures();
        expect(mockUpdate).toHaveBeenCalledTimes(4);
      });
    });

    describe("rule 3: auto-hide resolved accidents at 36 hours from creation", () => {
      it("should set status to hidden for matching resolved accidents", async () => {
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        const rule3Arg = calls[2]?.[0];
        expect(rule3Arg?.status).toBe("hidden");
      });

      it("should not update resolvedAt (it was already set when resolved)", async () => {
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        const rule3Arg = calls[1]?.[0];
        expect(rule3Arg).not.toHaveProperty("resolvedAt");
      });

      it("should use createdAt (not resolvedAt) as the timing anchor with 36h window", async () => {
        const expectedThirtySixHoursAgo = new Date("2025-01-13T24:00:00Z");
        const { lt } = await import("drizzle-orm");
        await expireOldClosures();
        expect(lt).toHaveBeenCalledWith(
          "createdAt",
          new Date(
            new Date("2025-01-15T12:00:00Z").getTime() - 36 * 60 * 60 * 1000,
          ),
        );
      });

      it("should return the count of auto-hidden accidents", async () => {
        mockReturning
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ id: "1" }, { id: "2" }, { id: "3" }])
          .mockResolvedValue([]);
        const result = await expireOldClosures();
        expect(result).toBe(3);
      });

      it("should log when resolved accidents are auto-hidden", async () => {
        const consoleSpy = vi
          .spyOn(console, "log")
          .mockImplementation(() => {});
        mockReturning
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ id: "1" }, { id: "2" }])
          .mockResolvedValue([]);
        await expireOldClosures();
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            "Auto-hidden 2 resolved accidents 36 hours after creation",
          ),
        );
        consoleSpy.mockRestore();
      });
    });

    describe("rule 4: hide closures where endTime has passed", () => {
      it("should set status to hidden and resolvedAt for matching closures", async () => {
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        const rule4Arg = calls[2]?.[0];
        expect(rule4Arg?.status).toBe("hidden");
      });

      it("should return the count of closures expired by endTime", async () => {
        mockReturning
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ id: "1" }, { id: "2" }])
          .mockResolvedValueOnce([]);
        const result = await expireOldClosures();
        expect(result).toBe(2);
      });

      it("should log when closures are expired by endTime", async () => {
        const consoleSpy = vi
          .spyOn(console, "log")
          .mockImplementation(() => {});
        mockReturning
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ id: "1" }])
          .mockResolvedValueOnce([]);
        await expireOldClosures();
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining("Expired 1 closures with passed endTime"),
        );
        consoleSpy.mockRestore();
      });
    });

    describe("rule 5: hide non-accident closures older than 7 days", () => {
      it("should set status to hidden and resolvedAt for matching closures", async () => {
        await expireOldClosures();
        const calls = mockSet.mock.calls as any[][];
        const rule5Arg = calls[3]?.[0];
        expect(rule5Arg?.status).toBe("hidden");
        expect(rule5Arg?.resolvedAt).toBeInstanceOf(Date);
      });

      it("should return the count of closures expired by age", async () => {
        mockReturning
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ id: "1" }, { id: "2" }, { id: "3" }]);
        const result = await expireOldClosures();
        expect(result).toBe(3);
      });

      it("should log when closures are expired by age", async () => {
        const consoleSpy = vi
          .spyOn(console, "log")
          .mockImplementation(() => {});
        mockReturning
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ id: "1" }]);
        await expireOldClosures();
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            "Expired 1 closures older than 7 days without endTime",
          ),
        );
        consoleSpy.mockRestore();
      });

      it("should use a 7-day window", async () => {
        const expectedSevenDaysAgo = new Date("2025-01-08T12:00:00Z");
        const { lt } = await import("drizzle-orm");
        await expireOldClosures();
        expect(lt).toHaveBeenCalledWith("createdAt", expectedSevenDaysAgo);
      });

      it("should exclude accidents via ne(type, accident)", async () => {
        const { ne } = await import("drizzle-orm");
        await expireOldClosures();
        expect(ne).toHaveBeenCalledWith("type", "accident");
      });
    });

    describe("combined results", () => {
      it("should sum counts across all rules", async () => {
        mockReturning
          .mockResolvedValueOnce([{ id: "1" }])
          .mockResolvedValueOnce([{ id: "2" }, { id: "3" }])
          .mockResolvedValueOnce([{ id: "4" }])
          .mockResolvedValueOnce([{ id: "5" }, { id: "6" }, { id: "7" }]);
        const result = await expireOldClosures();
        expect(result).toBe(7);
      });

      it("should not log when no closures are updated", async () => {
        const consoleSpy = vi
          .spyOn(console, "log")
          .mockImplementation(() => {});
        mockReturning.mockResolvedValue([]);
        await expireOldClosures();
        expect(consoleSpy).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
      });
    });
  });
});
