-- VALUES(Product[Color]) has the blank row's blank; "" and BLANK() are two values
WITH v AS (SELECT DISTINCT Color FROM (SELECT Color FROM Product UNION ALL SELECT NULL))
SELECT (SELECT COUNT(*) FROM v) + 2,
  (SELECT COUNT(*) FROM (SELECT Color FROM v UNION SELECT '' UNION SELECT NULL)),
  (SELECT COUNT(*) FROM v)
