import * as bookings from "../services/bookingService.js";

export const create = async (req, res) => res.status(201).json(await bookings.createBooking(req.valid, req.user));
export const change = async (req, res) => res.json(await bookings.changeBooking(req.params.id, req.valid, req.user));
export async function review(req, res) {
  await bookings.reviewBooking(req.params.id, req.valid, req.user);
  res.status(201).json({ message: "Thank you for your review." });
}
