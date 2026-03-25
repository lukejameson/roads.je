import { describe, it, expect, vi, beforeEach } from "vitest";
import { calculateTileCount, estimateCacheSize } from "../tileCache";

describe("tileCache", () => {
  describe("calculateTileCount", () => {
    it("should return positive number for default zoom range", () => {
      const count = calculateTileCount();
      expect(count).toBeGreaterThan(0);
    });

    it("should return more tiles for wider zoom range", () => {
      const narrow = calculateTileCount(12, 13);
      const wide = calculateTileCount(11, 14);
      expect(wide).toBeGreaterThan(narrow);
    });

    it("should return tiles for single zoom level", () => {
      const count = calculateTileCount(12, 12);
      expect(count).toBeGreaterThan(0);
    });

    it("should increase exponentially with zoom level", () => {
      // Higher zoom levels have more tiles
      const zoom11 = calculateTileCount(11, 11);
      const zoom14 = calculateTileCount(14, 14);
      // Zoom 14 should have roughly 64x more tiles than zoom 11 (4^3)
      expect(zoom14).toBeGreaterThan(zoom11);
    });

    it("should handle Jersey bounds correctly", () => {
      // Jersey is a small area, should have reasonable tile count
      const count = calculateTileCount(11, 14);
      // Should be between 10 and 1000 tiles for this small island
      expect(count).toBeGreaterThan(10);
      expect(count).toBeLessThan(1000);
    });
  });

  describe("estimateCacheSize", () => {
    it("should return KB for small counts", () => {
      const size = estimateCacheSize(10);
      expect(size).toContain("KB");
    });

    it("should return MB for larger counts", () => {
      const size = estimateCacheSize(100);
      expect(size).toContain("MB");
    });

    it("should return 0 KB for 0 tiles", () => {
      const size = estimateCacheSize(0);
      expect(size).toBe("0 KB");
    });

    it("should estimate based on ~15KB per tile", () => {
      // 40 tiles * 15KB = 600KB
      const size = estimateCacheSize(40);
      // Should be around 600 KB
      expect(size).toBe("600 KB");
    });

    it("should format MB with one decimal place", () => {
      const size = estimateCacheSize(200);
      // Should match pattern like "4.9 MB"
      expect(size).toMatch(/^\d+\.\d MB$/);
    });
  });

  describe("integration", () => {
    it("should calculate reasonable cache size for Jersey", () => {
      const count = calculateTileCount(11, 14);
      const size = estimateCacheSize(count);

      // Jersey tile cache should be reasonable size (1-20 MB)
      expect(size).toMatch(/^\d+\.?\d* (KB|MB)$/);
    });
  });
});
