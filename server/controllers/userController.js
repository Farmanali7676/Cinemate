import { clerkClient } from "@clerk/express";
import User from "../models/User.js";

const getAuthUser = async (userId) => {
  let user = await User.findById(userId);

  if (!user) {
    const clerkUser = await clerkClient.users.getUser(userId);

    user = await User.create({
      _id: userId,
      email: clerkUser.emailAddresses?.[0]?.emailAddress,
      name: [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || "Cinemate User",
      image: clerkUser.imageUrl || "",
      favorites: [],
    });
  }

  return user;
};

export const getFavoriteMovies = async (req, res) => {
  try {
    const { userId } = req.auth();

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    const user = await getAuthUser(userId);
    await user.populate("favorites");

    res.json({ success: true, favorites: user?.favorites || [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateFavoriteMovie = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { movieId } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    if (!movieId) {
      return res.status(400).json({ success: false, message: "Movie is required" });
    }

    const user = await getAuthUser(userId);

    const isFavorite = user.favorites.includes(movieId);

    if (isFavorite) {
      user.favorites = user.favorites.filter((favorite) => favorite !== movieId);
    } else {
      user.favorites.push(movieId);
    }

    await user.save();
    await user.populate("favorites");

    res.json({
      success: true,
      message: isFavorite ? "Removed from favorites" : "Added to favorites",
      favorites: user.favorites,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};
