import express from "express";
import { getFavoriteMovies, updateFavoriteMovie } from "../controllers/userController.js";

const userRouter = express.Router();

userRouter.get("/favorites", getFavoriteMovies);
userRouter.post("/favorites", updateFavoriteMovie);

export default userRouter;
