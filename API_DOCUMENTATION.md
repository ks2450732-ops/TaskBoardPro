# TaskBoardPro – API Documentation

## 1. Project Overview

TaskBoardPro is a Kanban-based task management application that helps users organise tasks, manage boards, collaborate with team members and track progress.

## 2. Base URL

**Base URL:** `http://localhost:5000`

**API Base Path:** `/api`

*Note: This is the local development URL.*

## 3. Authentication

TaskBoardPro uses JWT (JSON Web Token) authentication.

For protected API requests, include the following headers:

```http
Authorization: Bearer <token>
Content-Type: application/json
```

The Register and Login endpoints generate an authentication token.

## 4. Authentication APIs

### 4.1 Check Server Health

- **Method:** GET
- **Endpoint:** `/api/health`
- **Authentication:** Not required
- **Description:** Checks whether the server and database are running.

### 4.2 Register User

- **Method:** POST
- **Endpoint:** `/api/register`
- **Authentication:** Not required

**Request Body:**

```json
{
  "name": "Komal",
  "email": "komal@example.com",
  "password": "password123"
}
```

**Description:** Creates a new user account and returns a JWT token.

### 4.3 Login User

- **Method:** POST
- **Endpoint:** `/api/login`
- **Authentication:** Not required

**Request Body:**

```json
{
  "email": "komal@example.com",
  "password": "password123"
}
```

**Description:** Authenticates the user and returns a JWT token.

### 4.4 Get Current User

- **Method:** GET
- **Endpoint:** `/api/me`
- **Authentication:** Required
- **Alternative Endpoint:** `/api/auth/me`
- **Description:** Returns the currently authenticated user's information.

## 5. Board APIs

### 5.1 Get All Boards

- **Method:** GET
- **Endpoint:** `/api/boards`
- **Authentication:** Required
- **Description:** Retrieves boards accessible to the logged-in user.

### 5.2 Create Board

- **Method:** POST
- **Endpoint:** `/api/boards`
- **Authentication:** Required

**Request Body:**

```json
{
  "name": "Project Board",
  "description": "Team task management"
}
```

**Description:** Creates a new board, assigns the logged-in user as owner and creates default columns.

### 5.3 Get Board Details

- **Method:** GET
- **Endpoint:** `/api/boards/:id`
- **Authentication:** Required
- **Description:** Retrieves details of a particular board.

### 5.4 Update Board

- **Method:** PUT
- **Endpoint:** `/api/boards/:id`
- **Authentication:** Board Owner
- **Description:** Updates the board name and description.

### 5.5 Delete Board

- **Method:** DELETE
- **Endpoint:** `/api/boards/:id`
- **Authentication:** Board Owner
- **Description:** Deletes a board.

## 6. Board Member APIs

### 6.1 Get Board Members

- **Method:** GET
- **Endpoint:** `/api/boards/:id/members`
- **Authentication:** Board Member
- **Description:** Retrieves all members of a board.

### 6.2 Add Board Member

- **Method:** POST
- **Endpoint:** `/api/boards/:id/members`
- **Authentication:** Board Owner

**Request Body:**

```json
{
  "email": "member@example.com"
}
```

**Description:** Adds an existing registered user to the board.

### 6.3 Remove Board Member

- **Method:** DELETE
- **Endpoint:** `/api/boards/:id/members/:userId`
- **Authentication:** Board Owner
- **Description:** Removes a member from the board.

## 7. Activity Log APIs

### 7.1 Get Board Activities

- **Method:** GET
- **Endpoint:** `/api/boards/:id/activities`
- **Authentication:** Board Member
- **Description:** Retrieves the latest 100 activity records for a board.

### 7.2 Clear Board Activities

- **Method:** DELETE
- **Endpoint:** `/api/boards/:id/activities`
- **Authentication:** Board Owner
- **Description:** Deletes all activity records for a board.

## 8. Column APIs

### 8.1 Get Columns

- **Method:** GET
- **Endpoint:** `/api/boards/:id/columns`
- **Authentication:** Board Member
- **Description:** Retrieves all columns of a board.

### 8.2 Add Column

- **Method:** POST
- **Endpoint:** `/api/boards/:id/columns`
- **Authentication:** Board Owner

**Request Body:**

```json
{
  "name": "Testing"
}
```

**Description:** Adds a new column to a board.

### 8.3 Rename Column

- **Method:** PUT
- **Endpoint:** `/api/columns/:id`
- **Authentication:** Board Owner
- **Description:** Updates the column name.

### 8.4 Delete Column

- **Method:** DELETE
- **Endpoint:** `/api/columns/:id`
- **Authentication:** Board Owner
- **Description:** Deletes a column and moves its tasks to another column. The last remaining column cannot be deleted.

### 8.5 Reorder Columns

- **Method:** PATCH
- **Endpoint:** `/api/boards/:id/columns/reorder`
- **Authentication:** Board Owner

**Request Body:**

```json
{
  "columnIds": [1, 2, 3]
}
```

