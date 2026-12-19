import Entry from "../../models/Entry.js";
import Team from "../../models/Team.js";
import Invitation from "../../models/Invitation.js";
import { createTask2Notice } from "./notificationService.js";

export async function lockTeamForEntry(teamId, entryId, clock, session) {
  if (!teamId) return null;
  const team = await Team.findOneAndUpdate(
    { _id: teamId, locked: false },
    {
      $set: {
        locked: true,
        lockedByEntryId: entryId,
        lockedAt: clock,
        unlockedAt: null
      }
    },
    { returnDocument: "after", session }
  );
  if (!team) throw Object.assign(new Error("Team roster is already locked or unavailable."), { statusCode: 409 });
  return team;
}

export async function unlockTeamForEntry(teamId, entryId, clock, session) {
  if (!teamId) return null;
  return Team.findOneAndUpdate(
    { _id: teamId, locked: true, lockedByEntryId: entryId },
    {
      $set: {
        locked: false,
        lockedByEntryId: null,
        unlockedAt: clock
      }
    },
    { returnDocument: "after", session }
  );
}

export async function expireEventWaitingEntries(event, closingClock, session) {
  const waitingEntries = await Entry.find({
    eventId: event._id,
    status: "waiting",
    active: true
  }).session(session);

  let expiredEntries = 0;
  for (const entry of waitingEntries) {
    entry.status = "expired";
    entry.active = false;
    entry.expiredAt = closingClock;
    await entry.save({ session });

    await unlockTeamForEntry(entry.teamId, entry._id, closingClock, session);
    const changeId = "entry-expired:" + String(entry._id);
    for (const memberId of entry.memberIds) {
      await createTask2Notice({
        recipientId: memberId,
        eventId: event._id,
        eventCode: event.code,
        entryId: entry._id,
        teamId: entry.teamId,
        changeId,
        action: "expired",
        title: "Waiting-list entry expired",
        message: "Your waiting-list entry for " + event.code + " expired when registration closed.",
        session
      });
    }
    expiredEntries += 1;
  }
  return expiredEntries;
}

export async function expireEventInvitations(event, closingClock, session) {
  const invitations = await Invitation.find({
    eventId: event._id,
    status: "pending"
  }).session(session);

  let expiredInvitations = 0;
  for (const invitation of invitations) {
    invitation.status = "expired";
    invitation.expiredAt = closingClock;
    invitation.outcomeActorId = null;
    await invitation.save({ session });
    const changeId = "invitation-expired:" + String(invitation._id);

    await createTask2Notice({
      recipientId: invitation.recipientId,
      eventId: event._id,
      eventCode: event.code,
      teamId: invitation.teamId,
      changeId,
      action: "invitation-expired",
      title: "Competition invitation expired",
      message: "Your invitation for " + event.code + " expired when registration closed.",
      session
    });
    await createTask2Notice({
      recipientId: invitation.senderId,
      eventId: event._id,
      eventCode: event.code,
      teamId: invitation.teamId,
      changeId,
      action: "invitation-expired",
      title: "Team invitation expired",
      message: "An outstanding invitation for " + event.code + " expired when registration closed.",
      session
    });
    expiredInvitations += 1;
  }
  return expiredInvitations;
}
