# Smart Task Management System

A full-stack collaborative project and task management application built with the MERN stack. It provides authentication, role-based access, project collaboration, task workflows, analytics, comments, activity logs, and real-time notifications.

## Main Features

- User registration, login, profile management, password updates, and JWT authentication
- System roles and project roles for controlled access
- Project creation, member management, role changes, and project-level task creation
- Task creation, editing, assignment, priorities, statuses, deadlines, tags, and positions
- Combined task filtering by project, status, priority, assignee, overdue state, deadline range, title search, sorting, and pagination
- Drag-and-drop Kanban workflows persisted through the backend
- Task comments, comment editing/deletion, and activity logs
- Real-time notifications through Socket.IO
- MongoDB aggregation-based dashboard and productivity analytics
- Responsive React interface for desktop, tablet, and mobile layouts

## Technology Stack

### Frontend

- React 19
- Vite 8
- React Router
- Axios
- Tailwind CSS 4
- Recharts
- `@dnd-kit/react`
- Socket.IO Client
- Lucide React
- Vitest and React Testing Library

### Backend

- Node.js
- Express 5
- Mongoose
- MongoDB Atlas
- Socket.IO
- JSON Web Tokens
- bcrypt
- Zod
- Helmet
- CORS
- express-rate-limit
- Vitest, Supertest, and mongodb-memory-server

## Architecture

### Frontend Architecture

The frontend is a React single-page application in `client/`. It uses React Context for authentication, notifications, and toast state. API calls are organized into service modules in `client/src/services/`, with reusable layout, task, project, Kanban, dashboard, and notification components.

Key areas include:

- `client/src/pages/` for route-level screens
- `client/src/components/` for reusable UI
- `client/src/context/` for application state
- `client/src/services/` for REST API communication
- `client/src/hooks/` for authentication, notifications, debounce, and toast helpers

### Backend Architecture

The backend is an Express API in `server/`. It uses a layered structure:

- `server/src/routes/` for endpoint definitions
- `server/src/validators/` for Zod input validation
- `server/src/controllers/` for HTTP request handling
- `server/src/services/` for business and database logic
- `server/src/models/` for Mongoose schemas
- `server/src/middleware/` for authentication, authorization, validation, security, and errors
- `server/src/sockets/` for authenticated real-time Socket.IO events
- `server/src/config/` for environment and MongoDB configuration

The API is mounted under `/api`. It includes authentication, users, projects, tasks, comments, notifications, analytics, activity, and health routes.

## MongoDB Atlas Configuration

1. Create a MongoDB Atlas cluster.
2. Add a database user with appropriate read/write access.
3. Allow the required application IP address in the Atlas Network Access settings.
4. Obtain the Atlas connection string from the cluster.
5. Copy `server/.env.example` to `server/.env`.
6. Set `MONGO_URI` in `server/.env` to the Atlas connection string.

Do not place credentials directly in source code or commit a real `.env` file.

The server also supports tests using `mongodb-memory-server`; a real Atlas connection is not required to run the existing test suite.

## Environment Variables

Use the provided example files:

- `server/.env.example`
- `client/.env.example`

Create local environment files without adding credentials to Git:

```bash
copy server\.env.example server\.env
copy client\.env.example client\.env
```

The root `.gitignore` excludes `.env` and `.env.*` files while keeping `.env.example` files available.

### Server Variables

From `server/.env.example`:

- `PORT`
- `NODE_ENV`
- `MONGO_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `CLIENT_URL`
- `RATE_LIMIT_WINDOW_MS`
- `RATE_LIMIT_MAX`

Use a strong, unique value for `JWT_SECRET` in local and production environments.

### Frontend Variables

From `client/.env.example`:

- `VITE_API_URL`
- `VITE_SOCKET_URL`

## Installation

Requirements:

- Node.js
- npm
- A MongoDB Atlas connection for running the application with a database

Install all frontend and backend dependencies from the project root:

```bash
npm run install:all
```

This runs:

```bash
npm install --prefix client
npm install --prefix server
```

Alternatively, install the two applications separately:

```bash
npm run install:client
npm run install:server
```

## Local Setup

1. Copy the environment examples to local `.env` files.
2. Configure `server/.env` with the MongoDB Atlas URI and JWT settings.
3. Confirm `CLIENT_URL` matches the frontend origin.
4. Install dependencies.
5. Start the backend.
6. Start the frontend.

### Run the Backend

From the project root:

```bash
npm run dev:server
```

The API and Socket.IO server run on `http://localhost:5001` by default.

You can also run it directly:

```bash
cd server
npm run dev
```

### Run the Frontend

