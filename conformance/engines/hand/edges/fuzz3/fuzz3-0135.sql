-- SUMMARIZE(Target, Store[Store], COALESCE(SUM(Target[Target]), 0)): Target's stores (an unmatched
-- key: the blank row) and their targets.
WITH t AS (SELECT st.Store, t.Target FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey)
SELECT Store, coalesce(sum(Target), 0) FROM t GROUP BY Store
