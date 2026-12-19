import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import Entry from "../../src/models/Entry.js";
import Team from "../../src/models/Team.js";
import Invitation from "../../src/models/Invitation.js";
import Notification from "../../src/models/Notification.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import User from "../../src/models/User.js";
import { transferTeamCaptain } from "../../src/services/task2/teamService.js";
import { revokeInvitation } from "../../src/services/task2/invitationService.js";

let replicaSet;
const ids = {
  participantA: new mongoose.Types.ObjectId(),
  participantB: new mongoose.Types.ObjectId(),
  participantC: new mongoose.Types.ObjectId(),
  eventA: new mongoose.Types.ObjectId(),
  eventB: new mongoose.Types.ObjectId()
};
function snapshot(participantId, name, email, division = "B") {
  return { participantId, name, email, division };
}
before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([
    Entry.init(),
    Team.init(),
    Invitation.init(),
    Notification.init(),
    Event.init(),
    Festival.init(),
    User.init()
  ]);
});
beforeEach(async () => {
  await Promise.all([
    Notification.deleteMany({}),
    Invitation.deleteMany({}),
    Entry.deleteMany({}),
    Team.deleteMany({}),
    Event.deleteMany({}),
    Festival.deleteMany({}),
    User.deleteMany({})
  ]);
});
after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});
describe("Task 2 model indexes", () => {
  it("prevents one participant from appearing in two active entries for the same event", async () => {
    const team = await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "Index Fixture",
      captainId: ids.participantA,
      memberIds: [ids.participantA, ids.participantB],
      memberSnapshots: [
        snapshot(ids.participantA, "A", "a@example.test"),
        snapshot(ids.participantB, "B", "b@example.test")
      ]
    });
    const common = {
      eventId: ids.eventA, eventCode: "COMP01", format: "Competition", teamId: team._id,
      memberIds: [ids.participantA, ids.participantB],
      originalRoster: [
        snapshot(ids.participantA, "A", "a@example.test"),
        snapshot(ids.participantB, "B", "b@example.test")
      ],
      originalCaptainId: ids.participantA,
      originalCaptainSnapshot: snapshot(ids.participantA, "A", "a@example.test"),
      submissionDivision: "B", divisionRankSnapshot: 0,
      submittedAt: new Date("2027-01-01T05:00:00.000Z"), sequence: 1, status: "waiting"
    };
    await Entry.create(common);
    await assert.rejects(Entry.create({
      ...common, _id: new mongoose.Types.ObjectId(),
      memberIds: [ids.participantA, ids.participantC],
      originalRoster: [
        snapshot(ids.participantA, "A", "a@example.test"),
        snapshot(ids.participantC, "C", "c@example.test")
      ],
      sequence: 2
    }), (error) => error?.code === 11000);
  });
  it("allows the same participant to join a team in a different competition", async () => {
    const first = await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "North Stars",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    const second = await Team.create({
      eventId: ids.eventB, eventCode: "COMP02", name: "Comets",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    assert.notEqual(String(first._id), String(second._id));
  });
  it("prevents one participant captaining two teams in the same competition", async () => {
    await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "First Team",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    await assert.rejects(Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "Second Team",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    }), (error) => error?.code === 11000);
  });
  it("allows only one pending invitation per team and recipient", async () => {
    const team = await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "Invite Team",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    const invitation = {
      teamId: team._id, eventId: ids.eventA, eventCode: "COMP01",
      senderId: ids.participantA, recipientId: ids.participantB,
      recipientEmail: "b@example.test", tokenHash: "first-token-hash",
      status: "pending", expiresAt: new Date("2027-01-02T05:00:00.000Z")
    };
    await Invitation.create(invitation);
    await assert.rejects(Invitation.create({ ...invitation, tokenHash: "second-token-hash" }),
      (error) => error?.code === 11000);
  });
  it("allows the new captain to revoke a pending invitation sent by the previous captain", async () => {
    const organizerId = new mongoose.Types.ObjectId();

    const festivalClockAt = new Date("2027-01-01T05:00:00.000Z");
    const openingAt = new Date("2027-01-01T04:00:00.000Z");
    const closingAt = new Date("2027-01-02T05:00:00.000Z");

    await Festival.create({
      profileId: "P27",
      title: "Task 2 Captain Transfer Test Festival",
      firstFestivalDate: new Date("2027-01-01T00:00:00.000Z"),
      festivalClockAt,
      timezone: "Asia/Karachi"
    });

    await User.create([
      {
        _id: organizerId,
        name: "Task 2 Test Organizer",
        email: "task2-organizer@example.test",
        passwordHash: "test-password-hash",
        role: "organizer"
      },
      {
        _id: ids.participantA,
        name: "Previous Captain",
        email: "previous-captain@example.test",
        passwordHash: "test-password-hash",
        role: "participant",
        university: "Test University",
        academicDivision: "B"
      },
      {
        _id: ids.participantB,
        name: "New Captain",
        email: "new-captain@example.test",
        passwordHash: "test-password-hash",
        role: "participant",
        university: "Test University",
        academicDivision: "A"
      },
      {
        _id: ids.participantC,
        name: "Invitation Recipient",
        email: "invitation-recipient@example.test",
        passwordHash: "test-password-hash",
        role: "participant",
        university: "Test University",
        academicDivision: "C"
      }
    ]);

    await Event.create({
      _id: ids.eventA,
      code: "COMP01",
      title: "Captain Transfer Test Competition",
      description: "Database-backed invitation revocation regression test.",
      format: "Competition",
      capacity: 5,
      fee: 1000,
      openingAt,
      closingAt,
      organizerId,
      publicationStatus: "Published"
    });

    const team = await Team.create({
      eventId: ids.eventA,
      eventCode: "COMP01",
      name: "Captain Transfer Regression Team",
      captainId: ids.participantA,
      memberIds: [ids.participantA, ids.participantB],
      memberSnapshots: [
        snapshot(
          ids.participantA,
          "Previous Captain",
          "previous-captain@example.test",
          "B"
        ),
        snapshot(
          ids.participantB,
          "New Captain",
          "new-captain@example.test",
          "A"
        )
      ]
    });

    const invitation = await Invitation.create({
      teamId: team._id,
      eventId: ids.eventA,
      eventCode: "COMP01",
      senderId: ids.participantA,
      recipientId: ids.participantC,
      recipientEmail: "invitation-recipient@example.test",
      tokenHash: "captain-transfer-regression-token",
      status: "pending",
      expiresAt: closingAt
    });

    // Execute the actual database-backed captain transfer service.
    const transferredTeam = await transferTeamCaptain(
      ids.participantA,
      team._id,
      ids.participantB
    );

    assert.equal(
      String(transferredTeam.captainId),
      String(ids.participantB)
    );

    const pendingAfterTransfer = await Invitation.findById(invitation._id).lean();

    assert.equal(pendingAfterTransfer.status, "pending");
    assert.equal(
      String(pendingAfterTransfer.senderId),
      String(ids.participantA)
    );

    // The previous captain must no longer have revocation authority.
    await assert.rejects(
      () => revokeInvitation(ids.participantA, invitation._id, {
        sendEmail: async () => {
          assert.fail("Email must not be sent for an unauthorized revocation.");
        }
      }),
      (error) => error?.statusCode === 403
    );

    assert.equal(
      await Notification.countDocuments({
        changeId: "invite-revoked:" + String(invitation._id)
      }),
      0
    );

    // Inject a test email adapter so automated tests never send real email.
    const emailDeliveries = [];

    const result = await revokeInvitation(
      ids.participantB,
      invitation._id,
      {
        sendEmail: async (payload) => {
          emailDeliveries.push(payload);
          return { status: "sent", errorCode: null };
        }
      }
    );

    assert.equal(result.status, "revoked");
    assert.equal(
      String(result.senderId),
      String(ids.participantA)
    );
    assert.equal(
      String(result.outcomeActorId),
      String(ids.participantB)
    );

    const persistedInvitation = await Invitation.findById(invitation._id).lean();

    assert.equal(persistedInvitation.status, "revoked");
    assert.equal(
      String(persistedInvitation.outcomeActorId),
      String(ids.participantB)
    );

    // The persistent revocation notice must be committed in MongoDB.
    const notice = await Notification.findOne({
      recipientId: ids.participantC,
      changeId: "invite-revoked:" + String(invitation._id)
    }).lean();

    assert.ok(notice);
    assert.equal(notice.action, "invitation-revoked");
    assert.equal(notice.eventCode, "COMP01");

    // Email is invoked after the successful database revocation.
    assert.equal(emailDeliveries.length, 1);
    assert.deepEqual(emailDeliveries[0], {
      recipientEmail: "invitation-recipient@example.test",
      recipientName: "Invitation Recipient",
      teamName: "Captain Transfer Regression Team",
      eventCode: "COMP01"
    });
  });
  it("deduplicates one notice per change and recipient", async () => {
    const notice = {
      recipientId: ids.participantA, eventId: ids.eventA, eventCode: "COMP01",
      changeId: "change-001", dedupeKey: "change-001:" + String(ids.participantA),
      action: "waiting", title: "Waiting list", message: "Your entry is waiting."
    };
    await Notification.create(notice);
    await assert.rejects(Notification.create(notice), (error) => error?.code === 11000);
  });
});
