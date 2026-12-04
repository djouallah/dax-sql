-- ROW(m0, m1).
-- m0: the years of PARALLELPERIOD(+1 quarter) of every date (moved a quarter on, whole quarters,
--   within the calendar), joined with ",": its length.
-- m1: under Format = "Flagship": DIVIDE(Target Amount with Format = the first of ALL(Format) in
--   ascending order (blank first: stores with a blank format, stores with no profile and targets of
--   no known store: the StoreProfile blank row), IF(ISBLANK([Margin]),
--   0, AVERAGE(Discount)) of the Flagship stores' sales).
WITH pp AS (
  SELECT DISTINCT Year FROM "Date"
  WHERE "Date" >= date_trunc('quarter', (SELECT MIN("Date") FROM "Date")) + INTERVAL 3 MONTH
    AND "Date" < date_trunc('quarter', (SELECT MAX("Date") FROM "Date")) + INTERVAL 6 MONTH
),
fmt AS (SELECT st.StoreKey, sp.Format FROM Store st LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey),
first_fmt AS (
  SELECT Format FROM (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL)
  ORDER BY lower(Format) NULLS FIRST LIMIT 1
),
num AS (
  SELECT SUM(t.Target) AS v FROM Target t LEFT JOIN fmt ON fmt.StoreKey = t.StoreKey
  WHERE fmt.Format IS NOT DISTINCT FROM (SELECT Format FROM first_fmt)
),
fl AS (
  SELECT x.* FROM Sales x JOIN fmt ON fmt.StoreKey = x.StoreKey WHERE fmt.Format = 'Flagship'
),
den AS (
  SELECT CASE WHEN SUM(Quantity * "Unit Price") IS NULL AND SUM(Quantity * "Unit Cost") IS NULL THEN 0
    ELSE AVG(Discount) END AS v FROM fl
)
SELECT
  (SELECT length(string_agg(CAST(Year AS VARCHAR), ',')) FROM pp) AS m0,
  CASE WHEN den.v <> 0 THEN num.v / den.v END AS m1
FROM num CROSS JOIN den
