import { clerkClient } from "@clerk/express";
import Booking from "../models/Booking.js";
import Show from "../models/Show.js";
import User from "../models/User.js";
import stripe from "../configs/stripe.js";
import { markBookingPaid } from "./stripeController.js";

const getAuthUser = async (userId) => {
  let user = await User.findById(userId);

  if (!user) {
    const clerkUser = await clerkClient.users.getUser(userId);

    user = await User.create({
      _id: userId,
      email: clerkUser.emailAddresses?.[0]?.emailAddress,
      name: [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || "Cinemate User",
      image: clerkUser.imageUrl || "",
    });
  }

  return user;
};

const getUserEmail = async (userId) => {
  const user = await getAuthUser(userId);
  return user.email;
};

const releaseSeats = async (booking) => {
  const seatUnset = booking.bookedSeats.reduce((updates, seat) => {
    updates[`occupiedSeats.${seat}`] = "";
    return updates;
  }, {});

  await Show.findByIdAndUpdate(booking.show, { $unset: seatUnset });
};

const createCheckoutSession = async ({ booking, user }) => {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const seats = booking.bookedSeats;

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: user.email,
    line_items: [
      {
        price_data: {
          currency: (process.env.STRIPE_CURRENCY || "inr").toLowerCase(),
          product_data: {
            name: `${booking.show.movie.title} ticket`,
            description: `Seats: ${seats.join(", ")} | Show: ${new Date(booking.show.showDateTime).toLocaleString("en-IN")}`,
          },
          unit_amount: Math.round(booking.show.showPrice * 100),
        },
        quantity: seats.length,
      },
    ],
    metadata: {
      bookingId: booking._id.toString(),
      userId: booking.user._id?.toString() || booking.user.toString(),
      showId: booking.show._id.toString(),
      seats: seats.join(","),
    },
    success_url: `${clientUrl}/my-bookings?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/movies/${booking.show.movie._id}/${booking.show.showDateTime.toISOString().split("T")[0]}?payment=cancelled&bookingId=${booking._id}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
  });

  booking.stripeSessionId = checkoutSession.id;
  await booking.save();

  return checkoutSession;
};

export const getOccupiedSeats = async (req, res) => {
  try {
    const { showId } = req.params;
    const show = await Show.findById(showId).select("occupiedSeats");

    if (!show) {
      return res.status(404).json({ success: false, message: "Show not found" });
    }

    res.json({ success: true, occupiedSeats: show.occupiedSeats || {} });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createBooking = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { showId, selectedSeats } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    if (!stripe) {
      return res.status(500).json({ success: false, message: "Stripe is not configured" });
    }

    if (!showId || !Array.isArray(selectedSeats) || selectedSeats.length === 0) {
      return res.status(400).json({ success: false, message: "Show and selected seats are required" });
    }

    if (selectedSeats.length > 5) {
      return res.status(400).json({ success: false, message: "You can only book up to 5 seats" });
    }

    const seats = [...new Set(selectedSeats.map((seat) => String(seat).trim().toUpperCase()))].filter(Boolean);

    if (seats.length !== selectedSeats.length) {
      return res.status(400).json({ success: false, message: "Duplicate or invalid seats selected" });
    }

    const show = await Show.findById(showId).populate("movie");
    if (!show) {
      return res.status(404).json({ success: false, message: "Show not found" });
    }

    if (show.showDateTime < new Date()) {
      return res.status(400).json({ success: false, message: "Cannot book seats for a past show" });
    }

    const user = await getAuthUser(userId);
    const seatQuery = seats.reduce((query, seat) => {
      query[`occupiedSeats.${seat}`] = { $exists: false };
      return query;
    }, {});
    const seatUpdates = seats.reduce((updates, seat) => {
      updates[`occupiedSeats.${seat}`] = userId;
      return updates;
    }, {});

    const updatedShow = await Show.findOneAndUpdate(
      { _id: showId, ...seatQuery },
      { $set: seatUpdates },
      { new: true }
    ).populate("movie");

    if (!updatedShow) {
      return res.status(409).json({ success: false, message: "One or more seats are already booked" });
    }

    let booking;
    let populatedBooking;

    try {
      booking = await Booking.create({
        user: userId,
        show: showId,
        bookedSeats: seats,
        amount: updatedShow.showPrice * seats.length,
        isPaid: false,
        paymentStatus: "pending",
      });

      populatedBooking = await Booking.findById(booking._id)
        .populate({ path: "show", populate: { path: "movie" } })
        .populate("user");

      const checkoutSession = await createCheckoutSession({ booking: populatedBooking, user });

      return res.status(201).json({
        success: true,
        message: "Checkout session created",
        booking: populatedBooking,
        checkoutUrl: checkoutSession.url,
        sessionId: checkoutSession.id,
      });
    } catch (checkoutError) {
      await releaseSeats({
        show: showId,
        bookedSeats: seats,
      });

      if (booking?._id) {
        await Booking.findByIdAndDelete(booking._id);
      }

      throw checkoutError;
    }
  } catch (error) {
    console.error(error);
    res.status(error.type?.startsWith("Stripe") ? 502 : 500).json({ success: false, message: error.message });
  }
};

export const payBooking = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { bookingId } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    if (!stripe) {
      return res.status(500).json({ success: false, message: "Stripe is not configured" });
    }

    const booking = await Booking.findOne({ _id: bookingId, user: userId })
      .populate({ path: "show", populate: { path: "movie" } })
      .populate("user");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (booking.isPaid) {
      return res.status(400).json({ success: false, message: "Booking is already paid" });
    }

    if (booking.paymentStatus !== "pending") {
      return res.status(400).json({ success: false, message: "Booking is no longer payable" });
    }

    const checkoutSession = await createCheckoutSession({ booking, user: booking.user });

    res.json({
      success: true,
      checkoutUrl: checkoutSession.url,
      sessionId: checkoutSession.id,
    });
  } catch (error) {
    console.error(error);
    res.status(error.type?.startsWith("Stripe") ? 502 : 500).json({ success: false, message: error.message });
  }
};

export const cancelBooking = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { bookingId } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    const booking = await Booking.findOne({ _id: bookingId, user: userId });

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (booking.isPaid) {
      return res.status(400).json({ success: false, message: "Paid bookings cannot be cancelled here" });
    }

    if (booking.paymentStatus === "pending") {
      booking.paymentStatus = "expired";
      await booking.save();
      await releaseSeats(booking);
    }

    res.json({ success: true, message: "Booking cancelled" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { sessionId } = req.query;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    if (!stripe || !sessionId) {
      return res.status(400).json({ success: false, message: "Payment session is required" });
    }

    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);
    let booking = await Booking.findById(checkoutSession.metadata?.bookingId).populate("user");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found for this payment session" });
    }

    if (booking.user._id.toString() !== userId) {
      const signedInEmail = await getUserEmail(userId);
      if (booking.user.email !== signedInEmail) {
        return res.status(403).json({ success: false, message: "This payment session belongs to another account" });
      }

      booking.user = userId;
      await booking.save();
    }

    if (checkoutSession.payment_status === "paid") {
      await markBookingPaid(checkoutSession);
      booking.isPaid = true;
      booking.paymentStatus = "paid";
    }

    res.json({
      success: true,
      paymentStatus: booking?.paymentStatus || checkoutSession.payment_status,
      isPaid: Boolean(booking?.isPaid),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getReturnedPaymentBookings = async (req, res) => {
  try {
    const { sessionId } = req.query;

    if (!stripe || !sessionId) {
      return res.status(400).json({ success: false, message: "Payment session is required" });
    }

    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);
    if (checkoutSession.payment_status !== "paid") {
      return res.status(400).json({ success: false, message: "Payment is not complete" });
    }

    await markBookingPaid(checkoutSession);

    const booking = await Booking.findById(checkoutSession.metadata?.bookingId).populate("user");
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found for this payment session" });
    }

    const bookings = await Booking.find({ user: booking.user._id })
      .populate({ path: "show", populate: { path: "movie" } })
      .sort({ createdAt: -1 });

    res.json({ success: true, bookings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getUserBookings = async (req, res) => {
  try {
    const { userId } = req.auth();

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    const userEmail = await getUserEmail(userId);
    const matchingUsers = await User.find({ email: userEmail }).select("_id");
    const userIds = [...new Set([userId, ...matchingUsers.map((user) => user._id)])];

    const bookings = await Booking.find({ user: { $in: userIds } })
      .populate({ path: "show", populate: { path: "movie" } })
      .sort({ createdAt: -1 });

    res.json({ success: true, bookings: bookings.filter((booking) => booking.show?.movie) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};
