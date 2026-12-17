import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createEncounterState } from "@core/encounter/createEncounterState";
import { addActorsToInitiative } from "@core/encounter/initiativeMutations";
import { createActor } from "@entities/actor/actorMutations";
import { selectEntity, setActiveTool } from "@interaction/interactionState";
import { loadEncounterState, redoEncounterChange, undoEncounterChange } from "@store/encounterSlice";
import { store } from "@store/store";
import { renderApp } from "@tests/ui/renderApp";

const panel = () => within(screen.getByLabelText("Initiative panel"));
const present = () => store.getState().encounter.present;
const rowWith = (label: string) => within(panel().getByRole("textbox", { name: label }).closest("li")!);
const addDialog = () => within(screen.getByRole("dialog", { name: "Add initiative entry" }));

function seed() {
  let state = createEncounterState({ id: "entries-ui", name: "Initiative entries" });
  state = createActor(state, { id: "a", currentZoneId: "zoneless", name: "Alpha" });
  state = createActor(state, { id: "b", currentZoneId: "zoneless", name: "Bravo" });
  act(() => {
    store.dispatch(loadEncounterState(addActorsToInitiative(state, ["a", "b"])));
    store.dispatch(setActiveTool("select"));
  });
}

describe("initiative entry controls", () => {
  it("adds, names, reorders and links a named row, with source removal restored by undo", async () => {
    const user = userEvent.setup();
    renderApp();
    seed();
    await user.click(panel().getByRole("button", { name: "Add initiative entry" }));
    expect(addDialog().getByRole("button", { name: "Link to selected entry" })).toBeDisabled();
    await user.type(addDialog().getByRole("textbox", { name: "Entry name" }), "Reinforcements");
    await user.click(addDialog().getByRole("button", { name: "Save" }));

    await user.click(rowWith("Reinforcements initiative").getByRole("button", { name: "Reinforcements options" }));
    await user.click(panel().getByRole("button", { name: "Edit Reinforcements text" }));
    const rename = within(screen.getByRole("dialog", { name: "Rename initiative entry" }));
    expect(rename.getByRole("textbox", { name: "Entry name" })).toHaveValue("Reinforcements");
    await user.clear(rename.getByRole("textbox", { name: "Entry name" }));
    await user.type(rename.getByRole("textbox", { name: "Entry name" }), "Second wave");
    await user.click(rename.getByRole("button", { name: "Save" }));

    await user.click(rowWith("Second wave initiative").getByRole("button", { name: "Second wave options" }));
    await user.click(panel().getByRole("button", { name: "Place first" }));
    expect(panel().getAllByRole("listitem")[0]).toHaveTextContent("Second wave");

    const named = rowWith("Second wave initiative").getByRole("button", { name: "Second wave" });
    await user.click(named);
    await waitFor(() => expect(named).toHaveAttribute("aria-pressed", "true"));
    await user.click(panel().getByRole("button", { name: "Add initiative entry" }));
    await user.click(addDialog().getByRole("button", { name: "Link to Second wave" }));
    const secondWaveRows = panel().getAllByRole("textbox", { name: "Second wave initiative" })
      .map((input) => within(input.closest("li")!));
    expect(secondWaveRows[1].getByRole("img", { name: "Linked entry" })).toBeInTheDocument();
    expect(secondWaveRows[1].getByRole("button", { name: "Second wave" })).toHaveAttribute("aria-pressed", "true");
    await user.click(secondWaveRows[1].getByRole("button", { name: "Second wave options" }));
    expect(secondWaveRows[1].getByTitle("Remove link to Second wave from initiative")).toBeInTheDocument();
    expect(panel().queryByRole("button", { name: "Edit Second wave text" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(secondWaveRows[0].getByRole("button", { name: "Second wave options" }));
    await user.click(secondWaveRows[0].getByTitle("Remove Second wave from initiative"));
    expect(panel().queryByRole("textbox", { name: "Second wave initiative" })).not.toBeInTheDocument();
    act(() => store.dispatch(undoEncounterChange()));
    expect(panel().getAllByRole("textbox", { name: "Second wave initiative" })).toHaveLength(2);
    act(() => store.dispatch(redoEncounterChange()));
    expect(panel().queryByRole("textbox", { name: "Second wave initiative" })).not.toBeInTheDocument();
  });

  it("requires a single source actor and shares health while removing links independently", async () => {
    const user = userEvent.setup();
    renderApp();
    seed();
    act(() => store.dispatch(selectEntity({ entityType: "actor", ids: ["a", "b"] })));
    await user.click(panel().getByRole("button", { name: "Add initiative entry" }));
    expect(addDialog().getByRole("button", { name: "Link to selected entry" })).toBeDisabled();
    await user.click(addDialog().getByRole("button", { name: "Cancel" }));

    act(() => store.dispatch(selectEntity({ entityType: "actor", ids: ["a"] })));
    await user.click(panel().getByRole("button", { name: "Add initiative entry" }));
    await user.click(addDialog().getByRole("button", { name: "Link to Alpha" }));
    expect(panel().getByRole("button", { name: "Add all actors" })).toBeDisabled();
    const [original, link] = panel().getAllByRole("textbox", { name: "Alpha initiative" })
      .map((input) => within(input.closest("li")!));
    act(() => store.dispatch(selectEntity({ entityType: "actor", ids: ["b"] })));
    await user.click(link.getByText("Alpha", { exact: true }));
    await waitFor(() => expect(store.getState().interaction.selection).toMatchObject({
      selectedEntityType: "actor",
      selectedIds: ["a"]
    }));
    await user.click(link.getByRole("button", { name: "Alpha status: Healthy" }));
    await user.click(link.getByRole("button", { name: "Set Alpha status: Injured" }));
    expect(original.getByRole("button", { name: "Alpha status: Injured" })).toBeInTheDocument();
    expect(present().actors.byId.a.status).toBe(2);

    const autoSelect = panel().getByRole("button", { name: "Auto-select active actor" });
    if (autoSelect.getAttribute("aria-pressed") !== "true") await user.click(autoSelect);
    await user.click(panel().getByRole("button", { name: "Start combat" }));
    await user.click(panel().getByRole("button", { name: "Next turn" }));
    expect(store.getState().interaction.selection.selectedIds).toEqual(["b"]);
    await user.click(panel().getByRole("button", { name: "Next turn" }));
    expect(link.getByLabelText("Current actor")).toBeInTheDocument();
    expect(store.getState().interaction.selection.selectedIds).toEqual(["a"]);

    await user.click(link.getByRole("button", { name: "Alpha status: Injured" }));
    await user.click(link.getByTitle("Remove link to Alpha from initiative"));
    expect(panel().getAllByRole("textbox", { name: "Alpha initiative" })).toHaveLength(1);
    expect(present().actors.byId.a.status).toBe(2);
  });
});
