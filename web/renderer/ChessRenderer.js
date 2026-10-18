import { BoardRenderer } from "./BoardRenderer.js";
import { CameraController } from "./CameraController.js";
import {
  OPEN_SOURCE_PRESET,
  PieceGeometryFactory,
  PLAYER_SELECTABLE_VISUAL_PRESETS,
} from "./PieceGeometryFactory.js";
import { PieceRenderer } from "./PieceRenderer.js";
import { SceneController } from "./SceneController.js";
import { SelectionController } from "./SelectionController.js";
import { executeAutomatedMovePreservingLevel } from "./automatedMove.js";
import { normalizeLabLedColorSettings } from "../state/labLedColorSettings.js";

export class ChessRenderer {
  constructor(container, presentation, onStateChange) {
    this.presentation = presentation;
    this.onStateChange = onStateChange;
    this.sceneController = new SceneController(container);
    this.cameraController = new CameraController(this.sceneController.renderer.domElement);
    const state = presentation.snapshot();
    const pieceFactory = new PieceGeometryFactory();
    const initialPreset =
      PLAYER_SELECTABLE_VISUAL_PRESETS.includes(state.gameConfig?.pieceSet)
        ? state.gameConfig.pieceSet
        : OPEN_SOURCE_PRESET;
    pieceFactory.setLabLedColorSettings(
      state.gameConfig?.labLedColorSettings,
    );
    pieceFactory.setVisualMode(initialPreset);
    this.boardRenderer = new BoardRenderer(state.squares);
    this.pieceRenderer = new PieceRenderer(
      state.pieces,
      pieceFactory,
      (active) => this.handleAnimationState(active),
    );
    this.sceneController.scene.add(this.boardRenderer.group, this.pieceRenderer.group);
    this.boardRenderer.setVisualTheme(
      initialPreset,
      state.gameConfig?.labLedColorSettings,
    );
    this.sceneController.setVisualTheme(
      initialPreset,
      state.gameConfig?.labLedColorSettings,
    );
    this.selection = new SelectionController(
      this.sceneController.renderer.domElement,
      this.cameraController.camera,
      [this.pieceRenderer.group, this.boardRenderer.group],
      () => this.presentation.activeLevel,
      (metadata) => this.select(metadata),
      () => this.presentation.canHumanInteract(),
    );
    this.lastFollowedMove = null;
    this.demoIntroLevel = null;
    this.applyPresentation(state);
    this.resize = this.resize.bind(this);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
    this.resize();
    // Fit only after the real canvas aspect is known. Fitting at the constructor's
    // temporary 1:1 aspect cropped portrait screens and over-shrank desktop views.
    this.cameraController.setBoardObject(this.boardRenderer.group);
    this.running = true;
    this.lastFrameTime = performance.now();
    this.frame = null;
    this.frameTimer = null;
    this.scheduleNextFrame();
  }

  select(metadata) {
    if (!this.presentation.canHumanInteract()) return;
    if (!metadata) this.presentation.clearSelection();
    else if (metadata.kind === "piece") this.presentation.selectPiece(metadata.piece);
    else if (metadata.kind === "square") this.presentation.selectSquare(metadata.square);
    this.applyPresentation(this.presentation.snapshot());
  }

  handleAnimationState(active) {
    this.presentation.setBusy(active);
    this.onStateChange(this.presentation.snapshot());
    if (!active) queueMicrotask(() => this.selection.flushPendingSelection());
  }

