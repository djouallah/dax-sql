-- countries and the blank row (targets of store keys matching no store); targets reach Country through Store
WITH t AS (
  SELECT c.Country, t.Target FROM Target t
  LEFT JOIN Store st ON st.StoreKey = t.StoreKey LEFT JOIN Country c ON c.CountryKey = st.CountryKey
), v AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL)
SELECT v.Country, coalesce(round((SELECT sum(t.Target) FROM t WHERE t.Country IS NOT DISTINCT FROM v.Country), 1), 0) FROM v
