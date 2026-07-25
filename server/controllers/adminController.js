import Booking from "../models/Booking.js";
import Movie from "../models/Movie.js";
import Show from "../models/Show.js";
import User from "../models/User.js";

export const getDashboardData = async (req, res) => {
  try {
    const [totalBookings, revenueResult, activeShows, totalUser] = await Promise.all([
      Booking.countDocuments(),
      Booking.aggregate([
        { $match: { isPaid: true } },
        { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
      ]),
      Show.find({ showDateTime: { $gte: new Date() } })
        .populate("movie")
        .sort({ showDateTime: 1 })
        .limit(12),
      User.countDocuments(),
    ]);

    res.json({
      success: true,
      dashboardData: {
        totalBookings,
        totalRevenue: revenueResult[0]?.totalRevenue || 0,
        activeShows,
        totalUser,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllBookings = async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate("user")
      .populate({ path: "show", populate: { path: "movie" } })
      .sort({ createdAt: -1 });

    res.json({ success: true, bookings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllShows = async (req, res) => {
  try {
    const shows = await Show.find()
      .populate("movie")
      .sort({ showDateTime: -1 });

    res.json({ success: true, shows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteShow = async (req, res) => {
  try {
    const { showId } = req.params;

    const show = await Show.findById(showId);
    if (!show) {
      return res.status(404).json({ success: false, message: "Show not found" });
    }

    const movieId = show.movie;
    const movieShows = await Show.find({ movie: movieId }).select("_id");
    const showIds = movieShows.map((movieShow) => movieShow._id);

    await Promise.all([
      Booking.deleteMany({ show: { $in: showIds } }),
      Show.deleteMany({ _id: { $in: showIds } }),
      Movie.findByIdAndDelete(movieId),
    ]);

    res.json({
      success: true,
      message: "Movie deleted successfully.",
      deletedMovieId: movieId,
      deletedShowIds: showIds,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};
