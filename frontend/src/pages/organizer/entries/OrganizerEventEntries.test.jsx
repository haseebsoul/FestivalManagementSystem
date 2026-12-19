// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

afterEach(() => cleanup());

const mocks = vi.hoisted(() => ({
  getOrganizerEventEntries: vi.fn(),
  withdrawOrganizerEventEntry: vi.fn(),
  toastSuccess: vi.fn()
}));

vi.mock("../../../services/task2Api", () => ({
  getOrganizerEventEntries: mocks.getOrganizerEventEntries,
  withdrawOrganizerEventEntry: mocks.withdrawOrganizerEventEntry,
  unwrapTask2: payload => payload?.data ?? payload
}));

vi.mock("../../../context/AuthContext", () => ({
  useAuth: () => ({ user: { role: "organizer" } })
}));

vi.mock("../../../layouts/dashboard/DashboardLayout", () => ({
  default: ({ children }) => <div data-testid="dashboard-layout">{children}</div>
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess }
}));

import OrganizerEventEntries from "./OrganizerEventEntries";

const inspection = {
  event: {
    id: "event-1",
    code: "FEST27",
    title: "Robotics Workshop",
    format: "Workshop",
    state: "Open"
  },
  capacity: 20,
  occupied: 1,
  vacancies: 19,
  queueSize: 0,
  confirmedEntries: [
    {
      _id: "entry-10000001",
      status: "confirmed",
      format: "Workshop",
      originalRoster: [{ name: "Hira Participant" }],
      originalCaptainSnapshot: { name: "Hira Participant" },
      submittedAt: "2027-02-01T10:00:00.000Z"
    }
  ],
  waitingClaims: [],
  legacyRegistrations: []
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/organizer/events/FEST27/entries"]}>
      <Routes>
        <Route
          path="/organizer/events/:code/entries"
          element={<OrganizerEventEntries/>}
        />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getOrganizerEventEntries.mockResolvedValue({ data: inspection });
  mocks.withdrawOrganizerEventEntry.mockRejectedValue(
    Object.assign(new Error("The event is already closed."), { status: 409 })
  );
});

describe("OrganizerEventEntries action and load errors", () => {
  it("preserves loaded event entries after a failed withdrawal", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Robotics Workshop" }))
      .toBeTruthy();
    expect(screen.getByText("Hira Participant")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Withdraw entry" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(/withdrawal reason/i),
      { target: { value: "Administrative correction" } }
    );

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm final withdrawal" })
    );

    expect(await within(dialog).findByText(
      "The entry cannot be withdrawn in the current event state"
    )).toBeTruthy();

    expect(mocks.withdrawOrganizerEventEntry).toHaveBeenCalledWith(
      "FEST27",
      "entry-10000001",
      "Administrative correction"
    );

    // The failed action must not replace the loaded inspection with a page error.
    expect(screen.getByRole("heading", { name: "Robotics Workshop" }))
      .toBeTruthy();
    expect(screen.getByText("Hira Participant")).toBeTruthy();
    expect(screen.getByText("Capacity")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("classifies a 404 inspection error by HTTP status, not message wording", async () => {
    mocks.getOrganizerEventEntries.mockRejectedValue(
      Object.assign(new Error("Resource unavailable."), { status: 404 })
    );

    renderPage();

    expect(await screen.findByText("Event access denied or unavailable"))
      .toBeTruthy();
    expect(screen.getByText("Resource unavailable.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Robotics Workshop" }))
      .toBeNull();
  });

  it("uses the generic inspection title for unrelated server errors", async () => {
    mocks.getOrganizerEventEntries.mockRejectedValue(
      Object.assign(new Error("Unexpected server response."), { status: 500 })
    );

    renderPage();

    expect(await screen.findByText("Event entries could not be loaded"))
      .toBeTruthy();
    expect(screen.getByText("Unexpected server response.")).toBeTruthy();
  });

  it("keeps a failed action's entry data after the organizer closes the dialog", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Robotics Workshop" }))
      .toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Withdraw entry" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(/withdrawal reason/i),
      { target: { value: "Administrative correction" } }
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm final withdrawal" })
    );

    expect(await within(dialog).findByText(
      "The entry cannot be withdrawn in the current event state"
    )).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText(
      "The entry cannot be withdrawn in the current event state"
    )).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Robotics Workshop" }))
      .toBeTruthy();
    expect(screen.getByText("Hira Participant")).toBeTruthy();

    await waitFor(() => {
      expect(mocks.getOrganizerEventEntries).toHaveBeenCalledTimes(1);
    });
  });
});