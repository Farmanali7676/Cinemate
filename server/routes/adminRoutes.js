import express from "express";
import { deleteShow, getAllBookings, getAllShows, getDashboardData } from "../controllers/adminController.js";
import { protectAdmin } from "../middleware/auth.js";

const adminRouter = express.Router();

adminRouter.get("/dashboard", protectAdmin, getDashboardData);
adminRouter.get("/all-bookings", protectAdmin, getAllBookings);
adminRouter.get("/all-shows", protectAdmin, getAllShows);
adminRouter.delete("/shows/:showId", protectAdmin, deleteShow);

export default adminRouter;
