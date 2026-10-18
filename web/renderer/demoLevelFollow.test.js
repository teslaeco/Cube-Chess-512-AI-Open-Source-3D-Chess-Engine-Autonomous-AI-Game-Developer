import { describe, expect, it, vi } from "vitest";
import { ChessRenderer } from "./ChessRenderer.js";
import { BoardRenderer } from "./BoardRenderer.js";
import { createSquareAddress } from "./coordinates.js";
import { AttractModeController } from "../demo/AttractModeController.js";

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

describe("intro and cross-level animation", () => {
  it("shows all eight levels from A to H before automated moves begin", () => {
    vi.useFakeTimers();
    const oldWindow = globalThis.window;
    const oldDocument = globalThis.document;
    const oldPerformance = globalThis.performance;
    globalThis.window = { setInterval, clearInterval };
    globalThis.document = { hidden: false };
    globalThis.performance = { now: () => 0 };
    try {
      const presentation = { busy: false, status: { kind: "active" } };
      const renderer = { startDemo: vi.fn(), setDemoLevel: vi.fn(), executeAutomatedMove: vi.fn() };
      const demo = new AttractModeController(presentation, renderer);
      demo.start();
      expect(renderer.startDemo).toHaveBeenCalledOnce();
      vi.advanceTimersByTime(280 * 7);
      expect(renderer.setDemoLevel.mock.calls.map(([level]) => level)).toEqual([1,2,3,4,5,6,7]);
      expect(demo.timer).toBeNull();
      vi.advanceTimersByTime(280);
      expect(demo.timer).not.toBeNull();
      demo.stop();
      expect(demo.introTimer).toBeNull();
      expect(demo.timer).toBeNull();
    } finally {
      globalThis.window = oldWindow;
      globalThis.document = oldDocument;
      globalThis.performance = oldPerformance;
      vi.useRealTimers();
    }
  });

  it("switches solid board exactly once when the moving piece crosses mid-animation", () => {
    const anim = { elapsed: 0, duration: 1 };
    const move = { pieceId: "rook", from: { z: 1 }, to: { z: 6 } };
    const boardRenderer = { activeLevel: 1, setLevels: vi.fn() };
    const renderer = {
      running: true, lastFrameTime: 0, demoIntroLevel: null,
      presentation: { appState: "demo", lastMove: move, levels: [] },
      boardRenderer,
      pieceRenderer: { animations: new Map([["rook", anim]]), update: vi.fn((dt) => { anim.elapsed += dt; }) },
      cameraController: { update: vi.fn(), camera: {} },
      sceneController: { render: vi.fn() },
      scheduleNextFrame: vi.fn(),
    };
    ChessRenderer.prototype.animate.call(renderer, 50);
    expect(boardRenderer.setLevels).not.toHaveBeenCalled();
    anim.elapsed = 0.47;
    ChessRenderer.prototype.animate.call(renderer, 100);
    expect(boardRenderer.setLevels).toHaveBeenCalledWith([], 6, { demo: true });
  });
});
