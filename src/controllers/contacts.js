import asyncHandler from "express-async-handler";
import { v4 as uuidv4 } from "uuid";
import Contact from "../models/contact.js";
import { validationResult } from "express-validator";

const getContacts = asyncHandler(async (req, res) => {
  const contacts = await Contact.query("userEmail").eq(req.user.email).exec();
  res.json(contacts);
});

const addContact = asyncHandler(async (req, res) => {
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

  const { name, email, phone, type } = req.body;

  const newContact = await Contact.create({
    id: uuidv4(),
    userEmail: req.user.email,
    name,
    email,
    phone,
    type: type || "personal",
    createdAt: new Date().toISOString(),
  });

  res.status(201).json(newContact);
});

const updateContact = asyncHandler(async (req, res) => {
  const { name, email, phone, type } = req.body;

  const contact = await Contact.get({
    id: req.params.id,
    userEmail: req.user.email,
  });
  if (!contact) {
    res.status(404);
    throw new Error("Contact not found or not authorized");
  }

  contact.name = name || contact.name;
  contact.email = email || contact.email;
  contact.phone = phone || contact.phone;
  contact.type = type || contact.type;

  const updatedContact = await contact.save();
  res.json(updatedContact);
});

const deleteContact = asyncHandler(async (req, res) => {
  const contact = await Contact.get({
    id: req.params.id,
    userEmail: req.user.email,
  });
  if (!contact) {
    res.status(404);
    throw new Error("Contact not found or not authorized");
  }

  await contact.delete();
  res.json({ message: "Contact removed" });
});

export default { getContacts, addContact, updateContact, deleteContact };
