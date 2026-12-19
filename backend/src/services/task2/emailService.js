import nodemailer from "nodemailer";
import { env } from "../../config/env.js";

let transport;

function getTransport() {
  if (!env.SMTP_HOST || !env.SMTP_FROM || !env.APP_BASE_URL) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {})
    });
  }
  return transport;
}

export async function sendCompetitionInvitationEmail({
  recipientEmail,
  recipientName,
  teamName,
  eventCode,
  token,
  expiresAt
}) {
  const mailer = getTransport();
  if (!mailer) return { status: "not-configured", errorCode: null };

  const baseUrl = env.APP_BASE_URL.replace(/\/+$/, "");
  const invitationUrl = baseUrl + "/participant/invitations?token=" + encodeURIComponent(token);
  const expiry = new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(expiresAt));

  try {
    await mailer.sendMail({
      from: env.SMTP_FROM,
      to: recipientEmail,
      subject: "Invitation to join " + teamName + " (" + eventCode + ")",
      text:
        "Hello " + (recipientName || "participant") + ",\n\n"
        + "You have been invited to join " + teamName + " for Competition " + eventCode + ".\n"
        + "Review and accept or decline the invitation here:\n" + invitationUrl + "\n\n"
        + "This invitation expires at " + expiry + " PKT.\n"
        + "If you were not expecting this invitation, you can ignore this message.\n"
    });
    return { status: "sent", errorCode: null };
  } catch (error) {
    return {
      status: "failed",
      errorCode: String(error?.code || "SMTP_SEND_FAILED").slice(0, 80)
    };
  }
}

export async function sendInvitationRevokedEmail({
  recipientEmail,
  recipientName,
  teamName,
  eventCode
}) {
  const mailer = getTransport();
  if (!mailer) return { status: "not-configured", errorCode: null };

  try {
    await mailer.sendMail({
      from: env.SMTP_FROM,
      to: recipientEmail,
      subject: "Competition invitation revoked (" + eventCode + ")",
      text:
        "Hello " + (recipientName || "participant") + ",\n\n"
        + "Your invitation to join " + teamName + " for Competition " + eventCode + " has been revoked by the current team captain.\n"
        + "You can review the updated invitation information in your participant workspace.\n"
    });

    return { status: "sent", errorCode: null };
  } catch (error) {
    return {
      status: "failed",
      errorCode: String(error?.code || "SMTP_SEND_FAILED").slice(0, 80)
    };
  }
}
