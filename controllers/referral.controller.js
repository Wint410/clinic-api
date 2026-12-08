import * as referralService from "../services/referral.service.js";

export const create = async (req, res, next) => {
  try {
    res.status(201).json(await referralService.createReferralBooking(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
};

export const getMine = async (req, res, next) => {
  try {
    res.status(200).json(await referralService.getSentReferrals(req.user.id));
  } catch (error) {
    next(error);
  }
};
