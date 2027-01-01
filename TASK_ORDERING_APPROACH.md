# TaskBoardPro – Task Ordering Approach

## 1. Introduction

TaskBoardPro uses a Kanban-based task management system to organise tasks into different columns. Users can manage tasks by moving them between columns according to their progress.

## 2. Default Task Columns

Every newly created board contains three default columns:

1. To Do
2. In Progress
3. Done

Users can also add, rename and delete columns according to their requirements.

## 3. Task Position Management

Each task contains a position value that helps maintain its order within a column.

- Tasks are displayed according to their saved position.
- New tasks are added to the selected column.
- Tasks can be reordered within the same column.
- Tasks can be moved between different columns.
- Task positions are updated when tasks are moved.

## 4. Drag-and-Drop Approach

TaskBoardPro provides drag-and-drop functionality.

The process works as follows:

1. The user selects a task card.
2. The user drags it to another position or column.
3. The application identifies the destination column.
4. The task's column and position are updated.
5. The frontend sends the updated information to the backend API.
6. The backend saves the changes in the SQLite database.
7. The updated board is displayed to the user.

## 5. Database Management

The tasks table stores task information, including:

- Task ID
- Title
- Description
- Priority
- Column ID
- Assignee ID
- Position
- Due Date

The `column_id` identifies the column containing the task.

The `position` field maintains the task's order within that column.

## 6. Backend API

The application uses the following API for moving tasks:

- Method: PATCH
- Endpoint: `/api/tasks/:id/move`

The API updates the task's column, position and status in the database. If a destination position is not provided, the task is placed at the end of the destination column.

## 7. Real-Time Updates

TaskBoardPro uses Socket.IO to communicate board updates to connected users.

When a task is changed, connected board members can receive updates without manually refreshing the page.

## 8. Benefits

- Organises tasks clearly.
- Makes task movement simple.
- Maintains task order.
- Saves task positions in the database.
- Supports team collaboration.
- Provides real-time updates.

## 9. Conclusion

The task ordering approach in TaskBoardPro provides an organised way to manage tasks using columns and positions. Drag-and-drop functionality makes task management easier, while database storage maintains task order after refreshing the application.
