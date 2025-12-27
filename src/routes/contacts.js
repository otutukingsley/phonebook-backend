import express from "express";
import { check } from "express-validator";
import { protect } from "../middleware/auth.js";
import {
  getContacts,
  getContact,
  addContact,
  updateContact,
  deleteContact,
} from "../controllers/contacts.js";

const router = express.Router();

router.get("/", protect, getContacts);
router.get("/:id", protect, getContact);
router.post(
  "/",
  [
    protect,
    check("name", "Name is required").not().isEmpty(),
    check("email", "Email is required").isEmail(),
  ],
  addContact
);
router.put(
  "/:id",
  [
    protect,
    check("name", "Name is required").not().isEmpty(),
    check("email", "Email is required").isEmail(),
  ],
  updateContact
);
router.delete("/:id", protect, deleteContact);

export default router;
