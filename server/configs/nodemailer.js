import nodemailer from "nodemailer";

const emailConfig = {
  host: process.env.EMAIL_HOST || process.env.SMTP_HOST,
  port: Number(process.env.EMAIL_PORT || process.env.SMTP_PORT || 587),
  secure: (process.env.EMAIL_SECURE || "").toLowerCase() === "true",
  auth: {
    user: process.env.EMAIL_USER || process.env.SMTP_USER,
    pass: process.env.EMAIL_PASS || process.env.SMTP_PASS,
  },
};

const hasEmailConfig = Boolean(emailConfig.host && emailConfig.auth.user && emailConfig.auth.pass);

const transporter = hasEmailConfig ? nodemailer.createTransport(emailConfig) : null;

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const formatDateTime = (date) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: process.env.EMAIL_TIME_ZONE || "Asia/Kolkata",
  }).format(new Date(date));

export const sendBookingConfirmationEmail = async ({ to, name, booking }) => {
  if (!transporter) {
    console.warn("Booking email skipped: SMTP environment variables are not configured.");
    return { skipped: true };
  }

  const movieTitle = booking.show.movie.title;
  const seats = booking.bookedSeats.join(", ");
  const showTime = formatDateTime(booking.show.showDateTime);
  const currency = process.env.CURRENCY || "₹";

  return transporter.sendMail({
    from: process.env.EMAIL_FROM || emailConfig.auth.user,
    to,
    subject: `Your Cinemate booking is confirmed for ${movieTitle}`,
    text: [
      `Hi ${name || "there"},`,
      "",
      "Your movie ticket booking is confirmed.",
      `Movie: ${movieTitle}`,
      `Show time: ${showTime}`,
      `Seats: ${seats}`,
      `Amount: ${currency} ${booking.amount}`,
      `Booking ID: ${booking._id}`,
      "",
      "Enjoy the show!",
      "Cinemate",
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
        <h2 style="margin:0 0 12px">Booking confirmed</h2>
        <p>Hi ${escapeHtml(name || "there")},</p>
        <p>Your movie ticket booking is confirmed.</p>
        <table style="border-collapse:collapse;margin-top:12px">
          <tr><td style="padding:6px 16px 6px 0;color:#6b7280">Movie</td><td style="padding:6px 0"><strong>${escapeHtml(movieTitle)}</strong></td></tr>
          <tr><td style="padding:6px 16px 6px 0;color:#6b7280">Show time</td><td style="padding:6px 0">${escapeHtml(showTime)}</td></tr>
          <tr><td style="padding:6px 16px 6px 0;color:#6b7280">Seats</td><td style="padding:6px 0">${escapeHtml(seats)}</td></tr>
          <tr><td style="padding:6px 16px 6px 0;color:#6b7280">Amount</td><td style="padding:6px 0">${escapeHtml(currency)} ${booking.amount}</td></tr>
          <tr><td style="padding:6px 16px 6px 0;color:#6b7280">Booking ID</td><td style="padding:6px 0">${booking._id}</td></tr>
        </table>
        <p style="margin-top:18px">Enjoy the show!</p>
      </div>
    `,
  });
};
