export function rejectLegacyRegistration(req, res) {
  return res.status(409).json({
    success: false,
    code: "TASK2_REGISTRATION_REQUIRED",
    message: "The legacy single-registration endpoint is retired. Use the Task 2 entry workflow."
  });
}
