import { describe, expect, it, vi } from "vitest";
import { ChessRenderer } from "./ChessRenderer.js";
import { BoardRenderer } from "./BoardRenderer.js";
import { createSquareAddress } from "./coordinates.js";

describe("attract demo: moving showcase board", () => {
  it("keeps the destination level after automated demonstration moves", () => {
    const presentation = {
      appState: "demo",
      activeLevel: 0,
      executeMove: vi.fn(() => { presentation.activeLevel = 5; return true; }),
      setActiveLevel: vi.fn(),
    };
    const renderer = { presentation, refresh: vi.fn() };
    expect(ChessRenderer.prototype.executeAutomatedMove.call(renderer, { pieceId: "rook" })).toBe(true);
    expect(presentation.activeLevel).toBe(5);
    expect(presentation.setActiveLevel).not.toHaveBeenCalled();
    expect(renderer.refresh).toHaveBeenCalledOnce();
  });

  it("keeps a real player's manually selected level during computer moves", () => {
    const presentation = {
      appState: "playing",
      activeLevel: 2,
      executeMove: vi.fn(() => { presentation.activeLevel = 6; return true; }),
      setActiveLevel: vi.fn((level) => { presentation.activeLevel = level; }),
    };
    const renderer = { presentation, refresh: vi.fn() };
    expect(ChessRenderer.prototype.executeAutomatedMove.call(renderer, { pieceId: "rook" })).toBe(true);
    expect(presentation.activeLevel).toBe(2);
    expect(presentation.setActiveLevel).toHaveBeenCalledWith(2);
  });

  it("shows an opaque permanent base while a second active board travels between levels", () => {
    const board = new BoardRenderer(Array.from({ length: 8 }, (_, z) => createSquareAddress(0, 0, z)));
    const levels = Array.from({ length: 8 }, (_, index) => ({ index, visible: true }));
    for (const activeLevel of [1, 3, 5, 7]) {
      board.setLevels(levels, activeLevel, { demo: true });
      expect(board.levelMaterials.get(0)[0].opacity).toBe(board.visualTheme.activeOpacity);
      expect(board.levelMaterials.get(activeLevel)[0].opacity).toBe(board.visualTheme.activeOpacity);
      expect(board.levelGroups.get(0).visible).toBe(true);
      expect(board.levelMaterials.get((activeLevel + 1) % 7 + 1)[0].opacity).toBeLessThan(0.2);
    }
    board.setLevels(levels, 5);
    expect(board.levelMaterials.get(0)[0].opacity).toBeLessThan(0.2);
    board.dispose();
  });
});
