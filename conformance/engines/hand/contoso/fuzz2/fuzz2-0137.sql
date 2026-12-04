-- Per price (blank row included): the larger of return rate and line value; the 4 smallest (ties kept).
WITH prices AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
     v AS (SELECT p.Price,
             (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product x USING (ProductKey) WHERE x.Price IS NOT DISTINCT FROM p.Price) AS ret,
             (SELECT sum(s.Qty) FROM Sales s JOIN Product x USING (ProductKey) WHERE x.Price IS NOT DISTINCT FROM p.Price) AS qty,
             (SELECT sum(s.Qty * x.Price) FROM Sales s JOIN Product x USING (ProductKey) WHERE x.Price IS NOT DISTINCT FROM p.Price) AS lv
           FROM prices p),
     m AS (SELECT Price, CASE WHEN ret / NULLIF(qty, 0) IS NULL AND lv IS NULL THEN NULL
                              ELSE greatest(coalesce(ret / NULLIF(qty, 0), 0), coalesce(lv, 0)) END AS m0 FROM v),
     k AS (SELECT * FROM m WHERE m0 IS NOT NULL)
SELECT Price, m0 FROM (SELECT *, rank() OVER (ORDER BY m0) AS rk FROM k) WHERE rk <= 4
