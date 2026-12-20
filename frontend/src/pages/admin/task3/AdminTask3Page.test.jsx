import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { apiRequest } from "../../../services/api";
import AdminTask3Page from "./AdminTask3Page";

vi.mock("../../../services/api", () => ({ apiRequest: vi.fn() }));
vi.mock("../../../layouts/dashboard/DashboardLayout", () => ({
  default: ({ children }) => <div>{children}</div>
}));

describe("AdminTask3Page payment verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiRequest.mockImplementation(async (path) => {
      if (path === "/task3/billing/admin/payments/pending") {
        return {
          success: true,
          data: [{
            _id: "payment-1",
            reference: "TXN-1",
            amountPaisa: 80000,
            version: 0,
            entryId: { _id: "entry-1", eventCode: "HACK1", originalCaptainSnapshot: { name: "Captain One" } },
            invoiceId: { totalPaisa: 80000 }
          }]
        };
      }
      return { success: true, message: "Payment verified.", data: {} };
    });
  });

  it("sends an Idempotency-Key when verifying a payment", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/payments"]}>
        <AdminTask3Page />
      </MemoryRouter>
    );
    await screen.findByText(/Captain One/);
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/task3/billing/admin/payments/payment-1/verify",
      expect.objectContaining({
        method: "POST",
        body: { expectedVersion: 0 },
        headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) })
      })
    ));
  });
});
