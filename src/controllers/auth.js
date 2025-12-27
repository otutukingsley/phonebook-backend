import asyncHandler from "express-async-handler";
import bcrypt from "bcryptjs";
import { validationResult } from "express-validator";
import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";

export const getUser = asyncHandler(async (req, res) => {
  res.json(req.user);
});

export const loginUser = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400);
    throw new Error(
      errors
        .array()
        .map((e) => e.msg)
        .join(", ")
    );
  }

  const { email, password } = req.body;

  const user = await User.get({ email });
  if (!user) {
    res.status(400);
    throw new Error("Invalid credentials");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    res.status(400);
    throw new Error("Invalid credentials");
  }

  const token = generateToken(email);
  res.cookie("jwt", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.json({ message: "Login successful" });
});

export const logoutUser = asyncHandler(async (req, res) => {
  res.cookie("jwt", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: new Date(0), // This will make the cookie expire immediately
  });

  res.json({ message: "Logged out successfully" });
});

export const getSecurityQuestion = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400);
    throw new Error(
      errors
        .array()
        .map((e) => e.msg)
        .join(", ")
    );
  }

  const { email } = req.body;

  const user = await User.get({ email });
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  res.json({ question: user.securityQuestion });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400);
    throw new Error(
      errors
        .array()
        .map((e) => e.msg)
        .join(", ")
    );
  }

  const { email, securityAnswer, newPassword } = req.body;

  const user = await User.get({ email });
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  const isMatch = await bcrypt.compare(
    securityAnswer.toLowerCase(),
    user.securityAnswer
  );
  if (!isMatch) {
    res.status(401);
    throw new Error("Security answer is incorrect");
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  await User.update(
    { email },
    {
      password: hashedPassword,
      updatedAt: new Date().toISOString(),
    }
  );

  res.json({ message: "Password reset successfully" });
});

export default { getUser, loginUser, logoutUser, getSecurityQuestion, resetPassword };
