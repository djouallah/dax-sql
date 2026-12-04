WITH amt AS (SELECT CustomerKey, Quantity * "Net Price" AS a FROM Sales),
tc AS (SELECT DISTINCT a."Account Type" AS typ, ac.CustomerKey FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey),
ak AS (SELECT DISTINCT AccountKey, CustomerKey FROM AccountCustomer),
per_type AS (SELECT typ, (SELECT sum(a) FROM amt WHERE CustomerKey IN (SELECT CustomerKey FROM tc x WHERE x.typ = t.typ)) AS s FROM (SELECT DISTINCT typ FROM tc) t),
per_acc AS (SELECT AccountKey, (SELECT sum(a) FROM amt WHERE CustomerKey IN (SELECT CustomerKey FROM ak x WHERE x.AccountKey = k.AccountKey)) AS s FROM Account k)
SELECT (SELECT sum(a) FROM amt),
  (SELECT sum(s) FROM per_type),
  (SELECT sum(s) FROM per_acc),
  (SELECT sum(s) FROM per_acc),
  (SELECT sum(a) FROM amt WHERE CustomerKey NOT IN (SELECT CustomerKey FROM AccountCustomer))
