// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import ConfirmDialog from "./ConfirmDialog";

afterEach(cleanup);

describe("ConfirmDialog", () => {
  it("keeps focus in the textarea when a parent rerenders", () => {
    function Harness() {
      const [reason, setReason] = useState("");

      // This callback intentionally gets a new identity on every render.
      const onClose = () => {};

      return (
        <ConfirmDialog open onClose={onClose}>
          <label>
            Withdrawal reason
            <textarea
              aria-label="Withdrawal reason"
              value={reason}
              onChange={event => setReason(event.target.value)}
            />
          </label>
        </ConfirmDialog>
      );
    }

    render(<Harness />);

    const textarea = screen.getByRole("textbox", {
      name: "Withdrawal reason"
    });

    expect(document.activeElement).toBe(textarea);

    fireEvent.change(textarea, {
      target: { value: "A valid withdrawal reason" }
    });

    expect(document.activeElement).toBe(textarea);
    expect(textarea).toHaveValue("A valid withdrawal reason");
  });

  it("focuses a select when it is the first available field", () => {
    render(
      <ConfirmDialog open onClose={() => {}}>
        <label>
          Division
          <select aria-label="Division" defaultValue="A">
            <option value="A">A</option>
            <option value="B">B</option>
          </select>
        </label>
      </ConfirmDialog>
    );

    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Division" })
    );
  });

  it("focuses an input when no textarea or select is present", () => {
    render(
      <ConfirmDialog open onClose={() => {}}>
        <label>
          Reference
          <input aria-label="Reference" />
        </label>
      </ConfirmDialog>
    );

    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Reference" })
    );
  });

  it("includes textareas, selects and inputs in the focus trap", () => {
    render(
      <ConfirmDialog open onClose={() => {}} requiredText="WITHDRAW">
        <label>
          Reason
          <textarea aria-label="Reason" />
        </label>

        <label>
          Division
          <select aria-label="Division" defaultValue="A">
            <option value="A">A</option>
          </select>
        </label>
      </ConfirmDialog>
    );

    const textarea = screen.getByRole("textbox", { name: "Reason" });
    const select = screen.getByRole("combobox", { name: "Division" });
    const input = screen.getByRole("textbox", {
      name: "Type WITHDRAW to confirm"
    });
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const confirm = screen.getByRole("button", { name: "Confirm" });

    expect(textarea.tabIndex).toBe(0);
    expect(select.tabIndex).toBe(0);
    expect(input.tabIndex).toBe(0);

    // The disabled confirmation button must not be part of the tab sequence.
    expect(confirm).toBeDisabled();

    // Forward Tab from the last enabled element wraps to the textarea.
    cancel.focus();
    fireEvent.keyDown(cancel, { key: "Tab" });
    expect(document.activeElement).toBe(textarea);

    // Reverse Tab from the first element wraps to the last enabled element.
    textarea.focus();
    fireEvent.keyDown(textarea, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(cancel);
  });

  it("closes on Escape and provides an accessible description", () => {
    const onClose = vi.fn();

    render(
      <ConfirmDialog
        open
        onClose={onClose}
        title="Withdraw entry"
      >
        <p>Review this action before continuing.</p>
      </ConfirmDialog>
    );

    const dialog = screen.getByRole("dialog", {
      name: "Withdraw entry"
    });

    const descriptionId = dialog.getAttribute("aria-describedby");

    expect(descriptionId).toBeTruthy();

    expect(document.getElementById(descriptionId)).toHaveTextContent(
      "Review this action before continuing."
    );

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("requires exact confirmation text before enabling the action", () => {
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        open
        onClose={() => {}}
        requiredText="DELETE"
        onConfirm={onConfirm}
      >
        <p>This action cannot be undone.</p>
      </ConfirmDialog>
    );

    const input = screen.getByRole("textbox", {
      name: "Type DELETE to confirm"
    });

    const confirm = screen.getByRole("button", {
      name: "Confirm"
    });

    expect(confirm).toBeDisabled();

    fireEvent.change(input, {
      target: { value: "delete" }
    });

    expect(confirm).toBeDisabled();

    fireEvent.change(input, {
      target: { value: "DELETE" }
    });

    expect(confirm).toBeEnabled();

    fireEvent.click(confirm);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});