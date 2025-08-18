import dynamoose from "../config/dynamodb.js";

const contactSchema = new dynamoose.Schema({
  id: {
    type: String,
    hashKey: true,
    required: true,
  },
  userEmail: {
    type: String,
    rangeKey: true,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
  },
  type: {
    type: String,
    default: "personal",
  },
  address: {
    type: String,
    required: false,
  },
  notes: {
    type: String,
    required: false,
  },
  createdAt: {
    type: String,
    default: () => new Date().toISOString(),
  },
  updatedAt: {
    type: String,
    default: () => new Date().toISOString(),
  },
});

const Contact = dynamoose.model("phonebook_backend_contacts", contactSchema, {
  create: false,
  throughput: "ON_DEMAND",
  indexes: {
    userEmailIndex: {
      type: "global",
      hashKey: "userEmail",
      projection: "ALL",
    },
  },
});

export default Contact;
