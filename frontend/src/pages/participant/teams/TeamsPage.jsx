import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowClockwise, Crown, LockSimple, SignOut,
  UserPlus, UserSwitch, UsersThree, WarningCircle
} from "@phosphor-icons/react";
import DashboardLayout from "../../../../layouts/dashboard/DashboardLayout";
import Button from "../../../../components/ui/Button";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import {
  FormField, PktTime, Skeleton, StateBanner, StatusBadge, WarningCallout
} from "../../../../components/ui/DataPrimitives";
import {
  createParticipantTeam, createTeamInvitation, describeTask2Conflict,
  getParticipantTeams, leaveParticipantTeam, submitParticipantEntry,
  transferTeamCaptain, unwrapTask2
} from "../../../../services/task2Api";
import { getId, getUserId, isOfflineError } from "../../../../utils/task2Ui";
import { useAuth } from "../../../../context/AuthContext";
import "./TeamsPage.css";

export default function TeamsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [mutationError, setMutationError] = useState(null);
  const [busyKey, setBusyKey] = useState("");
  const [eventCode, setEventCode] = useState(searchParams.get("eventCode") || "");
  const [teamName, setTeamName] = useState("");
  const [inviteEmails, setInviteEmails] = useState({});
  const [captainSelections, setCaptainSelections] = useState({});
  const [leaveTarget, setLeaveTarget] = useState(null);
  const participantId = getUserId(user);

  function refreshNotificationBadge() { window.dispatchEvent(new Event("task2:notifications-updated")); }

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError("");
    setOffline(false);
    try {
      const response = await getParticipantTeams();
      const data = unwrapTask2(response);
      setTeams(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setError(requestError.message || "Your teams could not be loaded.");
      setOffline(isOfflineError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTeams(); }, [loadTeams]);

  const sortedTeams = useMemo(() => [...teams].sort((a, b) =>
    String(a.eventCode || "").localeCompare(String(b.eventCode || ""))
  ), [teams]);

  async function refreshAfterConflict(requestError) {
    if ([403, 409, 422].includes(requestError.status)) await loadTeams();
  }

  async function createTeam(event) {
    event.preventDefault();
    if (busyKey) return;
    setBusyKey("create");
    setMutationError(null);
    try {
      await createParticipantTeam({ eventCode: eventCode.trim().toUpperCase(), name: teamName.trim() });
      refreshNotificationBadge();
      await loadTeams();
      setTeamName("");
      toast.success("Competition team created.");
    } catch (requestError) {
      setMutationError(describeTask2Conflict(requestError, "The team could not be created."));
      await refreshAfterConflict(requestError);
    } finally { setBusyKey(""); }
  }

  async function invite(team) {
    const id = getId(team);
    const email = String(inviteEmails[id] || "").trim();
    if (!email || busyKey) return;
    setBusyKey("invite:" + id);
    setMutationError(null);
    try {
      const response = await createTeamInvitation(id, email);
      refreshNotificationBadge();
      const data = unwrapTask2(response);
      setInviteEmails(current => ({ ...current, [id]: "" }));
      await loadTeams();
      toast.success(data?.emailDeliveryStatus === "sent" ? "Invitation email sent." : "Invitation created; email delivery status is shown in Invitations.");
    } catch (requestError) {
      setMutationError(describeTask2Conflict(requestError, "The invitation could not be created."));
      await refreshAfterConflict(requestError);
    } finally { setBusyKey(""); }
  }

  async function transfer(team) {
    const id = getId(team);
    const newCaptainId = captainSelections[id];
    if (!newCaptainId || busyKey) return;
    setBusyKey("transfer:" + id);
    setMutationError(null);
    try {
      await transferTeamCaptain(id, newCaptainId);
      refreshNotificationBadge();
      await loadTeams();
      toast.success("Captaincy transferred.");
    } catch (requestError) {
      setMutationError(describeTask2Conflict(requestError, "Captaincy could not be transferred."));
      await refreshAfterConflict(requestError);
    } finally { setBusyKey(""); }
  }

  async function leave() {
    if (!leaveTarget || busyKey) return;
    const id = getId(leaveTarget);
    setBusyKey("leave:" + id);
    setMutationError(null);
    try {
      await leaveParticipantTeam(id);
      refreshNotificationBadge();
      setLeaveTarget(null);
      await loadTeams();
      toast.success("You left the team.");
    } catch (requestError) {
      setMutationError(describeTask2Conflict(requestError, "You could not leave this team."));
      await refreshAfterConflict(requestError);
    } finally { setBusyKey(""); }
  }

  async function submitEntry(team) {
    const id = getId(team);
    if (busyKey) return;
    setBusyKey("entry:" + id);
    setMutationError(null);
    try {
      const response = await submitParticipantEntry(team.eventCode, { teamId: id }, globalThis.crypto?.randomUUID?.());
      refreshNotificationBadge();
      const data = unwrapTask2(response);
      await loadTeams();
      toast.success(data?.entry?.status === "waiting" ? "Your team is on the waiting list." : "Your team entry was submitted.");
    } catch (requestError) {
      setMutationError(describeTask2Conflict(requestError, "The Competition entry could not be submitted."));
      await refreshAfterConflict(requestError);
    } finally { setBusyKey(""); }
  }

  const MotionSection = motion.section;
  return (
    <DashboardLayout>
      <div className="fms-task2-page fms-task2-teams">
        <header className="fms-task2-heading">
          <span className="fms-mono">PARTICIPANT / COMPETITION TEAMS</span>
          <h1>Your teams.</h1>
          <p>Create a Competition team, assemble its accepted roster and manage captaincy while registration remains open.</p>
        </header>

        {mutationError && <StateBanner type="error" title={mutationError.title} onRetry={loadTeams}>{mutationError.message}</StateBanner>}

        <MotionSection
          className="fms-task2-create"
          initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0.15 : 0.25 }}
        >
          <div className="fms-task2-section-head">
            <div><span className="fms-mono">NEW TEAM</span><h2>Create a Competition team</h2></div>
            <UsersThree size={28} weight="duotone" aria-hidden="true"/>
          </div>
          <form className="fms-task2-create__form" onSubmit={createTeam}>
            <FormField label="Competition code" htmlFor="fms-task2-team-code" hint="Use the published Competition code.">
              <input id="fms-task2-team-code" name="eventCode" value={eventCode} onChange={event => setEventCode(event.target.value.toUpperCase())} maxLength={30} required/>
            </FormField>
            <FormField label="Team name" htmlFor="fms-task2-team-name" hint="2–80 characters.">
              <input id="fms-task2-team-name" name="teamName" value={teamName} onChange={event => setTeamName(event.target.value)} minLength={2} maxLength={80} required/>
            </FormField>
            <Button type="submit" loading={busyKey === "create"} disabled={Boolean(busyKey) || !eventCode.trim() || teamName.trim().length < 2} iconAfter="arrow-up-right">Create team</Button>
          </form>
        </MotionSection>

        <section className="fms-task2-section" aria-labelledby="fms-task2-teams-title">
          <div className="fms-task2-section-head">
            <div><span className="fms-mono">YOUR COMPETITIONS</span><h2 id="fms-task2-teams-title">Team workspace</h2></div>
            <Button variant="outline" size="sm" onClick={loadTeams} disabled={loading}><ArrowClockwise size={17} weight="duotone"/> Refresh</Button>
          </div>
          {loading && <div className="fms-task2-skeletons" aria-label="Loading teams"><Skeleton height={20} width="30%"/><Skeleton height={116}/><Skeleton height={116}/></div>}
          {!loading && error && <StateBanner type={offline ? "offline" : "error"} title={offline ? "Team service is unreachable" : "Teams could not be loaded"} onRetry={loadTeams}>{error}</StateBanner>}
          {!loading && !error && sortedTeams.length === 0 && (
            <StateBanner type="empty" title="No Competition teams yet">
              Create a team above after a published Competition opens registration.
              <Button as={Link} to="/events" variant="outline" size="sm" iconAfter="arrow-up-right">Browse events</Button>
            </StateBanner>
          )}
          {!loading && !error && sortedTeams.length > 0 && (
            <div className="fms-task2-team-list">
              {sortedTeams.map(team => {
                const id = getId(team);
                const isCaptain = getId(team.captainId) === participantId;
                const members = Array.isArray(team.memberSnapshots) ? team.memberSnapshots : [];
                const captain = members.find(member => getId(member.participantId) === getId(team.captainId));
                const status = team.registrationStatus || (team.locked ? "locked" : "assembling");
                return (
                  <article className="fms-task2-team" key={id}>
                    <div className="fms-task2-team__top">
                      <div className="fms-task2-team__identity">
                        <span className="fms-mono">{team.eventCode || "COMPETITION"}</span>
                        <h3>{team.name}</h3>
                        <p>{captain?.name || "Captain details unavailable"} · Captain</p>
                      </div>
                      <div className="fms-task2-team__badges">
                        <StatusBadge status={status}/>
                        {team.locked && <span className="fms-task2-lock"><LockSimple size={15} weight="duotone"/> Roster locked</span>}
                      </div>
                    </div>

                    <div className="fms-task2-team__roster">
                      <div className="fms-task2-roster-heading"><strong>Accepted roster</strong><span className="fms-mono">{members.length} / 4 MEMBERS</span></div>
                      {members.map(member => (
                        <div className="fms-task2-member" key={getId(member.participantId)}>
                          <span className="fms-task2-member__mark" aria-hidden="true">{getId(member.participantId) === getId(team.captainId) ? <Crown size={17} weight="duotone"/> : <UsersThree size={17} weight="duotone"/>}</span>
                          <span><strong>{member.name || "Participant"}</strong><small>{member.email || "Email unavailable"} · Division {member.division || "—"}</small></span>
                          {getId(member.participantId) === getId(team.captainId) && <StatusBadge status="Captain"/>}
                        </div>
                      ))}
                    </div>

                    <div className="fms-task2-team__meta">
                      <span>{team.locked ? "Roster locked" : "Roster unlocked"}</span>
                      {team.lockedAt && <PktTime value={team.lockedAt}/>}
                      {team.unlockedAt && <span>Last unlocked <PktTime value={team.unlockedAt}/></span>}
                    </div>

                    {isCaptain && !team.locked && (
                      <div className="fms-task2-team__controls">
                        <FormField label="Invite registered participant by email" htmlFor={"fms-invite-"+id}>
                          <input id={"fms-invite-"+id} type="email" value={inviteEmails[id] || ""} onChange={event => setInviteEmails(current => ({...current, [id]: event.target.value}))} placeholder="participant@example.com" disabled={members.length >= 4 || Boolean(busyKey)}/>
                        </FormField>
                        <Button size="sm" loading={busyKey === "invite:"+id} disabled={Boolean(busyKey) || members.length >= 4 || !(inviteEmails[id] || "").trim()} onClick={() => invite(team)}><UserPlus size={17} weight="duotone"/> Send invitation</Button>
                        <FormField label="Transfer captaincy" htmlFor={"fms-captain-"+id}>
                          <select id={"fms-captain-"+id} value={captainSelections[id] || ""} onChange={event => setCaptainSelections(current => ({...current, [id]: event.target.value}))} disabled={members.length < 2 || Boolean(busyKey)}>
                            <option value="">Choose an accepted member</option>
                            {members.filter(member => getId(member.participantId) !== participantId).map(member => <option key={getId(member.participantId)} value={getId(member.participantId)}>{member.name}</option>)}
                          </select>
                        </FormField>
                        <Button variant="outline" size="sm" loading={busyKey === "transfer:"+id} disabled={Boolean(busyKey) || !captainSelections[id]} onClick={() => transfer(team)}><UserSwitch size={17} weight="duotone"/> Transfer captain</Button>
                      </div>
                    )}

                    {isCaptain && members.length >= 2 && !team.locked && (!team.registrationStatus || ["withdrawn","expired"].includes(team.registrationStatus)) && (
                      <div className="fms-task2-team__submit">
                        <Button loading={busyKey === "entry:"+id} disabled={Boolean(busyKey)} onClick={() => submitEntry(team)}>Submit Competition entry</Button>
                        <small>Submitting sends the complete accepted roster and locks it as Confirmed or Waiting according to server capacity.</small>
                      </div>
                    )}

                    {isCaptain && members.length < 2 && !team.locked && (
                      <div className="fms-task2-team__submit"><small>Add at least one accepted teammate before submitting a Competition entry.</small></div>
                    )}

                    {isCaptain && members.length === 1 && (
                      <WarningCallout title="Captain cannot leave a one-person team">
                        This is the sole accepted member. Invite another participant and transfer captaincy before leaving. Batch 1 does not expose a team-disband endpoint.
                      </WarningCallout>
                    )}
                    {isCaptain && members.length > 1 && (
                      <WarningCallout title="Transfer captaincy before leaving">
                        A captain cannot leave while holding captaincy. Transfer leadership to an accepted teammate first.
                      </WarningCallout>
                    )}
                    {!isCaptain && !team.locked && (
                      <div className="fms-task2-team__leave">
                        <Button variant="ghost" size="sm" loading={busyKey === "leave:"+id} disabled={Boolean(busyKey)} onClick={() => setLeaveTarget(team)} icon={<SignOut size={17} weight="duotone"/>}>Leave team</Button>
                      </div>
                    )}
                    {team.locked && <WarningCallout title="Roster actions are locked">The server reports this roster as locked by an active entry. Membership and captaincy actions are unavailable.</WarningCallout>}
                    <p className="fms-task2-capability-note"><WarningCircle size={15} weight="duotone"/> Team disband and captain-only member removal are not available in the Batch 1 API.</p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Leave this Competition team?"
        confirmLabel="Leave team"
        danger
        confirmDisabled={Boolean(busyKey)}
        confirmLoading={busyKey.startsWith("leave:")}
        onClose={() => !busyKey && setLeaveTarget(null)}
        onConfirm={leave}
      >
        <p>This removes your account from the unlocked accepted roster. You cannot rejoin unless the captain invites you again.</p>
      </ConfirmDialog>
    </DashboardLayout>
  );
}
