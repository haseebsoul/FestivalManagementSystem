import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { apiRequest } from "../../../services/api";
import AttendancePanel from "./AttendancePanel";

vi.mock("../../../services/api", () => ({ apiRequest: vi.fn() }));

const entry = { _id: "entry-1", format: "Competition" };
const record = {
  entryId: "entry-1",
  status: "open",
  format: "Competition",
  version: 0,
  presentCount: 0,
  requiredPresentCount: 1,
  sessionSnapshot: { venueName: "Main Hall" },
  rosterSnapshot: [{ participantId: "user-1", name: "Captain One", captain: true }],
  attendanceMarks: [{ participantId: "user-1", status: "unmarked" }]
};

describe("AttendancePanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let opened = false;
    apiRequest.mockImplementation(async (path, options = {}) => {
      if (path.endsWith("/open")) { opened = true; return { success: true, message: "Attendance opened.", data: {} }; }
      if (path.includes("/marks")) return { success: true, message: "Attendance updated.", data: {} };
      if (!opened) { const error = new Error("not opened"); error.status = 404; throw error; }
      return { success: true, data: record };
    });
  });

  it("opens attendance and marks a roster member present with an Idempotency-Key", async () => {
    render(<AttendancePanel eventId="event-1" confirmedEntries={[entry]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open attendance" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/task3/attendance/events/event-1/open",
      expect.objectContaining({ method: "POST", headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }) })
    ));
    fireEvent.click(await screen.findByRole("button", { name: "Mark Captain One present" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/task3/attendance/entries/entry-1/marks",
      expect.objectContaining({
        method: "PATCH",
        body: { participantId: "user-1", status: "present", expectedVersion: 0 },
        headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) })
      })
    ));
  });
});
