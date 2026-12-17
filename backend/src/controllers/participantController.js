import {
  getParticipantDashboard,
  getParticipantProfile,
  registerForEvent,
  updateParticipantProfile
} from "../services/participantService.js";

export async function dashboard(req, res, next) {
  try {
    const data = await getParticipantDashboard(req.user._id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getProfile(req, res, next) {
  try {
    const data = await getParticipantProfile(req.user._id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const data = await updateParticipantProfile(req.user._id, req.body);
    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data
    });
  } catch (error) {
    next(error);
  }
}

export async function registerEvent(req, res, next) {
  try {
    const data = await registerForEvent(req.user._id, req.params.code);
    res.status(201).json({
      success: true,
      message: "Event registration completed successfully.",
      data
    });
  } catch (error) {
    next(error);
  }
}
