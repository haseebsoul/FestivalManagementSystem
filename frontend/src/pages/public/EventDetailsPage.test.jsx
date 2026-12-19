// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  getParticipantAvailability: vi.fn(),
  submitParticipantEntry: vi.fn(),
  user: null
}));

vi.mock("../../services/api", () => ({
  apiRequest: mocks.apiRequest
}));

vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ user: mocks.user })
}));

vi.mock("../../layouts/public/PublicLayout", () => ({
  default: ({ children }) => <div>{children}</div>
}));

vi.mock("../../services/task2Api", () => ({
  describeTask2Conflict: (error, fallback) => ({
    title: "Request rejected",
    message: error?.message || fallback
  }),
  getParticipantAvailability: mocks.getParticipantAvailability,
  isTask2Offline: () => false,
  submitParticipantEntry: mocks.submitParticipantEntry,
  unwrapTask2: payload => payload?.data ?? payload
}));

import EventDetailsPage from "./EventDetailsPage";

const publicEvent = {
  id: "event-1",
  code: "PUB001",
  title: "Public Availability Workshop",
  description: "A public event availability test.",
  format: "Workshop",
  capacity: 6,
  fee: 100,
  openingAt: "2027-05-08T02:00:00.000Z",
  closingAt: "2027-05-08T10:00:00.000Z",
  state: "Open",
  occupied: 1,
  vacancies: 5,
  queueSize: 1,
  organizerName: "Test Organizer"
};

function renderDetails() {
  return render(
    <MemoryRouter initialEntries={["/events/PUB001"]}>
      <Routes>
        <Route path="/events/:code" element={<EventDetailsPage/>}/>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mocks.user = null;
  mocks.apiRequest.mockReset();
  mocks.getParticipantAvailability.mockReset();
  mocks.submitParticipantEntry.mockReset();

  mocks.apiRequest.mockResolvedValue({
    success: true,
    data: publicEvent
  });

  mocks.getParticipantAvailability.mockResolvedValue({
    success: true,
    data: {
      state: "Open",
      occupied: 4,
      vacancies: 2,
      queueSize: 2,
      myEntry: null
    }
  });
});

afterEach(() => cleanup());

describe("EventDetailsPage public availability", () => {
  it("shows the public availability snapshot to visitors", async () => {
    renderDetails();

    expect(
      await screen.findByRole("heading", {
        name: "Public Availability Workshop"
      })
    ).toBeTruthy();

    const availability = screen.getByLabelText(
      "Current registration availability"
    );

    expect(availability.textContent).toContain("1 occupied · 5 vacant");
    expect(availability.textContent).toContain("1 waiting claims");
    expect(mocks.getParticipantAvailability).not.toHaveBeenCalled();
  });

  it("prefers the participant-specific availability response when signed in", async () => {
    mocks.user = { role: "participant", name: "C5 Participant" };

    renderDetails();

    expect(
      await screen.findByText("4 occupied · 2 vacant")
    ).toBeTruthy();

    const availability = screen.getByLabelText(
      "Current registration availability"
    );

    expect(availability.textContent).toContain("2 waiting claims");
    expect(availability.textContent).not.toContain("1 occupied · 5 vacant");
    expect(mocks.getParticipantAvailability).toHaveBeenCalledWith(
      "PUB001",
      expect.any(Object)
    );
  });
});