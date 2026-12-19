import Entry from "../../models/Entry.js";
import Registration from "../../models/Registration.js";

export async function getParticipantConfirmedCount(participantId, session = null) {
  let legacyQuery = Registration.countDocuments({ participantId });
  let task2Query = Entry.countDocuments({ memberIds: participantId, status: "confirmed" });
  if (session) {
    legacyQuery = legacyQuery.session(session);
    task2Query = task2Query.session(session);
  }
  const [legacyCount, task2Count] = await Promise.all([legacyQuery, task2Query]);
  return {
    legacyCount,
    task2Count,
    confirmedCount: legacyCount + task2Count,
    limit: 5,
    remaining: Math.max(0, 5 - legacyCount - task2Count)
  };
}

export async function getEntryMemberAllowances(memberIds, session = null) {
  const results = [];
  for (const participantId of memberIds) {
    const allowance = await getParticipantConfirmedCount(participantId, session);
    results.push({ participantId, ...allowance, blocked: allowance.confirmedCount >= 5 });
  }
  return results;
}
