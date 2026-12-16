# Smart Task Management System

An intermediate-to-advanced full-stack MERN (MongoDB, Express.js, React, Node.js) collaborative project and task management platform featuring role-based access control, drag-and-drop Kanban workflows, real-time Socket.IO notifications, database-driven analytics, and automated testing.

## Technology Stack

- **Frontend:** React.js with Vite, React Router, Axios, `@dnd-kit/react` (drag-and-drop), `socket.io-client`
- **Styling:** Tailwind CSS (v4 with `@tailwindcss/vite`) and `lucide-react` icons
- **Charts & Analytics:** Recharts (backed by MongoDB aggregation pipelines)
- **Backend:** Node.js, Express.js, Socket.IO
- **Database:** MongoDB Atlas with Mongoose ODM (relational refs, indexes, aggregations)
- **Authentication & Security:** JWT, `bcrypt`, `helmet`, `express-rate-limit`, `cors`, and `zod` schema validation
- **Automated Testing:** Vitest, Supertest, `mongodb-memory-server`, React Testing Library

## Core Engineering Capabilities

1. **Authentication & Role-Based Authorization (RBAC):** `bcrypt` password hashing, JWT authentication, and role-enforced access across workspace and project roles.
2. **Relational MongoDB Schema Design:** Structured Mongoose models and references across `User`, `Project`, `Task`, `Comment`, `Notification`, and `ActivityLog`.
3. **Modular Layered REST API:** Clear separation of concerns across routes, Zod validators, controllers, domain services, middleware, and socket emitters.
4. **Advanced Task Management:** Deadlines, priority levels (**Low**, **Medium**, **High**, **Critical**), statuses (**To Do**, **In Progress**, **Completed**), search, and multi-criteria filtering.
5. **Drag-and-Drop Kanban Board:** Interactive column-based workflow board powered by `@dnd-kit/react` and persisted to MongoDB.
6. **Project Collaboration:** Multi-user projects, project member management, task assignment, and task comments.
7. **Real-Time Notifications:** Live Socket.IO notifications for task assignments, comments, and status updates.
8. **Database-Driven Analytics Dashboard:** Meaningful statistics and Recharts visualizations computed via MongoDB queries and aggregations.
9. **Activity Logs & Overdue Detection:** Auditable activity trail and automated overdue task identification.
10. **Validation, Error Handling & API Security:** Strict Zod request validation, centralized error handling, `helmet` security headers, CORS restrictions, and rate limiting.
11. **Automated Testing:** Backend integration/unit tests (`vitest` + `supertest` + `mongodb-memory-server`) and frontend component/workflow tests (`vitest` + React Testing Library).
12. **Responsive UI:** Modern interface engineered for desktop, tablet, and mobile viewports.

## Project Structure

```text
smart-task-management/
├── .gitignore
├── package.json                  # Root convenience scripts (install, dev, build, test)
├── README.md                     # Architecture overview and setup guide
├── client/                       # React + Vite frontend
│   ├── .env.example              # Frontend environment variable template
│   ├── package.json              # Client dependencies, build & test scripts
│   ├── vite.config.js            # Vite, Tailwind CSS v4, API/Socket.IO proxies & Vitest config
│   ├── tests/                    # Automated frontend component & workflow tests
│   └── src/
│       ├── assets/               # Static images and media
│       ├── components/
│       │   ├── activity/         # Activity history timeline components
│       │   ├── common/           # Reusable UI primitives (modals, badges, loaders)
│       │   ├── dashboard/        # Analytics stat cards & Recharts charts
│       │   ├── kanban/           # Drag-and-drop Kanban board & columns
│       │   ├── layout/           # App shell, navigation, protected/role routes
│       │   ├── notifications/    # Real-time notification bell & feed
│       │   ├── projects/         # Project cards, member & role management UI
│       │   └── tasks/            # Task forms, lists, filters, assignees & comments
│       ├── context/              # React Context providers (Auth, Socket, UI)
│       ├── hooks/                # Custom React hooks
│       ├── pages/                # Route-level page views
│       ├── services/             # Axios API client & endpoint service modules
│       └── utils/                # Frontend helpers (dates, overdue checks, RBAC)
└── server/                       # Node.js + Express + Socket.IO backend
    ├── .env.example              # Backend environment variable template
    ├── package.json              # Server dependencies, run & test scripts
    ├── tests/
    │   ├── setup/                # In-memory MongoDB & test harness setup
    │   ├── unit/                 # Unit tests for services, validators & utilities
    │   └── integration/          # API workflow integration tests (Supertest)
    └── src/
        ├── config/               # Database connection & environment configuration
        ├── controllers/          # Thin HTTP request/response handlers
        ├── middleware/           # Auth, RBAC, validation, security & error handlers
        ├── models/               # Mongoose schemas (User, Project, Task, Comment, Notification, ActivityLog)
        ├── routes/               # Modular Express route definitions
        ├── services/             # Core business logic & database operations
        ├── sockets/              # Socket.IO server setup, auth & event emitters
        ├── utils/                # Shared helpers (JWT, AppError, async wrappers)
        └── validators/           # Zod request validation schemas
```

## Setup Status

> **Current Stage:** Architecture & folder structure configured for intermediate-to-advanced MERN development.  
> Application features will be built and tested incrementally stage by stage.

### Planned Local Commands (Once Dependencies Are Installed)

1. Configure environment files from `.env.example` in `server/` and `client/`.
2. Install all dependencies:
   ```bash
   npm run install:all
   ```
3. Run development servers:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
4. Run automated tests:
   ```bash
   npm test
   ```
