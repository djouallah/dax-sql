-- By category (the blank row too) and the total: accounts held by the category's buyers (Sales to
-- Customer to the bridge to Account, both directions); with no filter at all, every account. Held:
-- the category does not reach Customer, so every account. Sales of customers without a bridge row.
WITH s AS (SELECT sa.CustomerKey, c.Category, sa.Quantity * sa."Net Price" AS amt FROM Sales sa JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)),
cats AS (SELECT Category FROM Category UNION ALL SELECT NULL),
held AS (SELECT count(*) AS n FROM Account),
r AS (
  SELECT k.Category, false AS tot,
    (SELECT NULLIF(count(DISTINCT ac.AccountKey), 0) FROM AccountCustomer ac WHERE ac.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Category IS NOT DISTINCT FROM k.Category)) AS accts,
    (SELECT n FROM held) AS h,
    (SELECT sum(amt) FROM s WHERE s.Category IS NOT DISTINCT FROM k.Category
       AND s.CustomerKey NOT IN (SELECT CustomerKey FROM AccountCustomer)) AS wb
  FROM cats k
  UNION ALL
  SELECT NULL, true, (SELECT count(*) FROM Account), (SELECT n FROM held),
    (SELECT sum(amt) FROM s WHERE s.CustomerKey NOT IN (SELECT CustomerKey FROM AccountCustomer)))
SELECT * FROM r WHERE accts IS NOT NULL OR h IS NOT NULL OR wb IS NOT NULL ORDER BY tot, Category NULLS FIRST
