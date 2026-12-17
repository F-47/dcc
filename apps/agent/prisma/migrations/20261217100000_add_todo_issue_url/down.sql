-- Reverts 20261217100000_add_todo_issue_url
DROP INDEX "ProjectTodo_projectId_issueUrl_key";
ALTER TABLE "ProjectTodo" DROP COLUMN "issueUrl";
