import {
  getHomeData,
  getPublicEvents,
  getPublicEventDetails
} from "../services/publicEventService.js";

export async function home(req, res, next) {
  try {
    const data = await getHomeData();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listEvents(req, res, next) {
  try {
    const data = await getPublicEvents(req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function eventDetails(req, res, next) {
  try {
    const data = await getPublicEventDetails(req.params.code);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
