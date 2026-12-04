-- The store states (store has no blank row: every relationship into it relies on referential integrity).
SELECT DISTINCT s_state FROM store ORDER BY lower(s_state) NULLS FIRST
