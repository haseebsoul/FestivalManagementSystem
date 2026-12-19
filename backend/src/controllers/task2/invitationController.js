import {
  acceptInvitation,
  createInvitation,
  declineInvitation,
  listParticipantInvitations,
  revokeInvitation
} from "../../services/task2/invitationService.js";

export async function list(req, res, next) {
  try {
    const data = await listParticipantInvitations(req.user._id, req.query.direction || "all");
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try {
    const data = await createInvitation(req.user._id, req.params.teamId, req.body?.email);
    res.status(201).json({
      success: true,
      message: data.emailDeliveryStatus === "sent"
        ? "Invitation sent by email."
        : "Invitation created; email delivery status is " + data.emailDeliveryStatus + ".",
      data
    });
  } catch (error) { next(error); }
}

export async function revoke(req, res, next) {
  try {
    const data = await revokeInvitation(req.user._id, req.params.invitationId);
    res.status(200).json({ success: true, message: "Invitation revoked.", data });
  } catch (error) { next(error); }
}

export async function accept(req, res, next) {
  try {
    const data = await acceptInvitation(req.user._id, req.params.token);
    res.status(200).json({ success: true, message: "Invitation accepted.", data });
  } catch (error) { next(error); }
}

export async function decline(req, res, next) {
  try {
    const data = await declineInvitation(req.user._id, req.params.token);
    res.status(200).json({ success: true, message: "Invitation declined.", data });
  } catch (error) { next(error); }
}
