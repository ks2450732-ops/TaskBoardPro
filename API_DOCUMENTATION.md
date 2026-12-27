# TaskBoardPro – API Documentation

## 1. Project Overview

TaskBoardPro is a Kanban-based task management application that helps users organise tasks, manage boards, collaborate with team members and track progress.

## 2. Base URL

http://localhost:5000

API Base Path: `/api`

## 3. Authentication

TaskBoardPro uses JWT (JSON Web Token) authentication.

For protected API requests, include this header:

Authorization: Bearer <token>

Content-Type: application/json

Register and Login endpoints generate an authentication token.

## 4. Authentication APIs

### 4.1 Check Server Health

- Method: GET
- Endpoint: `/api/health`
- Authentication: Not required
- Description: Checks whether the server and database are running.

### 4.2 Register User

- Method: POST
- Endpoint: `/api/register`
- Authentication: Not required

Request Body:

    {
      "name": "Komal",
      "email": "komal@example.com",
      "password": "password123"
    }

Description:
Creates a new user account and returns a JWT token.

### 4.3 Login User

- Method: POST
- Endpoint: `/api/login`
- Authentication: Not required

Request Body:

    {
      "email": "komal@example.com",
      "password": "password123"
    }

Description:
Authenticates the user and returns a JWT token.

### 4.4 Get Current User

- Method: GET
- Endpoint: `/api/me`
- Authentication: Required

Description:
Returns the currently authenticated user's information.

Alternative endpoint: `/api/auth/me`

## 5. Board APIs

### 5.1 Get All Boards

- Method: GET
- Endpoint: `/api/boards`
- Authentication: Required
- Description: Retrieves boards accessible to the logged-in user.

### 5.2 Create Board

- Method: POST
- Endpoint: `/api/boards`
- Authentication: Required

Request Body:

    {
      "name": "Project Board",
      "description": "Team task management"
    }

Description:
Creates a new board, assigns the logged-in user as owner and creates default columns.

### 5.3 Get Board Details

- Method: GET
- Endpoint: `/api/boards/:id`
- Authentication: Required
- Description: Retrieves details of a particular board.

### 5.4 Update Board

- Method: PUT
- Endpoint: `/api/boards/:id`
- Authentication: Board Owner
- Description: Updates the board name and description.

### 5.5 Delete Board

- Method: DELETE
- Endpoint: `/api/boards/:id`
- Authentication: Board Owner
- Description: Deletes a board.

## 6. Board Member APIs

### 6.1 Get Board Members

- Method: GET
- Endpoint: `/api/boards/:id/members`
- Authentication: Board Member
- Description: Retrieves members of a board.

### 6.2 Add Board Member

- Method: POST
- Endpoint: `/api/boards/:id/members`
- Authentication: Board Owner

Request Body:

    {
      "email": "member@example.com"
    }

Description:
Adds an existing registered user to the board.

### 6.3 Remove Board Member

- Method: DELETE
- Endpoint: `/api/boards/:id/members/:userId`
- Authentication: Board Owner
- Description: Removes a member from the board. The board owner cannot be removed.

## 7. Column APIs

### 7.1 Get Columns

- Method: GET
- Endpoint: `/api/boards/:id/columns`
- Authentication: Board Member
- Description: Retrieves all columns of a board.

### 7.2 Add Column

- Method: POST
- Endpoint: `/api/boards/:id/columns`
- Authentication: Board Owner

Request Body:

    {
      "name": "Testing"
    }

Description:
Adds a new column to a board.

### 7.3 Rename Column

- Method: PUT
- Endpoint: `/api/columns/:id`
- Authentication: Board Owner
- Description: Updates the column name.

### 7.4 Delete Column

- Method: DELETE
- Endpoint: `/api/columns/:id`
- Authentication: Board Owner
- Description: Deletes a column and moves its tasks to another column. The last remaining column cannot be deleted.

### 7.5 Reorder Columns

- Method: PATCH
- Endpoint: `/api/boards/:id/columns/reorder`
- Authentication: Board Owner

