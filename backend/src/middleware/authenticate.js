import User from "../models/User.js";

export async function authenticate(req, res, next) {
  try {
    const userId = req.session?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      req.session.destroy(() => {});

      return res.status(401).json({
        success: false,
        message: "Your session is no longer valid. Please sign in again."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}