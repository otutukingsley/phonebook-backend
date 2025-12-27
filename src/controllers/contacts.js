import asyncHandler from "express-async-handler";
import { v4 as uuidv4 } from "uuid";
import Contact from "../models/contact.js";
import { validationResult } from "express-validator";

export const getContacts = asyncHandler(async (req, res) => {
  const { limit = 10, lastKey, search } = req.query;
  const pageLimit = Math.min(parseInt(limit) || 10, 100);

  let query = Contact.query("userEmail")
    .eq(req.user.email)
    .using("userEmailIndex")
    .limit(pageLimit);

  if (lastKey) {
    try {
      const decodedKey = JSON.parse(Buffer.from(lastKey, "base64").toString());
      query = query.startAt(decodedKey);
    } catch {
      res.status(400);
      throw new Error("Invalid lastKey");
    }
  }

  const result = await query.exec();

  let filteredData = [...result];
  if (search) {
    const searchLower = search.toLowerCase();
    filteredData = filteredData.filter(
      (contact) =>
        contact.name?.toLowerCase().includes(searchLower) ||
        contact.email?.toLowerCase().includes(searchLower) ||
        contact.phone?.toLowerCase().includes(searchLower)
    );
  }

  const nextKey = result.lastKey
    ? Buffer.from(JSON.stringify(result.lastKey)).toString("base64")
    : null;

  res.json({
    data: filteredData,
    pagination: {
      limit: pageLimit,
      count: filteredData.length,
      lastKey: nextKey,
      hasMore: !!result.lastKey,
    },
  });
});

export const getContact = asyncHandler(async (req, res) => {
  const contact = await Contact.get({
    id: req.params.id,
    userEmail: req.user.email,
  });

  if (!contact) {
    res.status(404);
    throw new Error("Contact not found or not authorized");
  }

  res.json(contact);
});

export const addContact = asyncHandler(async (req, res) => {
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

  const { name, email, phone, address, notes, type } = req.body;

  const newContact = await Contact.create({
    id: uuidv4(),
    userEmail: req.user.email,
    name,
    email,
    phone,
    address,
    notes,
    type: type || "personal",
    createdAt: new Date().toISOString(),
  });

  res.status(201).json(newContact);
});

export const updateContact = asyncHandler(async (req, res) => {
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

  const { name, email, phone, address, notes, type } = req.body;

  // First get the existing contact
  const existingContact = await Contact.get({
    id: req.params.id,
    userEmail: req.user.email,
  });

  if (!existingContact) {
    res.status(404);
    throw new Error("Contact not found or not authorized");
  }

  // Prepare update with only changed fields
  const updates = {
    name: name || existingContact.name,
    email: email || existingContact.email,
    phone: phone || existingContact.phone,
    address: address || existingContact.address,
    notes: notes || existingContact.notes,
    type: type || existingContact.type,
    updatedAt: new Date().toISOString(),
  };

  // Update the contact
  const updatedContact = await Contact.update(
    {
      id: req.params.id,
      userEmail: req.user.email,
    },
    updates,
    {
      returnValues: "ALL_NEW",
    }
  );

  res.json(updatedContact);
});

export const deleteContact = asyncHandler(async (req, res) => {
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
