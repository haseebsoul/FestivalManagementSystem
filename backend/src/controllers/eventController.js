import {
  createEvent,
  getEventForUser,
  getOrganizerEvents,
  publishEvent,
  unpublishEvent,
  updateEvent
} from "../services/eventService.js";

export async function createOrganizerEvent(req, res) {
  const event = await createEvent(req.user._id, req.body);

  res.status(201).json({
    success: true,
    message: "Draft event created successfully.",
    event
  });
}

export async function listOrganizerEvents(req, res) {
  const events = await getOrganizerEvents(
    req.user._id,
    req.query.search
  );

  res.json({
    success: true,
    count: events.length,
    events
  });
}

export async function getEvent(req, res) {
  const event = await getEventForUser(req.params.id, req.user);

  res.json({
    success: true,
    event
  });
}

export async function saveEvent(req, res) {
  const event = await updateEvent(
    req.params.id,
    req.user._id,
    req.body
  );

  res.json({
    success: true,
    message: "Event saved successfully.",
    event
  });
}

export async function publish(req, res) {
  const event = await publishEvent(
    req.params.id,
    req.user._id
  );

  res.json({
    success: true,
    message: "Event published successfully.",
    event
  });
}

export async function unpublish(req, res) {
  const event = await unpublishEvent(
    req.params.id,
    req.user._id
  );

  res.json({
    success: true,
    message: "Event unpublished successfully.",
    event
  });
}