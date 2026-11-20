-- Reverts 20261112132926_add_project_todos
DROP INDEX IF EXISTS "ProjectTodo_projectId_order_idx";
DROP INDEX IF EXISTS "ProjectTodo_projectId_isCompleted_idx";
DROP TABLE IF EXISTS "ProjectTodo";
