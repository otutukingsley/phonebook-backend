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

export const bulkAddContacts = asyncHandler(async (req, res) => {
  const { contacts } = req.body;

  if (!Array.isArray(contacts) || contacts.length === 0) {
    res.status(400);
    throw new Error("Please provide an array of contacts");
  }

  if (contacts.length > 50) {
    res.status(400);
    throw new Error("Maximum 50 contacts per bulk operation");
  }

  // Validate each contact has required fields
  const invalid = contacts.filter((c) => !c.name || !c.email);
  if (invalid.length > 0) {
    res.status(400);
    throw new Error(
      `${invalid.length} contact(s) missing required fields (name, email)`
    );
  }

  const now = new Date().toISOString();
  const contactsToCreate = contacts.map((c) => ({
    id: uuidv4(),
    userEmail: req.user.email,
    name: c.name,
    email: c.email,
    phone: c.phone || undefined,
    address: c.address || undefined,
    notes: c.notes || undefined,
    type: c.type || "personal",
    createdAt: now,
  }));

  // Dynamoose batchPut for efficient bulk insert
  await Contact.batchPut(contactsToCreate);

  res.status(201).json({
    message: `${contactsToCreate.length} contacts created`,
    count: contactsToCreate.length,
    data: contactsToCreate,
  });
});

export const bulkUpdateContacts = asyncHandler(async (req, res) => {
  const { contacts } = req.body;

  if (!Array.isArray(contacts) || contacts.length === 0) {
    res.status(400);
    throw new Error("Please provide an array of contacts to update");
  }

  if (contacts.length > 50) {
    res.status(400);
    throw new Error("Maximum 50 contacts per bulk operation");
  }

  // Validate each contact has an id
  const invalid = contacts.filter((c) => !c.id);
  if (invalid.length > 0) {
    res.status(400);
    throw new Error(`${invalid.length} contact(s) missing required field (id)`);
  }

  const results = { updated: [], failed: [] };
  const now = new Date().toISOString();

  for (const c of contacts) {
    try {
      const existing = await Contact.get({
        id: c.id,
        userEmail: req.user.email,
      });

      if (!existing) {
        results.failed.push({ id: c.id, reason: "Not found or not authorized" });
        continue;
      }

      const updates = {};
      if (c.name) updates.name = c.name;
      if (c.email) updates.email = c.email;
      if (c.phone !== undefined) updates.phone = c.phone;
      if (c.address !== undefined) updates.address = c.address;
      if (c.notes !== undefined) updates.notes = c.notes;
      if (c.type) updates.type = c.type;
      updates.updatedAt = now;

      const updated = await Contact.update(
        { id: c.id, userEmail: req.user.email },
        updates,
        { returnValues: "ALL_NEW" }
      );
      results.updated.push(updated);
    } catch (err) {
      results.failed.push({ id: c.id, reason: err.message });
    }
  }

  res.json({
    message: `${results.updated.length} updated, ${results.failed.length} failed`,
    updated: results.updated,
    failed: results.failed,
  });
});

export const bulkDeleteContacts = asyncHandler(async (req, res) => {
  const { ids } = req.body;

  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400);
    throw new Error("Please provide an array of contact IDs");
  }

  if (ids.length > 50) {
    res.status(400);
    throw new Error("Maximum 50 contacts per bulk operation");
  }

  const results = { deleted: [], failed: [] };

  for (const id of ids) {
    try {
      const contact = await Contact.get({
        id,
        userEmail: req.user.email,
      });

      if (!contact) {
        results.failed.push({ id, reason: "Not found or not authorized" });
        continue;
      }

      await contact.delete();
      results.deleted.push(id);
    } catch (err) {
      results.failed.push({ id, reason: err.message });
    }
  }

  res.json({
    message: `${results.deleted.length} deleted, ${results.failed.length} failed`,
    deleted: results.deleted,
    failed: results.failed,
  });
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
