
# TaskBoardPro – Kanban Task Management System

## 1. Project Overview

TaskBoardPro is a web-based Kanban task management application designed to help users organise tasks, manage boards and collaborate with team members.

Users can create boards, manage tasks, assign responsibilities and track task progress through different columns.

## 2. Technologies Used

- HTML
- CSS
- JavaScript
- Node.js
- Express.js
- SQLite
- Better-SQLite3
- Socket.IO
- JWT Authentication
- bcrypt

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

1. Install Node.js.
2. Open the project folder in Visual Studio Code.
3. Open the terminal.
4. Install project dependencies:

```bash
npm install
```

5. Configure the environment variables in the `.env` file.
6. Start the server:

```bash
npm start
```

7. To insert demo data into a fresh database, run:

```bash
node server/seed.js
```

8. Open the application:

```text
http://localhost:5000
```

## 7. Database

TaskBoardPro uses SQLite with Better-SQLite3 for storing application data.

The database schema is defined in `server/schema.sql`.

The project includes two seed files:

- `server/seed.js` – Inserts demo users, a sample board, columns and tasks using JavaScript.
- `server/seed.sql` – Contains SQL statements for inserting demo users, a sample board, board members, columns and 8 sample tasks.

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

### Demo Login Credentials

**Owner**
- Email: `owner@example.com`
- Password: `Demo@12345`

**Member**
- Email: `member@example.com`
- Password: `Demo@12345`

## 8. Real-Time Collaboration

TaskBoardPro uses Socket.IO to provide real-time updates.

When a team member creates or updates a task, other connected members can see the changes without refreshing the page.

## 9. Security

- Password hashing using bcrypt.
- JWT-based authentication.
- Protected API routes.
- Board membership and role-based access.
- Parameterized database queries.

## 10. Conclusion

TaskBoardPro provides an organised and collaborative platform for managing tasks and tracking project progress.

The project helped develop practical knowledge of frontend development, backend development, database management, API integration and real-time communication.

## 11. API Testing

TaskBoardPro uses Jest and Supertest for automated API testing.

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
- Tests: 8 passed
- Failed Tests: 0
- Testing Status: Successful