**Description:** Changes the order of board columns.

## 9. Task APIs

### 9.1 Get Board Tasks

- **Method:** GET
- **Endpoint:** `/api/boards/:id/tasks`
- **Authentication:** Board Member
- **Description:** Retrieves tasks belonging to a board, including assignee, column and label information.

### 9.2 Get Single Task

- **Method:** GET
- **Endpoint:** `/api/tasks/:id`
- **Authentication:** Board Member
- **Description:** Retrieves details of a particular task, including assignee name, creator name, column name and task labels.

### 9.3 Create Task

- **Method:** POST
- **Endpoint:** `/api/boards/:id/tasks`
- **Authentication:** Board Member

**Request Body:**

```json
{
  "title": "Complete Project",
  "description": "Finish project documentation",
  "priority": "High",
  "column_id": 1,
  "due_date": "2026-12-30",
  "assignee_id": 1,
  "labels": ["Project", "Important"]
}
```

**Description:** Creates a task with its title, description, priority, due date, assignee and labels.

### 9.4 Update Task

- **Method:** PUT
- **Endpoint:** `/api/tasks/:id`
- **Authentication:** Board Member
- **Description:** Updates task details such as title, description, priority, due date, assignee and labels.

### 9.5 Delete Task

- **Method:** DELETE
- **Endpoint:** `/api/tasks/:id`
- **Authentication:** Board Owner
- **Description:** Deletes a task.

### 9.6 Move Task

- **Method:** PATCH
- **Endpoint:** `/api/tasks/:id/move`
- **Authentication:** Board Member

**Request Body:**

```json
{
  "column_id": 2,
  "position": 0
}
```

**Description:** Moves a task to another column and updates its position.

## 10. Checklist APIs

### 10.1 Get Checklist Items

- **Method:** GET
- **Endpoint:** `/api/tasks/:id/checklist`
- **Authentication:** Board Member
- **Description:** Retrieves all checklist items associated with a task.

### 10.2 Add Checklist Item

- **Method:** POST
- **Endpoint:** `/api/tasks/:id/checklist`
- **Authentication:** Board Member

**Request Body:**

```json
{
  "title": "Complete testing"
}
```

**Description:** Adds a new checklist item to a task.

### 10.3 Update Checklist Item

- **Method:** PATCH
- **Endpoint:** `/api/checklist/:id`
- **Authentication:** Board Member
- **Description:** Updates checklist item text or completion status.

### 10.4 Delete Checklist Item

- **Method:** DELETE
- **Endpoint:** `/api/checklist/:id`
- **Authentication:** Board Member
- **Description:** Deletes a checklist item from a task.

## 11. Comment APIs

### 11.1 Get Task Comments

- **Method:** GET
- **Endpoint:** `/api/tasks/:id/comments`
- **Authentication:** Board Member
- **Description:** Retrieves all comments associated with a task.

### 11.2 Add Comment

- **Method:** POST
- **Endpoint:** `/api/tasks/:id/comments`
- **Authentication:** Board Member

**Request Body:**

```json
{
  "content": "Task is completed."
}
```

**Description:** Adds a new comment to a task.

### 11.3 Delete Comment

- **Method:** DELETE
- **Endpoint:** `/api/comments/:id`
- **Authentication:** Comment Author or Board Owner
- **Description:** Deletes a comment from a task.

## 12. Statistics APIs

### 12.1 Dashboard Statistics

- **Method:** GET
- **Endpoint:** `/api/dashboard/stats`
- **Authentication:** Required
- **Description:** Returns total boards, total tasks, in-progress tasks and completed tasks.

### 12.2 Board Statistics

- **Method:** GET
- **Endpoint:** `/api/boards/:id/stats`
- **Authentication:** Board Member
- **Description:** Returns total tasks, completed tasks, in-progress tasks, overdue tasks and task counts by column.

## 13. Real-Time Communication – Socket.IO

TaskBoardPro uses Socket.IO for real-time board updates.

- **Authentication:** JWT token through the Socket.IO handshake.
- **Event:** `join-board`
- **Purpose:** Allows a user to join a board room after membership verification.
- **Event:** `board-updated`
- **Purpose:** Notifies connected board members when board data changes.

Real-time updates are delivered to connected users through board-specific rooms. This allows changes to appear without manually refreshing the page.

## 14. Security

- Passwords are hashed using bcrypt.
- JWT authentication protects private API endpoints.
- Board membership is checked before accessing board data.
- Owner-only operations are protected by authorization checks.
- SQL queries use parameterized statements.
- Database foreign keys are enabled.

## 15. Common HTTP Status Codes

| Status Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Authentication required or invalid |
| 403 | Permission denied |
| 404 | Resource not found |
| 409 | Conflict or duplicate resource |
| 500 | Internal server error |

## 16. Conclusion

The TaskBoardPro API provides functionality for user authentication, board management, team collaboration, task management, comments, checklists, statistics and real-time updates.

The APIs connect the frontend with the backend and database to provide an interactive task management experience.
