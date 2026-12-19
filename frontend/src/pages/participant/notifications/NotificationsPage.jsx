import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BellSimple, Check } from "@phosphor-icons/react";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import { PktTime, Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import {
  getParticipantNotifications,
  markAllParticipantNotificationsRead,
  markParticipantNotificationRead,
  unwrapTask2
} from "../../../services/task2Api";
import { getId, isOfflineError, statusLabel } from "../../../utils/task2Ui";
import "./NotificationsPage.css";

const PAGE_SIZE = 20;

function getStatusCode(error) {
  const status = Number(error?.status ?? error?.statusCode);
  return Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
}

function notificationActionErrorTitle(status, offline) {
  if (offline) return "Notification service is unreachable";
  if (status === 403) return "You cannot update this notification";
  if (status === 404) return "This notification is no longer available";
  if (status === 409) return "The notification state has changed";
  if (status === 422) return "The notification update was rejected";
  return "Notifications could not be updated";
}

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [inbox, setInbox] = useState(null);
  const [loading, setLoading] = useState(true);

  // Loading errors and action errors are independent: an action failure must
  // not make the already-loaded inbox disappear.
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);

  const [actionError, setActionError] = useState("");
  const [actionErrorStatus, setActionErrorStatus] = useState(null);
  const [actionOffline, setActionOffline] = useState(false);

  const [busyKey, setBusyKey] = useState("");

  const clearActionError = useCallback(() => {
    setActionError("");
    setActionErrorStatus(null);
    setActionOffline(false);
  }, []);

  const loadInbox = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError("");
    setOffline(false);
    clearActionError();

    try {
      const response = await getParticipantNotifications({
        page: targetPage,
        limit: PAGE_SIZE
      });
      setInbox(unwrapTask2(response) || null);
    } catch (requestError) {
      setInbox(null);
      setError(requestError.message || "Notifications could not be loaded.");
      setOffline(isOfflineError(requestError));
    } finally {
      setLoading(false);
    }
  }, [page, clearActionError]);

  useEffect(() => {
    loadInbox(page);
  }, [loadInbox, page]);

  async function markRead(item) {
    const id = getId(item);
    if (busyKey || item.readAt) return;

    setBusyKey(id);
    clearActionError();

    try {
      await markParticipantNotificationRead(id);
      window.dispatchEvent(new Event("task2:notifications-updated"));
      await loadInbox(page);
      toast.success("Notification marked as read.");
    } catch (requestError) {
      // Preserve inbox data; this is an action failure, not an inbox-load failure.
      setActionError(
        requestError.message || "The notification could not be marked as read."
      );
      setActionErrorStatus(getStatusCode(requestError));
      setActionOffline(isOfflineError(requestError));
    } finally {
      setBusyKey("");
    }
  }

  async function markAllRead() {
    if (busyKey || !(Number(inbox?.unreadCount) > 0)) return;

    setBusyKey("all");
    clearActionError();

    try {
      await markAllParticipantNotificationsRead();
      window.dispatchEvent(new Event("task2:notifications-updated"));
      await loadInbox(page);
      toast.success("All notifications marked as read.");
    } catch (requestError) {
      // Keep the currently displayed notifications visible after a failed action.
      setActionError(
        requestError.message || "Notifications could not be marked as read."
      );
      setActionErrorStatus(getStatusCode(requestError));
      setActionOffline(isOfflineError(requestError));
    } finally {
      setBusyKey("");
    }
  }

  const items = Array.isArray(inbox?.items) ? inbox.items : [];
  const totalPages = Number(inbox?.totalPages) || 0;
  const actionErrorTitle = notificationActionErrorTitle(
    actionErrorStatus,
    actionOffline
  );

  return (
    <DashboardLayout>
      <div className="fms-task2-page fms-task2-notifications">
        <header className="fms-task2-heading">
          <span className="fms-mono">PARTICIPANT / NOTIFICATIONS</span>
          <h1>Your notices.</h1>
          <p>
            Persistent festival notices are retrieved from your account inbox.
            Read state remains stored by the server.
          </p>
        </header>

        <section className="fms-task2-section" aria-labelledby="fms-task2-notices-title">
          <div className="fms-task2-section-head">
            <div>
              <span className="fms-mono">PERSISTENT INBOX</span>
              <h2 id="fms-task2-notices-title">Notifications</h2>
            </div>

            <div className="fms-task2-notice-tools">
              <span className="fms-task2-unread-count fms-mono">
                {loading ? "—" : Number(inbox?.unreadCount) || 0} UNREAD
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={markAllRead}
                disabled={loading || busyKey === "all" || !(Number(inbox?.unreadCount) > 0)}
                loading={busyKey === "all"}
              >
                Mark all read
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => loadInbox(page)}
                disabled={loading}
              >
                Refresh
              </Button>
            </div>
          </div>

          {loading && (
            <div className="fms-task2-skeletons" aria-label="Loading notifications">
              <Skeleton height={18} width="30%"/>
              <Skeleton height={78}/>
              <Skeleton height={78}/>
            </div>
          )}

          {!loading && error && (
            <StateBanner
              type={offline ? "offline" : "error"}
              title={offline
                ? "Notification service is unreachable"
                : "Your inbox could not be loaded"}
              onRetry={() => loadInbox(page)}
            >
              {error}
            </StateBanner>
          )}

          {!loading && actionError && (
            <StateBanner
              type={actionOffline ? "offline" : "error"}
              title={actionErrorTitle}
            >
              {actionError}
            </StateBanner>
          )}

          {!loading && !error && items.length === 0 && (
            <StateBanner type="empty" title="Your inbox is clear">
              Entry decisions, invitation outcomes, promotions, withdrawals and
              expiries appear here when the server records a notice.
            </StateBanner>
          )}

          {!loading && !error && items.length > 0 && (
            <div className="fms-task2-notice-list">
              {items.map(item => {
                const id = getId(item);

                return (
                  <article
                    className={"fms-task2-notice" + (item.readAt ? " is-read" : " is-unread")}
                    key={id}
                  >
                    <span className="fms-task2-notice__mark" aria-hidden="true">
                      {item.readAt
                        ? <Check size={17} weight="duotone"/>
                        : <BellSimple size={18} weight="duotone"/>}
                    </span>

                    <div className="fms-task2-notice__content">
                      <div className="fms-task2-notice__top">
                        <div>
                          <span className="fms-mono">
                            {item.eventCode || "FESTIVAL NOTICE"}
                          </span>
                          <h3>{item.title || "Festival update"}</h3>
                        </div>
                        <StatusBadge status={item.readAt ? "Read" : "Unread"}/>
                      </div>

                      <p>
                        {item.message || "No message was supplied for this notice."}
                      </p>

                      {item.reason && (
                        <p className="fms-task2-notice__reason">
                          Reason: {item.reason}
                        </p>
                      )}

                      <div className="fms-task2-notice__meta">
                        {item.createdAt && <PktTime value={item.createdAt}/>}
                        {item.action && <span>{statusLabel(item.action)}</span>}
                        {item.entryId && (
                          <span>
                            Entry <code>{String(item.entryId).slice(-8)}</code>
                          </span>
                        )}
                      </div>
                    </div>

                    {!item.readAt && (
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={busyKey === id}
                        disabled={Boolean(busyKey)}
                        onClick={() => markRead(item)}
                      >
                        Mark read
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {!loading && !error && totalPages > 1 && (
            <nav className="fms-task2-pagination" aria-label="Notification pages">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || Boolean(busyKey)}
                onClick={() => setPage(value => Math.max(1, value - 1))}
              >
                Previous
              </Button>

              <span className="fms-mono">PAGE {page} / {totalPages}</span>

              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || Boolean(busyKey)}
                onClick={() => setPage(value => Math.min(totalPages, value + 1))}
              >
                Next
              </Button>
            </nav>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}