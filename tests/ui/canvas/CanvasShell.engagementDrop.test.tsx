import { act, fireEvent, screen, within } from "@testing-library/react";
import { vi } from "vitest";

import { createEncounterActionRecord } from "@core/history/createEncounterActionRecord";
import * as runtimeValidation from "@core/validation/runtimeEncounterChange";
import { selectEntity, setActiveTool } from "@interaction/interactionState";
import {
  commitEncounterChange,
  redoEncounterChange,
  undoEncounterChange
} from "@store/encounterSlice";
import { store } from "@store/store";
import { getCanvas, mockCanvasBounds, renderApp } from "@tests/ui/renderApp";
import { getActorRenderPlacements } from "@ui/canvas/actors/actorCanvasLayout";
import {
  actor,
  getRenderedPoint,
  seedEncounter,
  zone
} from "./CanvasShell.actorSelection.test-support";

describe("CanvasShell engagement drop", () => {
  it("keeps a dragged actor engaged when it returns inside the visible tether distance", async () => {
    renderApp();
    const canvas = getCanvas();
    mockCanvasBounds(canvas);

    act(() => {
      seedEncounter(
        [actor("a", "zone-1"), actor("b", "zone-1")],
        [zone("zone-1", 80, 80, 280, 240)]
      );
      const seeded = store.getState().encounter.present;
      store.dispatch(
        commitEncounterChange({
          action: createEncounterActionRecord("test.engagement"),
          nextEncounter: {
            ...seeded,
            engagements: {
              allIds: ["melee"],
              byId: {
                melee: {
                  id: "melee",
                  layoutOrientation: "LEFT_RIGHT",
                  layoutStrategy: "FLEX",
                  parentZoneId: "zone-1",
                  participantIds: ["a", "b"]
                }
              }
            }
          }
        })
      );
      store.dispatch(setActiveTool("actor"));
    });

    const actorElement = await screen.findByLabelText("a");
    const point = getRenderedPoint(actorElement);
    const partnerPoint = getRenderedPoint(screen.getByLabelText("b"));
    const originalPastLength = store.getState().encounter.past.length;
    const connectorSelector = 'line[data-engagement-connector]';
    const tether = canvas.querySelector(connectorSelector);
    expect(tether).toBeInTheDocument();

    fireEvent.mouseDown(actorElement, {
      button: 0,
      clientX: point.x,
      clientY: point.y
    });
    fireEvent.mouseMove(canvas, {
      clientX: partnerPoint.x,
      clientY: partnerPoint.y
    });
    const disengagePreview = screen.getByLabelText('Disengagement drop intent');
    fireEvent.mouseMove(canvas, {
      clientX: point.x + 20,
      clientY: point.y
    });
    expect(disengagePreview).not.toBeInTheDocument();
    expect(canvas.querySelector(connectorSelector)).toBe(tether);
    expect(tether?.closest('[data-layer="engagements"]')).toBeInTheDocument();
    fireEvent.mouseUp(canvas);
    expect(canvas.querySelector(connectorSelector)).toBe(tether);

    expect(
      store.getState().encounter.present.engagements.byId.melee?.participantIds
    ).toEqual(["a", "b"]);
    expect(store.getState().encounter.past).toHaveLength(originalPastLength);
  });

  it("keeps a complete engagement intact on a quick cross-zone actor drop", async () => {
    renderApp();
    const canvas = getCanvas();
    mockCanvasBounds(canvas);

    act(() => {
      seedEncounter(
        [
          actor("a", "zone-1"),
          actor("b", "zone-1"),
          actor("c", "zone-1"),
          actor("target", "zone-2")
        ],
        [
          zone("zone-1", 80, 80, 280, 240),
          zone("zone-2", 440, 80, 280, 240)
        ]
      );
      const seeded = store.getState().encounter.present;
      store.dispatch(
        commitEncounterChange({
          action: createEncounterActionRecord("test.engagement"),
          nextEncounter: {
            ...seeded,
            engagements: {
              allIds: ["melee"],
              byId: {
                melee: {
                  id: "melee",
                  layoutOrientation: "LEFT_RIGHT",
                  layoutStrategy: "FLEX",
                  parentZoneId: "zone-1",
                  participantIds: ["a", "b", "c"]
                }
              }
            }
          }
        })
      );
      store.dispatch(setActiveTool("actor"));
      store.dispatch(
        selectEntity({ entityType: "actor", ids: ["a", "b", "c"] })
      );
    });

    const source = await screen.findByLabelText("a");
    const target = screen.getByLabelText("target");
    const sourcePoint = getRenderedPoint(source);
    const targetPoint = getRenderedPoint(target);
    fireEvent.mouseDown(source, {
      button: 0,
      clientX: sourcePoint.x,
      clientY: sourcePoint.y
    });
    fireEvent.mouseMove(canvas, {
      clientX: targetPoint.x,
      clientY: targetPoint.y
    });
    fireEvent.mouseUp(canvas);

    const present = store.getState().encounter.present;
    expect(present.engagements.byId.melee).toMatchObject({
      parentZoneId: "zone-2",
      participantIds: ["a", "b", "c"]
    });
    expect(
      ["a", "b", "c"].map(
        (actorId) => present.actors.byId[actorId]?.currentZoneId
      )
    ).toEqual(["zone-2", "zone-2", "zone-2"]);
    expect(present.engagements.byId.melee?.participantIds).not.toContain(
      "target"
    );

    act(() => {
      store.dispatch(undoEncounterChange());
    });
    expect(
      store.getState().encounter.present.engagements.byId.melee?.parentZoneId
    ).toBe("zone-1");
  });

  it.each([
    { action: "create", hover: "actor", participants: ["source", "b"] },
    { action: "join", hover: "participant", participants: ["b", "c", "source"] },
    { action: "join", hover: "overlapped icon", participants: ["b", "c", "source"] }
  ])("previews an engagement $action after a 500ms hold over the $hover", async ({
    action, hover, participants
  }) => {
    const existingEngagement = action === "join";
    renderApp();
    const canvas = getCanvas();
    mockCanvasBounds(canvas);

    act(() => {
      seedEncounter(
        [actor("source", "zone-1"), actor("b", "zone-2"),
          ...(existingEngagement ? [actor("c", "zone-2")] : [])],
        [
          zone("zone-1", 80, 80, 280, 240),
          zone("zone-2", 440, 80, 280, 240)
        ]
      );
      store.dispatch(setActiveTool("actor"));
      if (!existingEngagement) return;
      const seeded = store.getState().encounter.present;
      store.dispatch(
        commitEncounterChange({
          action: createEncounterActionRecord("test.engagement"),
          nextEncounter: {
            ...seeded,
            engagements: {
              allIds: ["melee"],
              byId: {
                melee: {
                  id: "melee",
                  layoutOrientation: "LEFT_RIGHT",
                  layoutStrategy: "FLEX",
                  parentZoneId: "zone-2",
                  participantIds: ["b", "c"]
                }
              }
            }
          }
        })
      );
    });

    const source = await screen.findByLabelText("source");
    const target = screen.getByLabelText("b");
    const sourcePoint = getRenderedPoint(source);
    const beforeDrop = store.getState().encounter;
    const placements = getActorRenderPlacements(beforeDrop.present);
    const token = placements.find(({ actor }) => actor.id === "b")?.engagementTokenPoint;
    const sourceRadius = placements.find(({ actor }) => actor.id === "source")!.radius;
    const targetPoint = hover === "overlapped icon" && token
      ? { x: token.x, y: token.y + sourceRadius }
      : getRenderedPoint(target);
    if (hover === "overlapped icon") {
      expect(token).toBeDefined();
      expect(Math.abs(targetPoint.y - token!.y)).toBeGreaterThan(16);
    }
    const prepare = runtimeValidation.prepareValidatedEncounterChangeForRuntime;
    let finishValidation = () => {};
    const validation = vi.spyOn(runtimeValidation, "prepareValidatedEncounterChangeForRuntime")
      .mockImplementation(input => {
        const result = prepare(input);
        if (input.action.type !== `engagement.${action}`) return result;
        return new Promise(resolve => {
          finishValidation = () => resolve(result);
        });
      });
    vi.useFakeTimers();
    try {
      fireEvent.mouseDown(source, {
        button: 0,
        clientX: sourcePoint.x,
        clientY: sourcePoint.y
      });
      fireEvent.mouseMove(canvas, {
        clientX: targetPoint.x,
        clientY: targetPoint.y
      });
      expect(
        screen.queryByLabelText("Engagement drop intent")
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Engage selected actors" })
      ).toHaveAttribute("aria-pressed", "false");

      act(() => {
        vi.advanceTimersByTime(499);
      });
      expect(screen.queryByLabelText("Engagement drop intent")).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      const intent = screen.getByLabelText("Engagement drop intent");
      expect(intent).toBeInTheDocument();
      expect(intent.closest("[data-actor-drag-visual]")).toBeInTheDocument();
      const badgeIcon = within(intent).getByLabelText("Crossed swords");
      const engageButton = screen.getByRole("button", { name: "Engage selected actors" });
      expect(engageButton).toHaveAttribute("aria-pressed", "true");
      expect(badgeIcon.innerHTML).toBe(engageButton.querySelector("svg")?.innerHTML);
      expect(store.getState().encounter).toBe(beforeDrop);

      fireEvent.mouseMove(canvas, { clientX: sourcePoint.x, clientY: sourcePoint.y });
      expect(intent).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Engage selected actors" })
      ).toHaveAttribute("aria-pressed", "false");

      fireEvent.mouseMove(canvas, { clientX: targetPoint.x, clientY: targetPoint.y });
      act(() => vi.advanceTimersByTime(500));
      const returnedIntent = screen.getByLabelText("Engagement drop intent");
      fireEvent.mouseUp(canvas);
      expect(returnedIntent).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Engage selected actors" })
      ).toHaveAttribute("aria-pressed", "false");
      expect(store.getState().encounter).toBe(beforeDrop);
      await act(async () => finishValidation());
    } finally {
      vi.useRealTimers();
      validation.mockRestore();
    }

    const afterDrop = store.getState().encounter;
    const engagementId = afterDrop.present.engagements.allIds[0];
    expect(afterDrop.present.engagements.allIds).toHaveLength(1);
    expect(afterDrop.present.engagements.byId[engagementId]?.participantIds).toEqual(participants);
    expect(afterDrop.past).toHaveLength(beforeDrop.past.length + 1);

    act(() => store.dispatch(undoEncounterChange()));
    expect(store.getState().encounter.present).toEqual(beforeDrop.present);
    act(() => store.dispatch(redoEncounterChange()));
    expect(store.getState().encounter.present).toEqual(afterDrop.present);
  });
});