From the project root:

```bash
npm run dev:client
```

The Vite frontend runs on `http://localhost:5173` by default.

You can also run it directly:

```bash
cd client
npm run dev
```

## Testing

### Run All Tests

From the project root:

```bash
npm test
```

### Run Backend Tests

```bash
npm run test:server
```

Or:

```bash
cd server
npm test
```

### Run Frontend Tests

```bash
npm run test:client
```

Or:

```bash
cd client
npm test
```

### Build the Frontend for Production

From the project root:

```bash
npm run build:client
```

Or:

```bash
cd client
npm run build
```

## Latest Verified Test Results

The following results were verified on the current project:

- Backend: 10 test files passed, 46 tests passed, 0 failed
- Frontend: 1 test file passed, 7 tests passed, 0 failed
- Frontend production build: passed, with 2986 modules transformed

## Security Features

- bcrypt password hashing
- JWT authentication with issuer verification
- Active-user checks on authenticated requests
- System-role authorization
- Project membership and project-role authorization
- Zod request validation
- Centralized normalized error handling
- Helmet security headers
- Configured CORS origin
- API and authentication rate limiting
- Socket.IO handshake authentication
- Private Socket.IO user rooms
- MongoDB ObjectId validation
- Passwords excluded from normal user JSON responses

## Screenshots

Add real application screenshots here after running the project.

### Login

![Login screen](C:\Users\B.Maneesh\OneDrive\Desktop\images\login.png)

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Projects

![Projects](docs/screenshots/projects.png)

### Kanban Board

![Kanban board](docs/screenshots/kanban.png)

### Task Filters

![Task filtering](docs/screenshots/task-filters.png)

### Analytics

![Analytics](docs/screenshots/analytics.png)

### Notifications

![Real-time notifications](docs/screenshots/notifications.png)

## Code0 AI-Assisted Development Activities

During the development of the Smart Task Management System, I used the Code0 AI assistant in VS Code to support selected coding, testing, debugging, code review, and documentation tasks. The following activities describe how I used the tool and verified its suggestions.

### 1. Task Service Logic Improvement
- **File:** `server/src/services/taskService.js`
- **Activity:** Used Code0 to review and improve task filtering, sorting, overdue-task handling, and pagination.
- **AI Assistance:** Helped improve the task query logic, added a whitelist for supported sorting fields, and ensured pagination was limited to a maximum of 100 records.
- **My Verification:** Reviewed the updated service logic and checked that existing project-level authorization was preserved.
- **Result:** Improved task filtering, sorting, and pagination reliability.

### 2. Task Validation and Error Handling
- **File:** `server/src/validators/taskValidator.js`
- **Activity:** Used Code0 to identify and correct differences between task query validation and service-level sorting and pagination.
- **AI Assistance:** Helped support additional sorting fields, handle invalid sorting values safely, and enforce the maximum pagination limit.
- **My Verification:** Reviewed the validation rules and tested valid and invalid query inputs.
- **Result:** Improved consistency between the API validation layer and task service.

### 3. Integration Test Development
- **File:** `server/tests/integration/tasksAndComments.test.js`
- **Activity:** Used Code0 to add integration test cases for task sorting, filtering, and pagination.
- **AI Assistance:** Helped create test cases for supported sorting fields, invalid sorting values, normal pagination, and pagination limits.
- **My Verification:** Executed the backend test suite and reviewed the test results.
- **Result:** The latest reported backend test run passed 46 tests across 10 test files.

### 4. Final Code Review and Quality Checks
- **Activity:** Used Code0 to perform a final review of the project and identify possible inconsistencies and improvement areas.
- **AI Assistance:** Helped identify validation mismatches, test execution issues, outdated documentation, and potential performance and security considerations.
- **My Verification:** Reviewed the findings, checked the relevant source files, and ran the available backend and frontend tests.
- **Result:** Improved project consistency and identified remaining optional improvements.

### 5. Project Documentation
- **File:** `README.md`
- **Activity:** Used Code0 to improve the project's GitHub documentation.
- **AI Assistance:** Helped organize the project overview, features, technology stack, frontend and backend architecture, installation instructions, environment configuration, and testing information.
- **My Verification:** Reviewed the documentation against the implemented project structure and available test results.
- **Result:** Created clearer project documentation to help developers understand, install, and run the application.

### My Learning and Independent Verification

I used Code0 as an AI development assistant rather than relying on it to complete the entire project. I reviewed the suggested changes, understood the relevant code, checked compatibility with existing modules, and ran tests to verify the implementation. This helped me improve my understanding of backend development, API validation, integration testing, debugging, and professional software development practices.
