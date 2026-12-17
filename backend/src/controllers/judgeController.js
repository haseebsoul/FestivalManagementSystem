export async function getJudgeIdentity(req, res, next) {
  try {
    const user = req.user;

    if (!user || user.role !== "judge") {
      const error = new Error("Judge account not found.");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
}
