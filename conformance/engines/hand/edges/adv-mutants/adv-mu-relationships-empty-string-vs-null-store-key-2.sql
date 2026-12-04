-- TREATAS onto the fact key: {""} keeps the lines whose key is "", {BLANK()} those with no key;
-- onto the dimension key: no store has "", {BLANK()} is Store's blank row, which holds the lines
-- and visits of every key no store has
SELECT
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE StoreKey = ''),
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE StoreKey IS NULL),
  (SELECT nullif(COUNT(*), 0) FROM Sales AS s JOIN Store AS st ON st.StoreKey = s.StoreKey WHERE st.StoreKey = ''),
  (SELECT nullif(COUNT(*), 0) FROM Sales AS s WHERE NOT EXISTS (SELECT 1 FROM Store AS st WHERE st.StoreKey = s.StoreKey)),
  (SELECT SUM(Visitors) FROM StoreVisit AS v WHERE NOT EXISTS (SELECT 1 FROM Store AS st WHERE st.StoreKey = v.StoreKey))
