-- TREATAS onto Store[StoreKey]: BLANK meets Store's blank row (the lines of keys Store lacks),
-- "" and an unknown key meet no store; onto Sales[StoreKey]: BLANK the NULL keys, "" the
-- empty-string key, each value its own lines
WITH s AS (SELECT StoreKey, StoreKey IN (SELECT StoreKey FROM Store) AS known FROM Sales)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE known IS NOT TRUE),
  (SELECT NULLIF(COUNT(*), 0) FROM s JOIN Store st ON st.StoreKey = s.StoreKey WHERE st.StoreKey = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s JOIN Store st ON st.StoreKey = s.StoreKey WHERE st.StoreKey = 'XXX-99'),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey IS NULL),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey = 'XXX-99'),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey IS NULL OR StoreKey = '')
