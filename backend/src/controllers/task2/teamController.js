import {
  createTeam,
  getParticipantTeam,
  leaveTeam,
  listParticipantTeams,
  transferTeamCaptain
} from "../../services/task2/teamService.js";

export async function listTeams(req, res, next) {
  try {
    res.status(200).json({ success: true, data: await listParticipantTeams(req.user._id) });
  } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try {
    const data = await createTeam(req.user._id, req.body?.eventCode, req.body?.name);
    res.status(201).json({ success: true, message: "Competition team created.", data });
  } catch (error) { next(error); }
}

export async function getOne(req, res, next) {
  try {
    res.status(200).json({ success: true, data: await getParticipantTeam(req.user._id, req.params.teamId) });
  } catch (error) { next(error); }
}

export async function leave(req, res, next) {
  try {
    const data = await leaveTeam(req.user._id, req.params.teamId);
    res.status(200).json({ success: true, message: "You left the team.", data });
  } catch (error) { next(error); }
}

export async function transferCaptain(req, res, next) {
  try {
    const data = await transferTeamCaptain(req.user._id, req.params.teamId, req.body?.newCaptainId);
    res.status(200).json({ success: true, message: "Team leadership transferred.", data });
  } catch (error) { next(error); }
}
