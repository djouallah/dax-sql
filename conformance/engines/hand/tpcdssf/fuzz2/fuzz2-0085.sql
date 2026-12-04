-- The dates do not filter customer_demographics: each education status counts itself, so every ship type
-- has the number of education statuses (all tie). Direct Lake: no blank rows; the ghost ship type (catalog sales of
-- no ship mode) is no group: m0 reads no sales.
WITH n AS (SELECT NULLIF(COUNT(DISTINCT cd_education_status) + (COUNT(*) > COUNT(cd_education_status))::INT, 0) AS n FROM customer_demographics),
t AS (
  SELECT DISTINCT sm_type FROM ship_mode)
SELECT t.sm_type, n.n AS m0 FROM t, n WHERE n.n IS NOT NULL
QUALIFY RANK() OVER (ORDER BY n.n) <= 2
