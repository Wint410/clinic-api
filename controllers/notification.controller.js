import * as notificationService from "../services/notification.service.js";

export const getMine = async (req, res, next) => {
  try {
    res.status(200).json(await notificationService.getMyNotifications(req.user.id));
  } catch (error) {
    next(error);
  }
};

export const markRead = async (req, res, next) => {
  try {
    res.status(200).json(await notificationService.markAsRead(req.user.id, req.params.id));
  } catch (error) {
    next(error);
  }
};

export const markAllRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAllAsRead(req.user.id);
    res.status(200).json({ updated: result.count });
  } catch (error) {
    next(error);
  }
};
