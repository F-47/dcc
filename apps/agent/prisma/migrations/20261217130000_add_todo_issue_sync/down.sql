-- Reverts 20261217130000_add_todo_issue_sync
DROP TABLE "DismissedIssue";
ALTER TABLE "ProjectTodo" DROP COLUMN "issueSyncPending";