  applyPresentation(state) {
    const demo = state.appState === "demo";
    const moving = demo && state.lastMove && this.pieceRenderer.animations.get(state.lastMove.pieceId);
    const level = demo && this.demoIntroLevel != null
      ? this.demoIntroLevel
      : moving && moving.elapsed < moving.duration * 0.48
        ? state.lastMove.from.z
        : state.activeLevel;
    this.boardRenderer.setLevels(state.levels, level, { demo });
    this.boardRenderer.setHighlights(state.selectedSquare, state.legalTargets);
    this.pieceRenderer.sync(state.pieces, state.capturedPieces, state.lastMove);
    this.pieceRenderer.setSelected(state.selectedPieceId);
    this.pieceRenderer.setLevelVisibility(state.levels);
    if (state.lastMove?.sequence != null && state.lastMove.sequence !== this.lastFollowedMove) {
      this.lastFollowedMove = state.lastMove.sequence;
      if (state.appState === "demo") this.cameraController.followLevel(state.lastMove.to.z);
      else this.cameraController.followSquare(state.lastMove.to);
    }
    this.onStateChange(this.presentation.snapshot());
  }

  refresh() { this.applyPresentation(this.presentation.snapshot()); }

  setActiveLevel(level) {
    this.presentation.setActiveLevel(level);
    this.refresh();
    this.cameraController.followLevel(level);
  }

  startGame(config) {
    this.selection.clearPendingSelection();
    this.presentation.startGame(config);
    this.setPieceVisualPreset(this.presentation.gameConfig.pieceSet, {
      refresh: false,
      labLedColorSettings:
        this.presentation.gameConfig.labLedColorSettings,
    });
    this.lastFollowedMove = null;
    this.demoIntroLevel = null;
    this.refresh();
    this.cameraController.activeLayerView(this.presentation.activeLevel, true);
  }

  startLocalGame() { this.startGame({ mode: "local" }); }

  startDemo() {
    this.selection.clearPendingSelection();
    this.presentation.startDemo();
    this.setPieceVisualPreset(this.presentation.gameConfig.pieceSet, {
      refresh: false,
      labLedColorSettings:
        this.presentation.gameConfig.labLedColorSettings,
    });
    this.lastFollowedMove = null;
    this.demoIntroLevel = 0;
    this.refresh();
    this.cameraController.fitBoard(false);
  }

  setDemoLevel(level) {
    if (this.presentation.appState !== "demo") return;
    this.demoIntroLevel = level;
    this.refresh();
  }

  executeAutomatedMove(move) {
    // In attract mode the showcase board follows each destination layer. In a
    // real match preserve the manually chosen player view as before.
    if (this.presentation.appState === "demo") this.demoIntroLevel = null;
    const executed = this.presentation.appState === "demo"
      ? this.presentation.executeMove(move, { allowBusy: true })
      : executeAutomatedMovePreservingLevel(this.presentation, move);
    if (executed) this.refresh();
    return executed;
  }

  newGame() {
    this.selection.clearPendingSelection();
    this.presentation.resetGame({ appState: "playing", preserveMenu: true });
    this.refresh();
    this.cameraController.activeLayerView(this.presentation.activeLevel, true);
  }

  loadGame(serialized) {
    this.selection.clearPendingSelection();
    this.presentation.load(serialized);
    this.setPieceVisualPreset(this.presentation.gameConfig.pieceSet, {
      refresh: false,
      labLedColorSettings:
        this.presentation.gameConfig.labLedColorSettings,
    });
    this.lastFollowedMove = null;
    this.refresh();
    this.cameraController.activeLayerView(this.presentation.activeLevel, true);
  }

  setPieceVisualPreset(
    preset,
    {
      refresh = true,
      labLedColorSettings =
        this.presentation.gameConfig?.labLedColorSettings,
    } = {},
  ) {
    const requested = PLAYER_SELECTABLE_VISUAL_PRESETS.includes(preset)
      ? preset
      : OPEN_SOURCE_PRESET;
    const factory = this.pieceRenderer.factory;
    const normalizedSettings = normalizeLabLedColorSettings(
      labLedColorSettings,
    );
    const settingsChange = factory.setLabLedColorSettings(normalizedSettings);
    const presetChanged = factory.__forgeVisualMode !== requested;
    if (presetChanged) factory.setVisualMode(requested);
    const piecesChanged =
      presetChanged ||
      (requested === OPEN_SOURCE_PRESET && settingsChange.piecesChanged);
    if (piecesChanged) {
      this.pieceRenderer.rebuildAll();
      this.pieceRenderer.setLevelVisibility(this.presentation.snapshot().levels);
    }
    this.boardRenderer.setVisualTheme(requested, normalizedSettings);
    this.sceneController.setVisualTheme(requested, normalizedSettings);
    if (refresh) this.refresh();
    return presetChanged || settingsChange.changed;
  }

