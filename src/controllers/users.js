import asyncHandler from "express-async-handler";
import bcrypt from "bcryptjs";
import { validationResult } from "express-validator";
import User from "../models/user.js";
import Contact from "../models/contact.js";
import generateToken from "../utils/generateToken.js";

export const registerUser = asyncHandler(async (req, res) => {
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

  const { name, email, password, securityQuestion, securityAnswer } = req.body;

  const existingUser = await User.get({ email });
  if (existingUser) {
    res.status(400);
    throw new Error("User already exists");
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  const hashedSecurityAnswer = await bcrypt.hash(
    securityAnswer.toLowerCase(),
    salt
  );

  const user = await User.create({
    email,
    name,
    password: hashedPassword,
    securityQuestion,
    securityAnswer: hashedSecurityAnswer,
    createdAt: new Date().toISOString(),
  });

  const token = generateToken(email);
  res.cookie("jwt", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.status(201).json({ message: "User registered successfully" });
});

export const updateUser = asyncHandler(async (req, res) => {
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

  const { name, password } = req.body;

  // Get existing user
  const existingUser = await User.get({ email: req.user.email });
  if (!existingUser) {
    res.status(404);
    throw new Error("User not found");
  }

  // Prepare updates
  const updates = {
    name: name || existingUser.name,
    updatedAt: new Date().toISOString(),
  };

  // If password is being updated, hash it
  if (password) {
    const salt = await bcrypt.genSalt(10);
    updates.password = await bcrypt.hash(password, salt);
  }

  // Update the user
  const updatedUser = await User.update({ email: req.user.email }, updates, {
    returnValues: "ALL_NEW",
  });

  res.json({
    name: updatedUser.name,
    email: updatedUser.email,
    securityQuestion: updatedUser.securityQuestion,
    message: "Profile updated successfully",
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const userEmail = req.user.email;

  // Get all contacts for this user
  const contacts = await Contact.query("userEmail")
    .eq(userEmail)
    .using("userEmailIndex")
    .exec();

  // Delete all contacts
  if (contacts.length > 0) {
    await Promise.all(
      contacts.map((contact) =>
        Contact.delete({ id: contact.id, userEmail: contact.userEmail })
      )
    );
  }

  // Delete the user
  await User.delete({ email: userEmail });

  // Clear the cookie
  res.cookie("jwt", "", {
    httpOnly: true,
    expires: new Date(0),
  });

  res.json({ message: "Account deleted successfully" });
});
