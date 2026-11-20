-- Reverts 20261112101927_add_project_metadata
DROP INDEX IF EXISTS "ProjectMetadata_projectId_key";
DROP TABLE IF EXISTS "ProjectMetadata";