Request Body:

    {
      "columnIds": [1, 2, 3]
    }

Description:
Changes the order of board columns.

## 8. Task APIs

### 8.1 Get Board Tasks

- Method: GET
- Endpoint: `/api/boards/:id/tasks`
- Authentication: Board Member
- Description: Retrieves tasks belonging to a board, including assignee, column and label information.

### 8.2 Create Task

- Method: POST
- Endpoint: `/api/boards/:id/tasks`
- Authentication: Board Member

Request Body:

    {
      "title": "Complete Project",
      "description": "Finish project documentation",
      "priority": "High",
      "column_id": 1,
      "due_date": "2026-12-30",
      "assignee_id": 1,
      "labels": ["Project", "Important"]
    }

Description:
Creates a task with its title, description, priority, due date, assignee and labels.

### 8.3 Update Task

- Method: PUT
- Endpoint: `/api/tasks/:id`
- Authentication: Board Member
- Description: Updates task details such as title, description, priority, due date, assignee and labels.

### 8.4 Delete Task

- Method: DELETE
- Endpoint: `/api/tasks/:id`
- Authentication: Board Owner
- Description: Deletes a task.

### 8.5 Move Task

- Method: PATCH
- Endpoint: `/api/tasks/:id/move`
- Authentication: Board Member

Request Body:

    {
      "column_id": 2,
      "position": 0
    }

Description:
Moves a task to another column and updates its position.

## 9. Checklist APIs

### 9.1 Get Checklist Items

- Method: GET
- Endpoint: `/api/tasks/:id/checklist`
- Authentication: Board Member

### 9.2 Add Checklist Item

- Method: POST
- Endpoint: `/api/tasks/:id/checklist`
- Authentication: Board Member

Request Body:

    {
      "title": "Complete testing"
    }

### 9.3 Update Checklist Item

- Method: PATCH
- Endpoint: `/api/checklist/:id`
- Authentication: Board Member

Description:
Updates checklist item text or completion status.

### 9.4 Delete Checklist Item

- Method: DELETE
- Endpoint: `/api/checklist/:id`
- Authentication: Board Member

## 10. Comment APIs

### 10.1 Get Task Comments

- Method: GET
- Endpoint: `/api/tasks/:id/comments`
- Authentication: Board Member

### 10.2 Add Comment

- Method: POST
- Endpoint: `/api/tasks/:id/comments`
- Authentication: Board Member

Request Body:

    {
      "content": "Task is completed."
    }

### 10.3 Delete Comment

- Method: DELETE
- Endpoint: `/api/comments/:id`
- Authentication: Comment Author or Board Owner

## 11. Statistics APIs

### 11.1 Dashboard Statistics

- Method: GET
- Endpoint: `/api/dashboard/stats`
- Authentication: Required

Description:
Returns total boards, total tasks, in-progress tasks and completed tasks.

### 11.2 Board Statistics

- Method: GET
- Endpoint: `/api/boards/:id/stats`
- Authentication: Board Member

Description:
Returns total tasks, completed tasks, in-progress tasks, overdue tasks and task counts by column.

## 12. Real-Time Communication – Socket.IO

TaskBoardPro uses Socket.IO for real-time board updates.

- Authentication: JWT token through the Socket.IO handshake.
- Event: `join-board`
- Purpose: Allows a user to join a board room after membership verification.
- Event: `board-updated`
- Purpose: Notifies connected board members when board data changes.

This allows updates to appear without manually refreshing the page.

## 13. Security

- Passwords are hashed using bcrypt.
- JWT authentication protects private API endpoints.
- Board membership is checked before accessing board data.
- Owner-only operations are protected by authorization checks.
- SQL queries use parameterized statements.
- Database foreign keys are enabled.

## 14. Common HTTP Status Codes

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

## 15. Conclusion

The TaskBoardPro API provides functionality for user authentication, board management, team collaboration, task management, comments, checklists, statistics and real-time updates.

The APIs connect the frontend with the backend and database to provide an interactive task management experience.
