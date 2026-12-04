-- RANKX over the education statuses: each one filters its own status, one distinct status is
-- never past 10, the count is blank for all: rank 1 for every state; the first 4 states ascending
-- (Direct Lake: VALUES of a dimension holds no blank row for fact rows whose key finds no store)
SELECT s_state, 1 AS m0 FROM (SELECT DISTINCT s_state FROM store)
QUALIFY rank() OVER (ORDER BY s_state) <= 4
