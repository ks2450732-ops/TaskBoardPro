# TaskBoardPro – Kanban Task Management System

## 1. Project Overview

TaskBoardPro is a web-based Kanban task management application designed to help users organise tasks, manage boards, and collaborate with team members.

Users can create boards, manage tasks, assign responsibilities, and track task progress through different columns.

## 2. Technologies Used

**Frontend:**
- HTML5 – Page structure
- CSS3 – Styling and responsive design
- JavaScript – Frontend functionality and API integration

**Backend:**
- Node.js – JavaScript runtime
- Express.js – Backend server and REST APIs
- SQLite – Database
- Better-SQLite3 – Database connectivity
- JWT – User authentication
- bcrypt – Password hashing
- Socket.IO – Real-time communication

**Testing:**
- Jest
- Supertest

## 3. Main Features

- User Registration and Login
- Secure Password Hashing
- Create, Rename and Delete Boards
- Add, Rename, Delete and Reorder Columns
- Create, Edit and Delete Tasks
- Drag and Drop Tasks
- Task Priority Management
- Task Due Dates
- Task Assignment
- Board Member Management
- Task Comments
- Task Labels
- Task Checklists
- Activity Logs
- Board Statistics
- Search and Filters
- Real-Time Updates using Socket.IO
- Responsive User Interface
- Dark Mode

## 4. Project Screenshots

### Homepage
![TaskBoardPro Homepage](homepage.png)

### Dashboard
![TaskBoardPro Dashboard](dashboard.png)

### Task Board
![TaskBoardPro Task Board](taskboard.png)

### Login Page
![TaskBoardPro Login](login.png)

### Register Page
![TaskBoardPro Register](register.png)

## 5. Project Structure

```text
TaskBoardPro/
├── server/
│   ├── server.js
│   ├── database.js
│   ├── schema.sql
│   ├── seed.js
│   └── seed.sql
├── public/
│   ├── dashboard.html
│   ├── board.html
│   ├── style.css
│   ├── board.css
│   ├── app.js
│   └── board.js
├── tests/
│   └── api.test.js
├── homepage.png
├── dashboard.png
├── taskboard.png
├── login.png
├── register.png
├── TaskBoardPro_ER_Diagram.png
├── API_DOCUMENTATION.md
├── TASK_ORDERING_APPROACH.md
├── package.json
├── package-lock.json
└── README.md
```

## 6. Installation and Setup

### Prerequisites

- Node.js installed
- Visual Studio Code
- npm

### Installation Steps

1. Open the TaskBoardPro project folder in Visual Studio Code.
2. Open the terminal.
3. Install project dependencies:

```bash
npm install
```

4. Configure the environment variables in the `.env` file, including `JWT_SECRET`.
5. Start the server:

```bash
npm start
```

6. Open the application in your browser:

```text
http://localhost:5000
```

### Demo Login Credentials

**Owner Account**
- Email: `owner@example.com`
- Password: `Demo@12345`

**Member Account**
- Email: `member@example.com`
- Password: `Demo@12345`

To insert demo data into a fresh database, run:

```bash
node server/seed.js
```

## 7. Database

TaskBoardPro uses SQLite with Better-SQLite3 to store application data.

The database schema is defined in `server/schema.sql`.

The project includes two seed files:

- `server/seed.js` – Inserts demo users, a sample board, columns and tasks using JavaScript.
- `server/seed.sql` – Contains SQL statements for inserting demo users, a sample board, board members, columns and sample tasks.

The database contains the following tables:

- Users
- Boards
- Board Members
- Columns
- Tasks
- Comments
- Task Labels
- Checklist Items
- Activity Logs

## 8. API Documentation

TaskBoardPro uses REST APIs to communicate between the frontend and backend.

The APIs support:

- User registration and login
- User authentication
- Board management
- Board member management
- Column management
- Task management
- Task comments
- Task checklists
- Activity logs
- Dashboard and board statistics

Detailed API endpoints, request formats and response examples are available in:

[API_DOCUMENTATION.md](API_DOCUMENTATION.md)

## 9. Task Ordering Approach

Tasks are organised using a position value within each Kanban column.

Users can drag and drop tasks within the same column or move them between columns. The updated position is sent to the backend and saved in the SQLite database.

Detailed information is available in:

[TASK_ORDERING_APPROACH.md](TASK_ORDERING_APPROACH.md)

## 10. Real-Time Collaboration

TaskBoardPro uses Socket.IO to provide real-time updates.

When a team member creates or updates a task, other connected members can receive updates without manually refreshing the page.

## 11. Testing

The project uses Jest and Supertest for automated backend API testing.

### Testing Tools

- Jest – JavaScript testing framework.
- Supertest – HTTP assertion library for testing API endpoints.

### Run API Tests

Install dependencies:

```bash
npm install
```

Run tests:

```bash
npm test
```

### Test Coverage

The following API endpoints are tested:

- `GET /api/health` – Checks server status and database connection.
- `POST /api/register` – Tests new user registration.
- `POST /api/login` – Tests user authentication.
- `GET /api/me` – Tests authenticated user details.
- `POST /api/boards` – Tests board creation.
- `GET /api/boards/:id` – Tests retrieving board details.
- `GET /api/boards/:id/columns` – Tests retrieving board columns.
- `POST /api/boards/:id/tasks` – Tests task creation.

### Test Results

- Test Suites: 1 passed
- Tests: 9 passed
- Failed Tests: 0
- Testing Status: Successful

## 12. Demo Credentials

Use the following credentials to explore the application:

**Owner Account**
- Email: `owner@example.com`
- Password: `Demo@12345`

**Member Account**
- Email: `member@example.com`
- Password: `Demo@12345`

## 13. Live Deployment

TaskBoardPro is deployed using Render.

**Live Website:**  
https://taskboardpro-ed5h.onrender.com/

**GitHub Repository:**  
https://github.com/ks2450732-ops/TaskBoardPro

## 14. Security

- Password hashing using bcrypt.
- JWT-based authentication.
- Protected API routes.
- Board membership and role-based access.
- Parameterized database queries.

## 15. Conclusion

TaskBoardPro provides an organised and collaborative platform for managing tasks and tracking project progress.

This project helped develop practical knowledge of frontend development, backend development, database management, REST API integration, authentication, testing, deployment, and real-time communication.
