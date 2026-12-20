import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "../../../services/api";
import { unwrapTask2 } from "../../../services/task2Api";
import { getId } from "../../../utils/task2Ui";
import { StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import "./BillingStatementCard.css";

function formatPaisa(value) {
  const paisa = Number(value);
  const rupees = Number.isFinite(paisa) ? paisa / 100 : 0;

  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(rupees);
}

function createIdempotencyKey() {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `payment-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function BillingStatementCard({ entry, userId }) {
  const safeEntry = entry && typeof entry === "object" ? entry : {};
  const entryId = getId(safeEntry);
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const loadStatement = useCallback(async () => {
    if (!entryId) {
      setError("The entry ID is unavailable. The invoice cannot be requested.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await apiRequest(
        `/task3/billing/statements/${encodeURIComponent(entryId)}`
      );
      const data = unwrapTask2(response);

      if (!data?.invoice) {
        throw new Error("The billing service did not return an invoice.");
      }

      setStatement(data);
    } catch (requestError) {
      setError(requestError.message || "The invoice could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [entryId]);

  useEffect(() => {
    loadStatement();
  }, [loadStatement]);

  const invoice = statement?.invoice;
  const payments = Array.isArray(statement?.payments) ? statement.payments.filter(Boolean) : [];

  const verifiedPaisa = useMemo(
    () => payments.reduce((total, payment) => (
      String(payment?.status || "").toLowerCase() === "verified"
        ? total + (Number(payment.amountPaisa) || 0)
        : total
    ), 0),
    [payments]
  );

  const totalPaisa = Number(invoice?.totalPaisa) || 0;
  const basePaisa = Number(invoice?.basePaisa) || 0;
  const discountPaisa = Number(invoice?.discountPaisa) || 0;
  const outstandingPaisa = Math.max(0, totalPaisa - verifiedPaisa);

  const pendingPayment = payments.find(
    payment => String(payment?.status || "").toLowerCase() === "pending"
  );

  const latestRejected = payments
    .filter(payment => String(payment?.status || "").toLowerCase() === "rejected")
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0];

  const isCaptain = Boolean(userId) &&
    getId(safeEntry.originalCaptainId) === userId;

  const invoiceStatus = String(invoice?.status || "").toLowerCase();
  const noPaymentDue = invoiceStatus === "settled" ||
    invoiceStatus === "void" ||
    totalPaisa === 0 ||
    outstandingPaisa === 0;

  const canSubmit = invoiceStatus === "pending" &&
    safeEntry.status === "confirmed" &&
    safeEntry.active === true &&
    outstandingPaisa > 0 &&
    !pendingPayment &&
    isCaptain;

  async function submitPayment(event) {
    event.preventDefault();

    const cleanReference = reference.trim();

    if (!canSubmit || submitting) return;

    if (!cleanReference || cleanReference.length > 120) {
      setSubmitError("Enter a transaction reference between 1 and 120 characters.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await apiRequest(
        `/task3/billing/entries/${encodeURIComponent(entryId)}/payments`,
        {
          method: "POST",
          headers: {
            "Idempotency-Key": createIdempotencyKey()
          },
          body: {
            amountPaisa: outstandingPaisa,
            reference: cleanReference
          }
        }
      );

      setReference("");
      toast.success(response?.message || "Payment submitted for verification.");
      await loadStatement();
    } catch (requestError) {
      setSubmitError(requestError.message || "Payment submission failed.");

      if (requestError.status === 409) {
        await loadStatement();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <article className="fms-task2-invoice-card" aria-busy="true">
        <p className="fms-task2-invoice-muted">Loading invoice statement…</p>
      </article>
    );
  }

  if (error || !invoice) {
    return (
      <article className="fms-task2-invoice-card">
        <StateBanner type="error" title="Invoice unavailable" onRetry={loadStatement}>
          {error || "No invoice data was returned."}
        </StateBanner>
      </article>
    );
  }

  return (
    <article className="fms-task2-invoice-card">
      <header className="fms-task2-invoice-card__header">
        <div>
          <span className="fms-mono">
            {statement.entry?.eventCode || safeEntry.eventCode || "EVENT"}
          </span>
          <h3>{entry.title || "Festival entry"} · Invoice</h3>
        </div>
        <StatusBadge status={invoice.status || "pending"} />
      </header>

      <div className="fms-task2-invoice-breakdown">
        <div>
          <span>Base fee</span>
          <strong>{formatPaisa(basePaisa)}</strong>
        </div>

        {discountPaisa > 0 && (
          <div className="fms-task2-invoice-discount">
            <span>Early-bird discount (20%)</span>
            <strong>− {formatPaisa(discountPaisa)}</strong>
          </div>
        )}

        <div>
          <span>Invoice total</span>
          <strong>{formatPaisa(totalPaisa)}</strong>
        </div>

        <div>
          <span>Verified payments</span>
          <strong>{formatPaisa(verifiedPaisa)}</strong>
        </div>

        <div className="fms-task2-invoice-balance">
          <span>Outstanding balance</span>
          <strong>{formatPaisa(outstandingPaisa)}</strong>
        </div>
      </div>

      {noPaymentDue && (
        <p className="fms-task2-invoice-notice">
          {invoiceStatus === "void"
            ? "This invoice has been voided. No payment can be submitted."
            : "Settled — no payment due."}
        </p>
      )}

      {pendingPayment && (
        <p className="fms-task2-invoice-notice" role="status">
          Payment reference <strong>{pendingPayment.reference}</strong> is pending
          administrator verification. Another payment cannot be submitted until
          this decision is recorded.
        </p>
      )}

      {latestRejected && !pendingPayment && (
        <div className="fms-task2-invoice-rejection" role="alert">
          <strong>Previous payment rejected</strong>
          <p>{latestRejected.rejectionReason || "The administrator did not provide a reason."}</p>
          <small>
            Submit again with a new transaction reference. A rejected reference
            cannot be reused, including with different letter casing.
          </small>
        </div>
      )}

      {payments.length > 0 && (
        <div className="fms-task2-invoice-payments">
          <strong>Payment history</strong>
          {payments.slice().reverse().map((payment, index) => (
            <div
              className="fms-task2-invoice-payment"
              key={payment._id || payment.id || `${payment.reference}-${index}`}
            >
              <span>
                {payment.reference || "Payment reference"}
                <small>{formatPaisa(payment.amountPaisa)}</small>
              </span>
              <StatusBadge status={payment.status || "unknown"} />
            </div>
          ))}
        </div>
      )}

      {canSubmit && (
        <form className="fms-task2-invoice-form" onSubmit={submitPayment}>
          <div>
            <label htmlFor={`payment-reference-${entryId}`}>
              Transfer / transaction reference
            </label>
            <input
              id={`payment-reference-${entryId}`}
              name="reference"
              value={reference}
              onChange={event => {
                setReference(event.target.value);
                setSubmitError("");
              }}
              minLength={1}
              maxLength={120}
              required
              autoComplete="off"
              placeholder="Enter a new payment reference"
            />
            <small>
              The full outstanding balance ({formatPaisa(outstandingPaisa)})
              will be submitted. This records a payment reference; it does not
              connect to a live payment gateway.
            </small>
          </div>

          {submitError && (
            <p className="fms-task2-invoice-error" role="alert">{submitError}</p>
          )}

          <button
            className="fms-task2-invoice-submit"
            type="submit"
            disabled={submitting || !reference.trim()}
          >
            {submitting ? "Submitting…" : "Submit payment for verification"}
          </button>
        </form>
      )}

      {!isCaptain && !noPaymentDue && !pendingPayment && invoiceStatus === "pending" && (
        <p className="fms-task2-invoice-muted">
          Only the original entry captain can submit a payment. You can still
          view this statement as a roster member.
        </p>
      )}
    </article>
  );
}