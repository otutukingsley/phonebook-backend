import express from "express";
import { check } from "express-validator";
import { registerUser, updateUser, deleteUser } from "../controllers/users.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post(
  "/",
  [
    check("name", "Name is required").not().isEmpty(),
    check("email", "Please include a valid email address").isEmail(),
    check(
      "password",
      "Please enter a password with 6 or more characters"
    ).isLength({ min: 6 }),
    check("securityQuestion", "Security question is required").not().isEmpty(),
    check("securityAnswer", "Security answer is required").not().isEmpty(),
  ],
  registerUser
);

router.put(
  "/profile",
  [
    protect,
    check("name", "Name is required").optional().notEmpty(),
    check("password", "Password must be at least 6 characters long")
      .optional()
      .isLength({ min: 6 }),
  ],
  updateUser
);

router.delete("/", protect, deleteUser);

export default router;
