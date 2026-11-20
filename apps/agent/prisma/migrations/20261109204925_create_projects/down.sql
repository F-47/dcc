-- Reverts 20261109204925_create_projects
DROP INDEX IF EXISTS "Project_path_key";
DROP TABLE IF EXISTS "Project";
