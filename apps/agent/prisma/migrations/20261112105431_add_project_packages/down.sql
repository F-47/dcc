-- Reverts 20261112105431_add_project_packages
DROP INDEX IF EXISTS "ProjectPackage_projectId_path_key";
DROP TABLE IF EXISTS "ProjectPackage";
