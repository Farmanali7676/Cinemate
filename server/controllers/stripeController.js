import Booking from "../models/Booking.js";
import Show from "../models/Show.js";
import stripe from "../configs/stripe.js";
import { sendBookingConfirmationEmail } from "../configs/nodemailer.js";

const releaseBookingSeats = async (booking) => {
  const seatUnset = booking.bookedSeats.reduce((updates, seat) => {
    updates[`occupiedSeats.${seat}`] = "";
    return updates;
  }, {});

  await Show.findByIdAndUpdate(booking.show, { $unset: seatUnset });
};

export const markBookingPaid = async (checkoutSession) => {
  const bookingId = checkoutSession.metadata?.bookingId;
  if (!bookingId) {
    console.error("Stripe session missing bookingId metadata:", checkoutSession.id);
    return null;
  }
  if (checkoutSession.payment_status && checkoutSession.payment_status !== "paid") {
    console.log("Stripe session is not paid yet:", checkoutSession.id, checkoutSession.payment_status);
    return null;
  }

  const booking = await Booking.findById(bookingId)
    .populate({ path: "show", populate: { path: "movie" } })
    .populate("user");

  if (!booking) {
    console.error("Booking not found for paid Stripe session:", bookingId, checkoutSession.id);
    return null;
  }
  if (booking.isPaid) return booking;

  booking.isPaid = true;
  booking.paymentStatus = "paid";
  booking.stripePaymentIntentId = checkoutSession.payment_intent;
  await booking.save();
  console.log("Booking marked paid:", booking._id.toString(), checkoutSession.id);

  try {
    await sendBookingConfirmationEmail({
      to: booking.user.email,
      name: booking.user.name,
      booking,
    });
  } catch (emailError) {
    console.error("Booking confirmation email failed:", emailError.message);
  }

  return booking;
};

const expireBooking = async (checkoutSession) => {
  const bookingId = checkoutSession.metadata?.bookingId;
  if (!bookingId) return;

  const booking = await Booking.findById(bookingId);
  if (!booking || booking.isPaid || booking.paymentStatus !== "pending") return;

  booking.paymentStatus = "expired";
  await booking.save();
  await releaseBookingSeats(booking);
};

export const handleStripeWebhook = async (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(500).send("Stripe webhook is not configured");
  }

  const signature = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await markBookingPaid(event.data.object);
        break;
      case "checkout.session.expired":
        await expireBooking(event.data.object);
        break;
      default:
        break;
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handler failed:", error);
    res.status(500).json({ received: false, message: error.message });
  }
};
