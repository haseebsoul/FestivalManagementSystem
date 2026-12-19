import { useEffect, useId, useRef, useState } from "react";
import Button from "./Button";
import Icon from "./Icon";
import "./ConfirmDialog.css";

export default function ConfirmDialog({
  open = false,
  title = "Confirm this action",
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  requiredText = "",
  onConfirm,
  onClose,
  danger = false,
  confirmDisabled = false,
  confirmLoading = false
}) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const descriptionId = useId();
  const [typed, setTyped] = useState("");

  // Keep the latest callback without restarting the focus-management effect.
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;

    setTyped("");

    const getFocusableElements = () => {
      if (!dialog) return [];

      return [
        ...dialog.querySelectorAll(
          'textarea:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        )
      ].filter(element => {
        return (
          !element.disabled &&
          element.tabIndex >= 0 &&
          !element.closest('[hidden], [aria-hidden="true"]')
        );
      });
    };

    // Prefer the first field. The Cancel button is only the fallback.
    const firstField = dialog?.querySelector(
      'textarea:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"])'
    );

    const firstControl = firstField || getFocusableElements()[0];

    if (firstControl) {
      firstControl.focus();
    } else {
      dialog?.focus();
    }

    function handleKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;

      const focusable = getFocusableElements();

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeIndex = focusable.indexOf(document.activeElement);

      if (event.shiftKey && (activeIndex === 0 || activeIndex === -1)) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (activeIndex === focusable.length - 1 || activeIndex === -1)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fms-dialog-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          onCloseRef.current?.();
        }
      }}
    >
      <section
        className="fms-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fms-dialog-title"
        aria-describedby={descriptionId}
        tabIndex={-1}
        ref={dialogRef}
      >
        <span className="fms-dialog__mark">
          <Icon name={danger ? "warning" : "lock"} size={22} />
        </span>

        <h2 id="fms-dialog-title">{title}</h2>

        <div className="fms-dialog__body" id={descriptionId}>
          {children}
        </div>

        {requiredText && (
          <label className="fms-dialog__confirm">
            Type <strong>{requiredText}</strong> to continue
            <input
              autoComplete="off"
              value={typed}
              onChange={event => setTyped(event.target.value)}
              aria-label={`Type ${requiredText} to confirm`}
            />
          </label>
        )}

        <div className="fms-dialog__actions">
          <Button
            variant="ghost"
            onClick={() => onCloseRef.current?.()}
          >
            {cancelLabel}
          </Button>

          <Button
            variant={danger ? "danger" : "secondary"}
            disabled={
              confirmDisabled ||
              (requiredText ? typed !== requiredText : false)
            }
            loading={confirmLoading}
            onClick={() => onConfirm?.()}
          >
            {confirmLabel}
          </Button>
        </div>
      </section>
    </div>
  );
}