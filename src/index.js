import express from "express";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import { notFound, errorHandler } from "./middleware/error.js";
import contactsRouter from "./routes/contacts.js";
import usersRouter from "./routes/users.js";
import authRouter from "./routes/auth.js";

dotenv.config();

const app = express();

app.use(
  express.json({
    limit: "100mb",
  }),
);

app.use(cookieParser());

const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
  : ["http://localhost:3000", "http://localhost:5500"];

app.use(
  cors({
    credentials: true,
    methods: ["GET", "POST", "DELETE", "PUT"],
    origin: corsOrigins,
  }),
);

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Test endpoint to verify server
app.get("/", (req, res) => {
  res.json({ message: "Phone Book Backend is running" });
});

app.use("/api/contacts", contactsRouter);
app.use("/api/users", usersRouter);
app.use("/api/auth", authRouter);

app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 5500;

if (process.env.NODE_ENV !== "lambda") {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

export default app;
