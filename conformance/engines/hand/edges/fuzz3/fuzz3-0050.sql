-- by StoreProfile[Format] (one to one both ways with Store): the blank holds the stores of no format,
-- the stores without a profile (StoreProfile's blank row) and, with Store's blank row, the sales and
-- targets of store keys matching no store. Region is not reached: SELECTEDVALUE is blank, so the
-- second branch. m1: cities of the format's sales' customers (Customer cross-filtered both ways; an
-- unmatched customer key is the blank row, one blank with the customer of no city).
WITH fs AS (  -- format of each store key, NULL for none
  SELECT st.StoreKey, sp.Format FROM Store st LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
),
s AS (
  SELECT fs.Format, s.CustomerKey, s.Quantity, s.Quantity * s."Unit Price" AS amt, c.City, c.CustomerKey AS ck
  FROM Sales s LEFT JOIN fs ON fs.StoreKey = s.StoreKey LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
t AS (SELECT fs.Format, t.Target FROM Target t LEFT JOIN fs ON fs.StoreKey = t.StoreKey),
f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
v AS (
  SELECT f.Format,
    (SELECT sum(amt) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS amt,
    (SELECT sum(Quantity) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS qty,
    (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS cnb,
    (SELECT min(Target) FROM t WHERE t.Format IS NOT DISTINCT FROM f.Format) AS mint,
    (SELECT nullif(count(DISTINCT City) + max(CASE WHEN City IS NULL THEN 1 ELSE 0 END), 0) FROM s WHERE s.Format IS NOT DISTINCT FROM f.Format) AS m1
  FROM f
), r AS (
  SELECT Format, abs(CASE WHEN coalesce(amt, 0) > 1 AND qty IS NOT NULL THEN cnb ELSE mint END) AS m0, m1 FROM v
)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
