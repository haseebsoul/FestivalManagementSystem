import {
  createManagedUser,
  getAdminDashboard,
  listManagedUsers
} from "../services/adminService.js";

export async function dashboard(req, res, next) {
  try {
    const data = await getAdminDashboard();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listUsers(req, res, next) {
  try {
    const data = await listManagedUsers(req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createUser(req, res, next) {
  try {
    const user = await createManagedUser(req.body);

    res.status(201).json({
      success: true,
      message: `${user.role} account created successfully.`,
      data: user
    });
  } catch (error) {
    next(error);
  }
}
