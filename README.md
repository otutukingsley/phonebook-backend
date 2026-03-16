# Phonebook Backend

A RESTful API for contact management built with **Express.js 5** and **AWS DynamoDB**. Provides user authentication, contact CRUD operations, password recovery via security questions, and serverless deployment to AWS Lambda.

> **Backend Repository:** [phonebook-backend](https://github.com/otutukingsley/phonebook-backend)
> **Frontend Repository:** [phonebook-frontend](https://github.com/otutukingsley/phonebook-frontend)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Endpoints](#api-endpoints)
- [How It Works](#how-it-works)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

---

## Features

- **User Authentication** — JWT-based auth with HttpOnly cookies
- **Password Hashing** — Bcrypt for passwords and security answers
- **Password Recovery** — Security question/answer flow for resets
- **Contact CRUD** — Create, read, update, and delete contacts
- **Search** — Filter contacts by name, email, or phone
- **Pagination** — Cursor-based pagination with configurable limits
- **Input Validation** — Request validation via express-validator
- **Error Handling** — Centralized async error handling middleware
- **Serverless** — Deployed to AWS Lambda via Serverless Framework

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 20.x |
| Framework | Express.js 5 |
| Database | AWS DynamoDB (via Dynamoose) |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Validation | express-validator |
| Deployment | AWS Lambda + Serverless Framework 3 |
| Logging | Morgan |

---

## Project Structure

```text
phonebook-backend/
├── src/
│   ├── config/
│   │   └── dynamodb.js              # DynamoDB client configuration
│   ├── controllers/
│   │   ├── auth.js                  # Login, logout, forgot password
│   │   ├── contacts.js              # Contact CRUD operations
│   │   └── users.js                 # Registration, profile update, deletion
│   ├── middleware/
│   │   ├── auth.js                  # JWT verification (protect middleware)
│   │   └── error.js                 # Error handler + 404 handler
│   ├── models/
│   │   ├── contact.js               # Contact DynamoDB schema
│   │   └── user.js                  # User DynamoDB schema
│   ├── routes/
│   │   ├── auth.js                  # Auth route definitions
│   │   ├── contacts.js              # Contact route definitions
│   │   └── users.js                 # User route definitions
│   ├── utils/
│   │   └── generateToken.js         # JWT token generation + cookie setter
│   └── index.js                     # Express app setup & server entry point
│
├── lambda.js                        # AWS Lambda handler wrapper
├── serverless.yml                   # Serverless Framework deployment config
├── package.json                     # Dependencies & scripts
└── .env                             # Environment variables (not committed)
```

---

## API Endpoints

### Authentication — `/api/auth`

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth` | No | Login with email and password |
| `GET` | `/api/auth` | Yes | Get current authenticated user |
| `POST` | `/api/auth/logout` | Yes | Logout (clears JWT cookie) |
| `POST` | `/api/auth/forgot-password/question` | No | Get security question for email |
| `POST` | `/api/auth/forgot-password/reset` | No | Reset password with security answer |

### Users — `/api/users`

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/users` | No | Register a new user |
| `PUT` | `/api/users` | Yes | Update profile (name, password) |
| `DELETE` | `/api/users` | Yes | Delete account and all contacts |

### Contacts — `/api/contacts`

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/contacts` | Yes | List contacts (paginated, searchable) |
| `GET` | `/api/contacts/:id` | Yes | Get a single contact |
| `POST` | `/api/contacts` | Yes | Create a new contact |
| `PUT` | `/api/contacts/:id` | Yes | Update a contact |
| `DELETE` | `/api/contacts/:id` | Yes | Delete a contact |

**Query Parameters for `GET /api/contacts`:**

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| `limit` | number | 10 | Results per page (max 100) |
| `lastKey` | string | — | Base64-encoded cursor for next page |
| `search` | string | — | Filter by name, email, or phone |

---

## How It Works

### Authentication Flow

1. **Registration** — `POST /api/users` creates a user with a bcrypt-hashed password and security answer. A JWT is set as an HttpOnly cookie (30-day expiry)
2. **Login** — `POST /api/auth` verifies credentials and sets the JWT cookie
3. **Protected Routes** — The `protect` middleware extracts the JWT from cookies or the `Authorization: Bearer` header, verifies it, fetches the user from DynamoDB, and attaches `req.user`
4. **Password Reset** — Two-step flow: fetch the security question by email, then submit the answer with a new password. The answer is compared against the bcrypt hash

### Database Schema

**Users Table** (`phonebook_backend_users`):

| Field | Type | Key | Description |
| --- | --- | --- | --- |
| `email` | String | Hash Key (PK) | User's email address |
| `name` | String | — | Full name |
| `password` | String | — | Bcrypt-hashed password |
| `securityQuestion` | String | — | Chosen security question |
| `securityAnswer` | String | — | Bcrypt-hashed answer |
| `createdAt` | String | — | ISO timestamp |
| `updatedAt` | String | — | ISO timestamp |

**Contacts Table** (`phonebook_backend_contacts`):

| Field | Type | Key | Description |
| --- | --- | --- | --- |
| `id` | String | Hash Key (PK) | UUID |
| `userEmail` | String | Range Key + GSI | Owner's email |
| `name` | String | — | Contact name |
| `email` | String | — | Contact email |
| `phone` | String | — | Phone number (optional) |
| `type` | String | — | Category, default "personal" |
| `address` | String | — | Address (optional) |
| `notes` | String | — | Notes (optional) |
| `createdAt` | String | — | ISO timestamp |
| `updatedAt` | String | — | ISO timestamp |

A **Global Secondary Index** on `userEmail` enables efficient queries for all contacts belonging to a user.

### Middleware Stack

```text
Request  →  JSON Parser (100MB)  →  Cookie Parser  →  CORS  →  Morgan Logger
         →  Route Handlers  →  Error Handler  →  404 Handler
```

### Security

- Passwords and security answers hashed with **bcryptjs** (10 salt rounds)
- JWT stored in **HttpOnly, SameSite=strict** cookies (prevents XSS and CSRF)
- **Secure** cookie flag enabled in production
- Contacts are scoped per user — queries always filter by `userEmail`
- Input validated with **express-validator** before reaching controllers

---

## Getting Started

### Prerequisites

- **Node.js** >= 20.x
- **npm**
- An **AWS account** with DynamoDB access (or use local DynamoDB for development)

### Installation

```bash
# Clone the repository
git clone https://github.com/otutukingsley/phonebook-backend.git
cd phonebook-backend

# Install dependencies
npm install
```

### Development

```bash
# Start with hot-reload (nodemon)
npm run dev
```

The server starts on `http://localhost:5500` by default.

### Production

```bash
# Start the production server
npm start
```

---

## Environment Variables

Create a `.env` file in the project root:

```env
# Server
NODE_ENV=development
PORT=5500
CORS_ORIGINS=http://localhost:3000

# JWT
JWT_SECRET=your-secret-key-at-least-32-characters

# AWS DynamoDB
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
```

| Variable | Description | Required |
| --- | --- | --- |
| `NODE_ENV` | Environment (`development`, `production`, `lambda`) | Yes |
| `PORT` | Server port (default: 5500) | No |
| `CORS_ORIGINS` | Comma-separated allowed origins | Yes |
| `JWT_SECRET` | Secret for signing JWT tokens | Yes |
| `AWS_REGION` | AWS region for DynamoDB | Yes |
| `AWS_ACCESS_KEY_ID` | AWS access key | Yes |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | Yes |
| `AWS_SESSION_TOKEN` | Temporary session token (if using STS) | No |

---

## Deployment

The project is configured for **AWS Lambda** deployment using the **Serverless Framework**.

### Configuration

The `serverless.yml` defines:

- **Runtime:** Node.js 20.x
- **Region:** us-east-1
- **Memory:** 512 MB
- **Timeout:** 15 seconds
- **IAM Permissions:** Full DynamoDB access on `phonebook_backend_*` tables

### Deploy

```bash
# Deploy to AWS (requires AWS CLI credentials configured)
npx serverless deploy
```

### Architecture

```text
Client  →  API Gateway  →  AWS Lambda (Express.js)  →  DynamoDB
```

The Lambda function wraps the Express app via `serverless-http`. API Gateway proxies all requests (`/{proxy+}`) to the single Lambda function.

---

## Contributing

Contributions are welcome! This project is open source and we appreciate help from the community.

### How to Contribute

1. **Fork the repository** — Click the "Fork" button on [phonebook-backend](https://github.com/otutukingsley/phonebook-backend) or [phonebook-frontend](https://github.com/otutukingsley/phonebook-frontend)

2. **Clone your fork**

   ```bash
   git clone https://github.com/<your-username>/phonebook-backend.git
   cd phonebook-backend
   ```

3. **Create a feature branch**

   ```bash
   git checkout -b feat/your-feature-name
   ```

4. **Make your changes** — Follow the existing code style and conventions:
   - Use ES Modules (`import`/`export`)
   - Wrap async route handlers with `express-async-handler`
   - Validate inputs with `express-validator`
   - Place new routes, controllers, and models in their respective directories

5. **Test locally**

   ```bash
   npm run dev
   ```

6. **Commit your changes**

   ```bash
   git add .
   git commit -m "feat: brief description of the change"
   ```

   Follow [Conventional Commits](https://www.conventionalcommits.org/) for commit messages:

   - `feat:` — New feature
   - `fix:` — Bug fix
   - `docs:` — Documentation changes
   - `refactor:` — Code refactoring
   - `style:` — Formatting changes
   - `chore:` — Build/tooling changes

7. **Push and open a Pull Request**

   ```bash
   git push origin feat/your-feature-name
   ```

   Then open a PR against the `main` branch with a clear description of your changes.

### Reporting Issues

Found a bug or have a feature request? [Open an issue](https://github.com/otutukingsley/phonebook-backend/issues) with:

- A clear title and description
- Steps to reproduce (for bugs)
- Expected vs actual behavior
- Relevant logs or error messages

### Code of Conduct

Be respectful and constructive. We're all here to build something great together.

---

## License

This project is open source. See the repository for license details.
