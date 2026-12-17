import { getOrganizerDashboard } from "../services/organizerDashboardService.js";

export async function organizerDashboard(req, res, next) {
  try {
    const data = await getOrganizerDashboard(req.user._id);

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
}
