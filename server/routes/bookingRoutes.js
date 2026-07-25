import express from "express";
import { cancelBooking, createBooking, getOccupiedSeats, getReturnedPaymentBookings, getUserBookings, payBooking, verifyPayment } from "../controllers/bookingController.js";

const bookingRouter = express.Router();

bookingRouter.get("/occupied-seats/:showId", getOccupiedSeats);
bookingRouter.post("/create", createBooking);
bookingRouter.post("/cancel", cancelBooking);
bookingRouter.post("/pay", payBooking);
bookingRouter.get("/verify-payment", verifyPayment);
bookingRouter.get("/returned-payment-bookings", getReturnedPaymentBookings);
bookingRouter.get("/my-bookings", getUserBookings);

export default bookingRouter;
