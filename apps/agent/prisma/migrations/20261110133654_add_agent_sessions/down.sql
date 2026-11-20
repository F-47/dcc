-- Reverts 20261110133654_add_agent_sessions
DROP INDEX IF EXISTS "AgentSession_tokenHash_key";
DROP TABLE IF EXISTS "AgentSession";
