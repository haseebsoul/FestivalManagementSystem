// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

afterEach(() => cleanup());

const mocks = vi.hoisted(() => ({
  getParticipantNotifications: vi.fn(),
  markParticipantNotificationRead: vi.fn(),
  markAllParticipantNotificationsRead: vi.fn(),
  toastSuccess: vi.fn()
}));

vi.mock("../../../services/task2Api", () => ({
  getParticipantNotifications: mocks.getParticipantNotifications,
  markParticipantNotificationRead: mocks.markParticipantNotificationRead,
  markAllParticipantNotificationsRead: mocks.markAllParticipantNotificationsRead,
  unwrapTask2: payload => payload?.data ?? payload
}));

vi.mock("../../../layouts/dashboard/DashboardLayout", () => ({
  default: ({ children }) => <div data-testid="dashboard-layout">{children}</div>
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess }
}));

import NotificationsPage from "./NotificationsPage";

const inbox = {
  items: [
    {
      _id: "notification-123",
      eventCode: "FEST27",
      title: "Entry confirmed",
      message: "Your entry has been confirmed.",
      action: "confirmed",
      readAt: null,
      createdAt: "2027-02-01T10:00:00.000Z"
    }
  ],
  page: 1,
  limit: 20,
  total: 1,
  unreadCount: 1,
  totalPages: 1
};

function renderPage() {
  return render(<NotificationsPage/>);
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getParticipantNotifications.mockResolvedValue({ data: inbox });
  mocks.markParticipantNotificationRead.mockRejectedValue(
    Object.assign(new Error("Notification not found."), { status: 404 })
  );
  mocks.markAllParticipantNotificationsRead.mockRejectedValue(
    Object.assign(new Error("Notification service rejected the update."), { status: 503 })
  );
});

describe("NotificationsPage action errors", () => {
  it("preserves the inbox when marking one notification read returns 404", async () => {
    renderPage();

    expect(await screen.findByText("Your entry has been confirmed."))
      .toBeTruthy();

    fireEvent.click(await screen.findByRole("button", { name: "Mark read" }));

    expect(await screen.findByText(
      "This notification is no longer available"
    )).toBeTruthy();

    expect(screen.getByText("Your entry has been confirmed.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Entry confirmed" }))
      .toBeTruthy();
    expect(mocks.markParticipantNotificationRead)
      .toHaveBeenCalledWith("notification-123");
  });

  it("preserves the inbox when Mark all read fails", async () => {
    renderPage();

    expect(await screen.findByText("Your entry has been confirmed."))
      .toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Mark all read" })
    );

    expect(await screen.findByText("Notifications could not be updated"))
      .toBeTruthy();

    expect(screen.getByText("Notification service rejected the update."))
      .toBeTruthy();
    expect(screen.getByText("Your entry has been confirmed.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Entry confirmed" }))
      .toBeTruthy();
    expect(mocks.markAllParticipantNotificationsRead).toHaveBeenCalledTimes(1);
  });

  it("classifies a network action failure as offline without hiding notifications", async () => {
    mocks.markParticipantNotificationRead.mockRejectedValueOnce(
      new TypeError("Failed to fetch")
    );

    renderPage();

    expect(await screen.findByText("Your entry has been confirmed."))
      .toBeTruthy();

    fireEvent.click(await screen.findByRole("button", { name: "Mark read" }));

    expect(await screen.findByText("Notification service is unreachable"))
      .toBeTruthy();
    expect(screen.getByText("Your entry has been confirmed.")).toBeTruthy();
  });
});