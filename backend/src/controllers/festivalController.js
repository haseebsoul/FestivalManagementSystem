import {
  advanceFestivalClock,
  configureFestival,
  getFestivalConfiguration
} from "../services/festivalService.js";

export async function getFestival(req, res) {
  const festival = await getFestivalConfiguration();

  res.json({
    success: true,
    festival
  });
}

export async function updateFestival(req, res) {
  const festival = await configureFestival(req.body);

  res.json({
    success: true,
    message: "Festival configuration saved successfully.",
    festival
  });
}

export async function advanceClock(req, res) {
  const festival = await advanceFestivalClock(req.body.newClock);

  res.json({
    success: true,
    message: "Festival clock advanced successfully.",
    festival
  });
}