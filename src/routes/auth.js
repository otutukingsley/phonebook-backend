import express from "express";
import { check } from "express-validator";
import { protect } from "../middleware/auth.js";
import {
  getUser,
  loginUser,
  logoutUser,
  getSecurityQuestion,
  resetPassword,
} from "../controllers/auth.js";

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

router.post(
  "/forgot-password/question",
  [check("email", "Please include a valid email").isEmail()],
  getSecurityQuestion
);

router.post(
  "/forgot-password/reset",
  [
    check("email", "Please include a valid email").isEmail(),
    check("securityAnswer", "Security answer is required").not().isEmpty(),
    check(
      "newPassword",
      "Please enter a password with 6 or more characters"
    ).isLength({ min: 6 }),
  ],
  resetPassword
);

export default router;