  setLabLedColorSettings(settings, { refresh = true } = {}) {
    const normalized = normalizeLabLedColorSettings(settings);
    this.presentation.gameConfig.labLedColorSettings = normalized;
    return this.setPieceVisualPreset(this.presentation.gameConfig.pieceSet, {
      refresh,
      labLedColorSettings: normalized,
    });
  }

  undo() { if (this.presentation.undo()) this.refresh(); }
  redo() { if (this.presentation.redo()) this.refresh(); }
  openMenu() { this.presentation.openMenu(); this.refresh(); }
  closeMenu() { this.presentation.closeMenu(); this.refresh(); }
  setLanguage(language) { this.presentation.setLanguage(language); this.refresh(); }
  setBrightness(value) { this.sceneController.setBrightness(value); }
  setFog(enabled) { this.sceneController.setFog(enabled); }
  showAllLevels() { this.presentation.showAllLevels(); this.refresh(); }
  isolateActiveLevel() { this.presentation.isolateActiveLevel(); this.refresh(); }
  cubeView() { this.cameraController.fitBoard(false); }
  activeLayerView() { this.cameraController.activeLayerView(this.presentation.activeLevel); }

  resize() {
    const parent = this.sceneController.renderer.domElement.parentElement;
    const width = Math.max(1, parent.clientWidth);
    const height = Math.max(1, parent.clientHeight);
    this.sceneController.resize(width, height);
    this.cameraController.resize(width, height);
  }

  resetCamera() { this.cameraController.activeLayerView(this.presentation.activeLevel, false); }

  scheduleNextFrame() {
    if (!this.running) return;
    const mobileViewport = window.innerWidth <= 700 ||
      window.matchMedia?.("(pointer: coarse)")?.matches;
    if (mobileViewport) {
      // A short yield caps the turn-based scene near 25–30 fps on phones and
      // leaves the main thread responsive even with the optional 2M-triangle
      // collection. Desktop keeps native requestAnimationFrame cadence.
      this.frameTimer = window.setTimeout(() => {
        if (this.running) {
          this.frame = requestAnimationFrame((time) => this.animate(time));
        }
      }, 24);
      return;
    }
    this.frame = requestAnimationFrame((time) => this.animate(time));
  }

  animate(time) {
    if (!this.running) return;
    const delta = Math.min(0.05, Math.max(0, (time - this.lastFrameTime) / 1000));
    this.lastFrameTime = time;
    this.pieceRenderer.update(delta);
    // The mobile showcase board changes in sync with the moving piece.
    if (this.presentation.appState === "demo" && this.demoIntroLevel == null &&
        this.presentation.lastMove?.from.z !== this.presentation.lastMove?.to.z) {
      const move = this.presentation.lastMove;
      const anim = this.pieceRenderer.animations.get(move.pieceId);
      const visibleLevel = anim && anim.elapsed < anim.duration * 0.48 ? move.from.z : move.to.z;
      if (this.boardRenderer.activeLevel !== visibleLevel) {
        this.boardRenderer.setLevels(this.presentation.levels, visibleLevel, { demo: true });
      }
    }
    this.cameraController.update();
    this.sceneController.render(this.cameraController.camera);
    this.scheduleNextFrame();
  }

  dispose() {
    this.running = false;
    if (this.frame != null) cancelAnimationFrame(this.frame);
    window.clearTimeout(this.frameTimer);
    this.resizeObserver.disconnect();
    this.selection.dispose();
    this.cameraController.dispose();
    this.boardRenderer.dispose();
    this.pieceRenderer.dispose();
    this.sceneController.dispose();
  }
}
