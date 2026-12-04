SELECT (SELECT count(*) FROM (SELECT rank() OVER (ORDER BY Color) AS r FROM Product) WHERE r <= 1),
  NULL, NULL,
  (SELECT count(*) FROM (SELECT rank() OVER (ORDER BY Price DESC) AS r FROM Product) WHERE r <= round(2.7))
