import express from "express";
import { check } from "express-validator";
import { protect } from "../middleware/auth.js";
import {
  getContacts,
  getContact,
  addContact,
  updateContact,
  deleteContact,
  bulkAddContacts,
  bulkUpdateContacts,
  bulkDeleteContacts,
} from "../controllers/contacts.js";

const router = express.Router();

router.get("/", protect, getContacts);
// Bulk operations (must be before /:id routes)
router.post("/bulk", protect, bulkAddContacts);
router.put("/bulk", protect, bulkUpdateContacts);
router.delete("/bulk", protect, bulkDeleteContacts);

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
