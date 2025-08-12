import express from "express";
import { check } from "express-validator";
import { protect } from "../middleware/auth.js";
import { getUser, loginUser, logoutUser } from "../controllers/auth.js";

const router = express.Router();

router.get("/", protect, getUser);
router.post(
  "/",
  [
    check("email", "Please include a valid email").isEmail(),
    check("password", "Password is required").exists(),
  ],
  loginUser
);
router.post("/logout", protect, logoutUser);

export default router;
