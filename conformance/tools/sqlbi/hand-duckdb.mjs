// Hand-written optimal DuckDB SQL for all 50 SQLBI Contoso V2 benchmark queries.
// For tuning by hand (run.mjs --engine hand-duckdb); CI and the site do not run it.
export const HAND_DUCKDB = {
  '01-sales-by-category-year': `
SELECT
    p."CategoryName",
    d."Year",
    SUM(s."Quantity" * s."NetPrice") AS "Sales",
    SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS "Margin",
    (SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost"))
        / NULLIF(SUM(s."Quantity" * s."NetPrice"), 0) AS "MarginPct",
    SUM(s."Quantity") AS "Qty"
FROM "sales" s
JOIN "product" p ON p."ProductKey" = s."ProductKey"
JOIN "date" d ON d."Date" = s."OrderDate"
GROUP BY p."CategoryName", d."Year"
ORDER BY d."Year", p."CategoryName"`,

  '02-sales-by-continent-brand-quarter': `
SELECT
    c."Continent",
    p."Brand",
    d."YearQuarter",
    SUM(s."Quantity" * s."NetPrice") AS "Sales",
    COUNT(DISTINCT s."OrderKey") AS "Orders",
    COUNT(DISTINCT s."CustomerKey") AS "Customers"
FROM "sales" s
LEFT JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
LEFT JOIN "product" p ON p."ProductKey" = s."ProductKey"
LEFT JOIN "date" d ON d."Date" = s."OrderDate"
GROUP BY c."Continent", p."Brand", d."YearQuarter"
ORDER BY d."YearQuarter", c."Continent", p."Brand"`,

  '03-time-intel-ytd-py-yoy': `
WITH monthly AS (
    SELECT d."Year", d."MonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "MonthNumber" FROM "date"
),
grid AS (
    SELECT
        c."Year",
        c."MonthNumber",
        m.sales AS "Sales",
        SUM(m.sales) OVER (PARTITION BY c."Year" ORDER BY c."MonthNumber" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS "YTD",
        py.sales AS "PY"
    FROM cal c
    LEFT JOIN monthly m ON m."Year" = c."Year" AND m."MonthNumber" = c."MonthNumber"
    LEFT JOIN monthly py ON py."Year" = c."Year" - 1 AND py."MonthNumber" = c."MonthNumber"
)
SELECT
    "Year",
    "MonthNumber",
    "Sales",
    "YTD",
    "PY",
    CASE WHEN "Sales" IS NOT NULL AND "PY" IS NOT NULL THEN "Sales" - "PY" END AS "YoY",
    CASE WHEN "Sales" IS NOT NULL AND "PY" IS NOT NULL THEN ("Sales" - "PY") / NULLIF("PY", 0) END AS "YoYPct"
FROM grid
WHERE "Sales" IS NOT NULL OR "YTD" IS NOT NULL OR "PY" IS NOT NULL
ORDER BY "Year", "MonthNumber"`,

  '04-time-intel-mat-by-category': `
WITH qtr_sales AS (
    SELECT p."CategoryName", d."Year", d."Quarter", d."YearQuarterNumber",
           SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY p."CategoryName", d."Year", d."Quarter", d."YearQuarterNumber"
),
cats AS (SELECT DISTINCT "CategoryName" FROM "product"),
qtrs AS (SELECT DISTINCT "Year", "Quarter", "YearQuarterNumber" FROM "date"),
grid AS (
    SELECT
        c."CategoryName",
        q."Year",
        q."Quarter",
        m.sales AS "Sales",
        SUM(m.sales) OVER (
            PARTITION BY c."CategoryName"
            ORDER BY q."YearQuarterNumber"
            ROWS BETWEEN 3 PRECEDING AND CURRENT ROW
        ) AS "MAT",
        py.sales AS py_sales
    FROM cats c
    CROSS JOIN qtrs q
    LEFT JOIN qtr_sales m
        ON m."CategoryName" = c."CategoryName" AND m."Year" = q."Year" AND m."Quarter" = q."Quarter"
    LEFT JOIN qtr_sales py
        ON py."CategoryName" = c."CategoryName" AND py."Year" = q."Year" - 1 AND py."Quarter" = q."Quarter"
)
SELECT
    "CategoryName",
    "Year",
    "Quarter",
    "Sales",
    "MAT",
    CASE WHEN "Sales" IS NOT NULL AND py_sales IS NOT NULL THEN ("Sales" - py_sales) / NULLIF(py_sales, 0) END AS "YoYPct"
FROM grid
WHERE "Sales" IS NOT NULL OR "MAT" IS NOT NULL
ORDER BY "Year", "Quarter", "CategoryName"`,

  '05-userelationship-ordered-vs-delivered': `
WITH ord_d AS (
    SELECT "OrderDate" AS dt, SUM("Quantity" * "NetPrice") AS amt FROM "sales" GROUP BY "OrderDate"
),
del_d AS (
    SELECT "DeliveryDate" AS dt, SUM("Quantity" * "NetPrice") AS amt FROM "sales" GROUP BY "DeliveryDate"
),
ordered AS (
    SELECT d."Year", d."MonthNumber", SUM(o.amt) AS amt
    FROM ord_d o JOIN "date" d ON d."Date" = o.dt
    GROUP BY d."Year", d."MonthNumber"
),
delivered AS (
    SELECT d."Year", d."MonthNumber", SUM(dv.amt) AS amt
    FROM del_d dv JOIN "date" d ON d."Date" = dv.dt
    GROUP BY d."Year", d."MonthNumber"
)
SELECT
    COALESCE(o."Year", dv."Year") AS "Year",
    COALESCE(o."MonthNumber", dv."MonthNumber") AS "MonthNumber",
    o.amt AS "Ordered",
    dv.amt AS "Delivered",
    COALESCE(o.amt, 0) - COALESCE(dv.amt, 0) AS "Diff"
FROM ordered o
FULL OUTER JOIN delivered dv
    ON o."Year" = dv."Year" AND o."MonthNumber" = dv."MonthNumber"
ORDER BY "Year", "MonthNumber"`,

  '06-events-in-progress-open-orders': `
WITH orders AS (
    SELECT "OrderKey", MIN("OrderDate") AS od, MAX("DeliveryDate") AS dd
    FROM "sales"
    GROUP BY "OrderKey"
),
months AS (
    SELECT "Year", "MonthNumber", "YearMonthNumber"
    FROM "date"
    GROUP BY "Year", "MonthNumber", "YearMonthNumber"
),
ord_m AS (
    SELECT d."YearMonthNumber" AS ym, COUNT(*) AS ord_cnt
    FROM orders o
    JOIN "date" d ON d."Date" = o.od
    GROUP BY d."YearMonthNumber"
),
del_m AS (
    SELECT d."YearMonthNumber" AS ym, COUNT(*) AS del_cnt
    FROM orders o
    JOIN "date" d ON d."Date" = o.dd
    GROUP BY d."YearMonthNumber"
),
series AS (
    SELECT
        m."Year",
        m."MonthNumber",
        om.ord_cnt AS "Orders",
        NULLIF(
            SUM(COALESCE(om.ord_cnt, 0) - COALESCE(dm.del_cnt, 0))
                OVER (ORDER BY m."YearMonthNumber" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW),
            0
        ) AS "OpenOrders"
    FROM months m
    LEFT JOIN ord_m om ON om.ym = m."YearMonthNumber"
    LEFT JOIN del_m dm ON dm.ym = m."YearMonthNumber"
)
SELECT "Year", "MonthNumber", "Orders", "OpenOrders"
FROM series
WHERE "Orders" IS NOT NULL OR "OpenOrders" IS NOT NULL
ORDER BY "Year", "MonthNumber"`,

  '07-new-and-returning-customers-by-year': `
WITH cust_years AS (
    SELECT s."CustomerKey", d."Year",
           MIN(d."Year") OVER (PARTITION BY s."CustomerKey") AS first_year
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY s."CustomerKey", d."Year"
)
SELECT
    "Year",
    COUNT(*) AS "Active",
    NULLIF(COUNT(*) FILTER (WHERE "Year" = first_year), 0) AS "New",
    NULLIF(COUNT(*) FILTER (WHERE "Year" > first_year), 0) AS "Returning"
FROM cust_years
GROUP BY "Year"
ORDER BY "Year"`,

  '08-new-and-returning-by-continent': `
WITH cust_years AS (
    SELECT s."CustomerKey", d."Year",
           MIN(d."Year") OVER (PARTITION BY s."CustomerKey") AS first_year
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY s."CustomerKey", d."Year"
)
SELECT
    c."Continent",
    cy."Year",
    COUNT(*) AS "Active",
    NULLIF(COUNT(*) FILTER (WHERE cy."Year" = cy.first_year), 0) AS "New",
    NULLIF(COUNT(*) FILTER (WHERE cy."Year" > cy.first_year), 0) AS "Returning"
FROM cust_years cy
JOIN "customer" c ON c."CustomerKey" = cy."CustomerKey"
GROUP BY c."Continent", cy."Year"
ORDER BY cy."Year", c."Continent"`,

  '09-abc-pareto-category-cumulative-share': `
WITH cat_sales AS (
    SELECT p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName"
)
SELECT
    "CategoryName",
    sales AS "Sales",
    SUM(sales) OVER (ORDER BY sales DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS "CumSales",
    SUM(sales) OVER (ORDER BY sales DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
        / NULLIF(SUM(sales) OVER (), 0) AS "CumShare"
FROM cat_sales
ORDER BY "Sales" DESC, "CategoryName"`,

  '10-abc-classification-brands': `
WITH brand_sales AS (
    SELECT p."Brand", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."Brand"
),
pct AS (
    SELECT
        "Brand",
        sales,
        SUM(sales) OVER (ORDER BY sales DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
            / NULLIF(SUM(sales) OVER (), 0) AS share
    FROM brand_sales
)
SELECT
    "Brand",
    sales AS "Sales",
    CASE WHEN share <= 0.7 THEN 'A' WHEN share <= 0.9 THEN 'B' ELSE 'C' END AS "ABC"
FROM pct
ORDER BY "Sales" DESC, "Brand"`,

  '11-rankx-dense-subcategory-within-category': `
WITH sub_sales AS (
    SELECT p."CategoryName", p."SubCategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."SubCategoryName"
)
SELECT
    "CategoryName",
    "SubCategoryName",
    sales AS "Sales",
    DENSE_RANK() OVER (PARTITION BY "CategoryName" ORDER BY sales DESC) AS "RankInCat",
    sales / NULLIF(SUM(sales) OVER (PARTITION BY "CategoryName"), 0) AS "ShareOfCat"
FROM sub_sales
ORDER BY "CategoryName", "RankInCat", "SubCategoryName"`,

  '12-topn-products-per-category-share': `
WITH prod_sales AS (
    SELECT p."CategoryName", s."ProductKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", s."ProductKey"
),
ranked AS (
    SELECT
        "CategoryName",
        sales,
        RANK() OVER (PARTITION BY "CategoryName" ORDER BY sales DESC) AS rnk
    FROM prod_sales
)
SELECT
    "CategoryName",
    SUM(sales) AS "TotalSales",
    SUM(sales) FILTER (WHERE rnk <= 10) AS "Top10Products",
    SUM(sales) FILTER (WHERE rnk <= 10) / NULLIF(SUM(sales), 0) AS "Top10Share"
FROM ranked
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

  '13-basket-cross-sell-categories': `
WITH cust_cat AS (
    SELECT DISTINCT s."CustomerKey", p."CategoryName"
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
),
audio_cust AS (
    SELECT "CustomerKey" FROM cust_cat WHERE "CategoryName" = 'Audio'
)
SELECT
    cc."CategoryName",
    COUNT(*) AS "Customers",
    NULLIF(COUNT(ac."CustomerKey"), 0) AS "AlsoBoughtAudio"
FROM cust_cat cc
LEFT JOIN audio_cust ac ON ac."CustomerKey" = cc."CustomerKey"
GROUP BY cc."CategoryName"
ORDER BY cc."CategoryName"`,

  '14-currency-conversion-usd-by-currency': `
SELECT
    s."CurrencyCode",
    d."Year",
    SUM(s."Quantity" * s."NetPrice") AS "LocalSales",
    SUM(s."Quantity" * s."NetPrice" * s."ExchangeRate") AS "USDSales",
    COUNT(DISTINCT s."OrderKey") AS "Orders"
FROM "sales" s
JOIN "date" d ON d."Date" = s."OrderDate"
GROUP BY s."CurrencyCode", d."Year"
ORDER BY d."Year", s."CurrencyCode"`,

  '15-dynamic-customer-age-segments': `
SELECT
    c."Continent",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE c."Age" < 30) AS "Under30",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE c."Age" >= 30 AND c."Age" <= 50) AS "Age30to50",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE c."Age" > 50) AS "Over50",
    SUM(s."Quantity" * s."NetPrice") / NULLIF(COUNT(DISTINCT s."OrderKey"), 0) AS "AvgOrder"
FROM "sales" s
JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
GROUP BY c."Continent"
ORDER BY c."Continent"`,

  '16-rollup-matrix-continent-category': `
WITH max_d AS (SELECT DATE_TRUNC('year', MAX("Date"))::DATE AS cut FROM "date"),
cells AS (
    SELECT
        c."Continent",
        p."CategoryName",
        GROUPING(c."Continent")::BOOLEAN AS "IsTotalContinent",
        GROUPING(p."CategoryName")::BOOLEAN AS "IsTotalCategory",
        SUM(s."Quantity" * s."NetPrice") AS "Sales",
        (SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost"))
            / NULLIF(SUM(s."Quantity" * s."NetPrice"), 0) AS "MarginPct",
        SUM(s."Quantity" * s."NetPrice") FILTER (WHERE s."OrderDate" < (SELECT cut FROM max_d)) AS py_sales
    FROM "sales" s
    JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY CUBE(c."Continent", p."CategoryName")
)
SELECT
    "Continent",
    "CategoryName",
    "IsTotalContinent",
    "IsTotalCategory",
    "Sales",
    "MarginPct",
    CASE WHEN "Sales" IS NOT NULL AND py_sales IS NOT NULL THEN ("Sales" - py_sales) / NULLIF(py_sales, 0) END AS "YoYPct"
FROM cells
WHERE "Sales" IS NOT NULL
ORDER BY "IsTotalContinent", "Continent", "IsTotalCategory", "CategoryName"`,

  '17-store-performance-sales-per-sqm': `
WITH store_sales AS (
    SELECT "StoreKey", SUM("Quantity" * "NetPrice") AS sales
    FROM "sales"
    GROUP BY "StoreKey"
)
SELECT
    st."CountryName",
    st."Status",
    COUNT(DISTINCT st."StoreKey") AS "Stores",
    SUM(ss.sales) AS "Sales",
    SUM(ss.sales) / NULLIF(SUM(st."SquareMeters"), 0) AS "SalesPerSqm"
FROM "store" st
LEFT JOIN store_sales ss ON ss."StoreKey" = st."StoreKey"
GROUP BY st."CountryName", st."Status"
ORDER BY st."CountryName", st."Status"`,

  '18-moving-3m-average-sales': `
WITH daily AS (
    SELECT d."YearMonthNumber" AS ym, s."OrderDate" AS dt, SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."YearMonthNumber", s."OrderDate"
),
months AS (
    SELECT DISTINCT "Year", "MonthNumber", "YearMonthNumber" AS ym
    FROM "date"
),
m_sales AS (
    SELECT ym, SUM(sales) AS sales
    FROM daily
    GROUP BY ym
),
win AS (
    SELECT
        m.ym,
        SUM(dy.sales) AS sales3m,
        AVG(dy.sales) AS avg_daily_3m
    FROM months m
    JOIN daily dy ON dy.ym BETWEEN m.ym - 2 AND m.ym
    GROUP BY m.ym
)
SELECT
    m."Year",
    m."MonthNumber",
    ms.sales AS "Sales",
    w.sales3m AS "Sales3M",
    w.avg_daily_3m AS "AvgMonthly3M"
FROM months m
LEFT JOIN m_sales ms ON ms.ym = m.ym
LEFT JOIN win w ON w.ym = m.ym
WHERE ms.sales IS NOT NULL OR w.sales3m IS NOT NULL
ORDER BY m."Year", m."MonthNumber"`,

  '19-percentile-and-median-by-subcategory': `
WITH sub_sales AS (
    SELECT p."CategoryName", p."SubCategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."SubCategoryName"
)
SELECT
    "CategoryName",
    SUM(sales) AS "Sales",
    QUANTILE_CONT(sales, 0.5) AS "MedSubcat",
    QUANTILE_CONT(sales, 0.9) AS "P90Subcat"
FROM sub_sales
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

  '20-high-value-customers-filter-having': `
WITH cust_sales AS (
    SELECT s."CustomerKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    GROUP BY s."CustomerKey"
)
SELECT
    c."CountryFull",
    COUNT(*) AS "TotalCust",
    NULLIF(COUNT(*) FILTER (WHERE cs.sales > 5000), 0) AS "HighValueCust",
    SUM(cs.sales) FILTER (WHERE cs.sales > 5000) AS "HighValueSales"
FROM cust_sales cs
JOIN "customer" c ON c."CustomerKey" = cs."CustomerKey"
GROUP BY c."CountryFull"
ORDER BY "HighValueSales" DESC, c."CountryFull"`,

  '21-format-and-top-brands-concatenatex': `
WITH brand_sales AS (
    SELECT
        p."CategoryName",
        p."Brand",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        SUM(s."Quantity" * s."UnitCost") AS cost
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."Brand"
),
ranked AS (
    SELECT
        "CategoryName",
        "Brand",
        sales,
        cost,
        ROW_NUMBER() OVER (PARTITION BY "CategoryName" ORDER BY sales DESC, "Brand" ASC) AS rn
    FROM brand_sales
)
SELECT
    "CategoryName",
    printf('$%,.2f', SUM(sales)) AS "FmtSales",
    printf('%.1f%%', 100.0 * (SUM(sales) - SUM(cost)) / NULLIF(SUM(sales), 0)) AS "FmtMargin",
    STRING_AGG(
        "Brand" || ' (' || printf('%,.0f', sales) || ')',
        ', '
        ORDER BY sales DESC, "Brand" ASC
    ) FILTER (WHERE rn <= 3) AS "Top3Brands"
FROM ranked
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

  '22-working-day-vs-weekend-sales': `
SELECT
    d."Year",
    d."WorkingDay",
    SUM(s."Quantity" * s."NetPrice") AS "Sales",
    COUNT(DISTINCT s."OrderKey") AS "Orders",
    SUM(s."Quantity" * s."NetPrice") / NULLIF(COUNT(DISTINCT s."OrderKey"), 0) AS "AvgOrder"
FROM "sales" s
JOIN "date" d ON d."Date" = s."OrderDate"
GROUP BY d."Year", d."WorkingDay"
ORDER BY d."Year", d."WorkingDay"`,

  '23-repeat-purchase-frequency': `
WITH cust_orders AS (
    SELECT "CustomerKey", COUNT(DISTINCT "OrderKey") AS ord_cnt
    FROM "sales"
    GROUP BY "CustomerKey"
)
SELECT
    c."Continent",
    NULLIF(COUNT(*) FILTER (WHERE co.ord_cnt = 1), 0) AS "OneOrder",
    NULLIF(COUNT(*) FILTER (WHERE co.ord_cnt > 1), 0) AS "MultiOrder",
    NULLIF(COUNT(*) FILTER (WHERE co.ord_cnt > 1), 0)::DOUBLE / NULLIF(COUNT(*), 0) AS "RepeatShare"
FROM cust_orders co
JOIN "customer" c ON c."CustomerKey" = co."CustomerKey"
GROUP BY c."Continent"
ORDER BY c."Continent"`,

  '24-top-20-customers-table': `
WITH cust AS (
    SELECT
        s."CustomerKey",
        SUM(s."Quantity" * s."NetPrice") AS "Sales",
        COUNT(DISTINCT s."OrderKey") AS "Orders",
        SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS "Margin"
    FROM "sales" s
    GROUP BY s."CustomerKey"
)
SELECT
    cu."CustomerKey",
    c."CountryFull",
    cu."Sales",
    cu."Orders",
    cu."Margin"
FROM cust cu
JOIN "customer" c ON c."CustomerKey" = cu."CustomerKey"
ORDER BY cu."Sales" DESC, cu."CustomerKey" ASC
LIMIT 20`,

  '25-year-over-year-with-slicer-treatas': `
WITH cur AS (
    SELECT
        p."CategoryName",
        c."Continent",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        SUM(s."Quantity" * s."UnitCost") AS cost
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
    JOIN "date" d ON d."Date" = s."OrderDate"
    WHERE d."Year" IN (2019, 2020)
      AND RTRIM(LOWER(p."Color")) IN ('black', 'silver', 'blue')
    GROUP BY p."CategoryName", c."Continent"
),
py AS (
    SELECT
        p."CategoryName",
        c."Continent",
        SUM(s."Quantity" * s."NetPrice") AS py_sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
    JOIN "date" d ON d."Date" = s."OrderDate"
    WHERE d."Year" IN (2018, 2019)
      AND RTRIM(LOWER(p."Color")) IN ('black', 'silver', 'blue')
    GROUP BY p."CategoryName", c."Continent"
)
SELECT
    COALESCE(cur."CategoryName", py."CategoryName") AS "CategoryName",
    COALESCE(cur."Continent", py."Continent") AS "Continent",
    cur.sales AS "Sales",
    py.py_sales AS "PY",
    CASE WHEN cur.sales IS NOT NULL AND py.py_sales IS NOT NULL
         THEN (cur.sales - py.py_sales) / NULLIF(py.py_sales, 0) END AS "YoYPct",
    (cur.sales - cur.cost) / NULLIF(cur.sales, 0) AS "MarginPct"
FROM cur
FULL OUTER JOIN py
    ON cur."CategoryName" = py."CategoryName" AND cur."Continent" = py."Continent"
ORDER BY "CategoryName", "Continent"`,

  '26-time-intel-qtd-mtd-by-month': `
WITH monthly AS (
    SELECT d."Year", d."Quarter", d."MonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."Quarter", d."MonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "Quarter", "MonthNumber" FROM "date"
),
grid AS (
    SELECT
        c."Year",
        c."MonthNumber",
        m.sales AS "Sales",
        SUM(m.sales) OVER (PARTITION BY c."Year", c."Quarter" ORDER BY c."MonthNumber" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS "QTD",
        m.sales AS "MTD"
    FROM cal c
    LEFT JOIN monthly m ON m."Year" = c."Year" AND m."MonthNumber" = c."MonthNumber"
)
SELECT "Year", "MonthNumber", "Sales", "QTD", "MTD"
FROM grid
WHERE "Sales" IS NOT NULL OR "QTD" IS NOT NULL
ORDER BY "Year", "MonthNumber"`,

  '27-parallelperiod-prev-quarter-and-year': `
WITH qtr AS (
    SELECT d."Year", d."Quarter", d."YearQuarterNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."Quarter", d."YearQuarterNumber"
),
yr AS (
    SELECT "Year", SUM(sales) AS sales FROM qtr GROUP BY "Year"
),
cal AS (
    SELECT DISTINCT "Year", "Quarter", "YearQuarterNumber" FROM "date"
),
grid AS (
    SELECT
        c."Year",
        c."Quarter",
        m.sales AS "Sales",
        pq.sales AS "PrevQtr",
        py.sales AS "PrevYr"
    FROM cal c
    LEFT JOIN qtr m ON m."YearQuarterNumber" = c."YearQuarterNumber"
    LEFT JOIN qtr pq ON pq."YearQuarterNumber" = c."YearQuarterNumber" - 1
    LEFT JOIN yr py ON py."Year" = c."Year" - 1
)
SELECT "Year", "Quarter", "Sales", "PrevQtr", "PrevYr"
FROM grid
WHERE "Sales" IS NOT NULL OR "PrevQtr" IS NOT NULL OR "PrevYr" IS NOT NULL
ORDER BY "Year", "Quarter"`,

  '28-dateadd-minus-1-month-mom-growth': `
WITH monthly AS (
    SELECT d."Year", d."MonthNumber", d."YearMonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber", d."YearMonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "MonthNumber", "YearMonthNumber" FROM "date"
),
grid AS (
    SELECT
        c."Year",
        c."MonthNumber",
        m.sales AS "Sales",
        pm.sales AS "PM"
    FROM cal c
    LEFT JOIN monthly m ON m."YearMonthNumber" = c."YearMonthNumber"
    LEFT JOIN monthly pm ON pm."YearMonthNumber" = c."YearMonthNumber" - 1
)
SELECT
    "Year",
    "MonthNumber",
    "Sales",
    "PM",
    (COALESCE("Sales", 0) - COALESCE("PM", 0)) / NULLIF("PM", 0) AS "MoMPct"
FROM grid
WHERE "Sales" IS NOT NULL OR "PM" IS NOT NULL
ORDER BY "Year", "MonthNumber"`,

  '29-cumulative-sales-running-total-all-time': `
WITH monthly AS (
    SELECT d."Year", d."MonthNumber", d."YearMonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber", d."YearMonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "MonthNumber", "YearMonthNumber" FROM "date"
),
grid AS (
    SELECT
        c."Year",
        c."MonthNumber",
        m.sales AS "Sales",
        SUM(m.sales) OVER (ORDER BY c."YearMonthNumber" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS "CumSales"
    FROM cal c
    LEFT JOIN monthly m ON m."YearMonthNumber" = c."YearMonthNumber"
)
SELECT "Year", "MonthNumber", "Sales", "CumSales"
FROM grid
WHERE "Sales" IS NOT NULL OR "CumSales" IS NOT NULL
ORDER BY "Year", "MonthNumber"`,

  '30-lost-customers-churn-by-year': `
WITH cust_years AS (
    SELECT DISTINCT s."CustomerKey", d."Year"
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
),
active AS (
    SELECT "Year", COUNT(*) AS active_cnt FROM cust_years GROUP BY "Year"
),
lost AS (
    SELECT prev."Year" + 1 AS "Year", COUNT(*) AS lost_cnt
    FROM cust_years prev
    LEFT JOIN cust_years cur
        ON cur."CustomerKey" = prev."CustomerKey" AND cur."Year" = prev."Year" + 1
    WHERE cur."CustomerKey" IS NULL
    GROUP BY prev."Year" + 1
),
cal_years AS (SELECT DISTINCT "Year" FROM "date")
SELECT
    cy."Year",
    a.active_cnt AS "Active",
    l.lost_cnt AS "LostFromPrevYr"
FROM cal_years cy
LEFT JOIN active a ON a."Year" = cy."Year"
LEFT JOIN lost l ON l."Year" = cy."Year"
WHERE a.active_cnt IS NOT NULL OR l.lost_cnt IS NOT NULL
ORDER BY cy."Year"`,

  '31-customer-first-and-last-order-year': `
WITH by_cust AS (
    SELECT
        "CustomerKey",
        MIN("OrderDate") AS first_o,
        MAX("OrderDate") AS last_o,
        SUM("Quantity" * "NetPrice") AS sales,
        COUNT(DISTINCT "OrderKey") AS orders
    FROM "sales"
    GROUP BY "CustomerKey"
)
SELECT
    c."Continent",
    c."Gender",
    COUNT(*) AS "Customers",
    MIN(b.first_o) AS "FirstOrder",
    MAX(b.last_o) AS "LastOrder",
    SUM(b.sales) / NULLIF(SUM(b.orders), 0) AS "AvgOrder"
FROM by_cust b
LEFT JOIN "customer" c ON c."CustomerKey" = b."CustomerKey"
GROUP BY c."Continent", c."Gender"
ORDER BY c."Continent", c."Gender"`,

  '32-same-store-sales-open-before-2018': `
WITH by_ds AS (
    SELECT "OrderDate", "StoreKey", SUM("Quantity" * "NetPrice") AS sales
    FROM "sales"
    GROUP BY "OrderDate", "StoreKey"
)
SELECT
    d."Year",
    SUM(b.sales) AS "AllStoreSales",
    SUM(b.sales) FILTER (WHERE st."OpenDate" < DATE '2018-01-01') AS "MatureStoreSales",
    (SUM(b.sales) FILTER (WHERE st."OpenDate" < DATE '2018-01-01'))
        / NULLIF(SUM(b.sales), 0) AS "MatureShare"
FROM by_ds b
JOIN "date" d ON d."Date" = b."OrderDate"
JOIN "store" st ON st."StoreKey" = b."StoreKey"
GROUP BY d."Year"
ORDER BY d."Year"`,

  '33-product-price-tier-bucketing-switch': `
WITH by_prod AS (
    SELECT "ProductKey", SUM("Quantity" * "NetPrice") AS sales
    FROM "sales"
    GROUP BY "ProductKey"
)
SELECT
    p."CategoryName",
    SUM(b.sales) FILTER (WHERE p."Price" < 100) AS "Budget",
    SUM(b.sales) FILTER (WHERE p."Price" >= 100 AND p."Price" < 500) AS "MidRange",
    SUM(b.sales) FILTER (WHERE p."Price" >= 500) AS "Premium",
    SUM(b.sales) AS "Total"
FROM by_prod b
JOIN "product" p ON p."ProductKey" = b."ProductKey"
GROUP BY p."CategoryName"
ORDER BY p."CategoryName"`,

  '34-isinscope-category-subcategory-rollup': `
WITH base AS (
    SELECT p."CategoryName", p."SubCategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."SubCategoryName"
),
cat_tot AS (
    SELECT "CategoryName", SUM(sales) AS cat_sales FROM base GROUP BY "CategoryName"
),
grand_tot AS (
    SELECT SUM(sales) AS all_sales FROM base
)
SELECT * FROM (
    SELECT b."CategoryName", b."SubCategoryName", FALSE AS "IsTotalCat", FALSE AS "IsTotalSub",
           b.sales AS "Sales", b.sales / NULLIF(ct.cat_sales, 0) AS "Share"
    FROM base b JOIN cat_tot ct ON ct."CategoryName" = b."CategoryName"
    UNION ALL
    SELECT ct."CategoryName", NULL, FALSE, TRUE,
           ct.cat_sales, ct.cat_sales / NULLIF(gt.all_sales, 0)
    FROM cat_tot ct CROSS JOIN grand_tot gt
    UNION ALL
    SELECT NULL, NULL, TRUE, TRUE, gt.all_sales, 1.0
    FROM grand_tot gt
)
ORDER BY "IsTotalCat", "CategoryName", "IsTotalSub", "SubCategoryName"`,

  '35-rankx-skip-vs-dense-brands-by-margin': `
WITH brand_margin AS (
    SELECT p."Brand", SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS margin
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."Brand"
)
SELECT
    "Brand",
    margin AS "Margin",
    RANK() OVER (ORDER BY margin DESC) AS "RankSkip",
    DENSE_RANK() OVER (ORDER BY margin DESC) AS "RankDense"
FROM brand_margin
ORDER BY "RankDense", "Brand"`,

  '36-top-5-brands-plus-others-summary': `
WITH brand_sales AS (
    SELECT p."Brand", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."Brand"
),
ranked AS (
    SELECT "Brand", sales, ROW_NUMBER() OVER (ORDER BY sales DESC, "Brand" ASC) AS rn
    FROM brand_sales
)
SELECT "Brand", sales AS "Sales"
FROM ranked WHERE rn <= 5
UNION ALL
SELECT 'Others' AS "Brand", SUM(sales) FILTER (WHERE rn > 5) AS "Sales"
FROM ranked
ORDER BY "Sales" DESC, "Brand"`,

  '37-window-3-month-moving-sum': `
WITH daily AS (
    SELECT "OrderDate", SUM("Quantity" * "NetPrice") AS sales
    FROM "sales"
    GROUP BY "OrderDate"
),
ym AS (
    SELECT d."YearMonthNumber", SUM(s.sales) AS sales
    FROM daily s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."YearMonthNumber"
)
SELECT
    "YearMonthNumber",
    sales AS "Sales",
    SUM(sales) OVER (ORDER BY "YearMonthNumber" ASC ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS "Roll3M"
FROM ym
ORDER BY "YearMonthNumber"`,

  '38-offset-previous-year-sales-by-category': `
WITH cy AS (
    SELECT p."CategoryName", d."Year", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY p."CategoryName", d."Year"
)
SELECT
    "CategoryName",
    "Year",
    sales AS "Sales",
    LAG(sales, 1) OVER (PARTITION BY "CategoryName" ORDER BY "Year" ASC) AS "PrevYearSales"
FROM cy
ORDER BY "CategoryName", "Year"`,

  '39-allexcept-category-share-across-colors': `
WITH cc AS (
    SELECT p."CategoryName", p."Color", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."Color"
)
SELECT
    "CategoryName",
    "Color",
    sales AS "Sales",
    SUM(sales) OVER (PARTITION BY "CategoryName") AS "CatTotal",
    sales / NULLIF(SUM(sales) OVER (PARTITION BY "CategoryName"), 0) AS "ColorShare"
FROM cc
ORDER BY "CategoryName", "Sales" DESC, "Color"`,

  '40-keepfilters-multi-brand-comparison': `
SELECT
    d."Year",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE p."Brand" = 'Contoso') AS "Contoso",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE p."Brand" = 'Fabrikam') AS "Fabrikam",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE p."Brand" = 'Litware') AS "Litware",
    SUM(s."Quantity" * s."NetPrice") AS "AllBrands"
FROM "sales" s
JOIN "date" d ON d."Date" = s."OrderDate"
JOIN "product" p ON p."ProductKey" = s."ProductKey"
GROUP BY d."Year"
ORDER BY d."Year"`,

  '41-datesbetween-h1-vs-h2-2019': `
SELECT
    p."CategoryName",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE s."OrderDate" BETWEEN DATE '2019-01-01' AND DATE '2019-06-30') AS "H1_2019",
    SUM(s."Quantity" * s."NetPrice") FILTER (WHERE s."OrderDate" BETWEEN DATE '2019-07-01' AND DATE '2019-12-31') AS "H2_2019"
FROM "sales" s
JOIN "product" p ON p."ProductKey" = s."ProductKey"
WHERE s."OrderDate" BETWEEN DATE '2019-01-01' AND DATE '2019-12-31'
GROUP BY p."CategoryName"
ORDER BY p."CategoryName"`,

  '42-stdevx-and-varx-product-sales-by-category': `
WITH prod_sales AS (
    SELECT p."CategoryName", s."ProductKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", s."ProductKey"
)
SELECT
    "CategoryName",
    AVG(sales) AS "AvgProd",
    STDDEV_SAMP(sales) AS "StdProd",
    MIN(sales) AS "MinProd",
    MAX(sales) AS "MaxProd"
FROM prod_sales
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

  '43-delivery-lead-time-avg-and-max-days': `
SELECT
    c."Continent",
    d."Year",
    COUNT(DISTINCT s."OrderKey") AS "Orders",
    AVG(DATEDIFF('day', s."OrderDate", s."DeliveryDate")) AS "AvgLeadDays",
    MAX(DATEDIFF('day', s."OrderDate", s."DeliveryDate")) AS "MaxLeadDays"
FROM "sales" s
LEFT JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
LEFT JOIN "date" d ON d."Date" = s."OrderDate"
GROUP BY c."Continent", d."Year"
ORDER BY d."Year", c."Continent"`,

  '44-discount-impact-unitprice-vs-netprice': `
SELECT
    p."CategoryName",
    SUM(s."Quantity" * s."UnitPrice") AS "GrossSales",
    SUM(s."Quantity" * s."NetPrice") AS "NetSales",
    SUM(s."Quantity" * (s."UnitPrice" - s."NetPrice")) AS "DiscountAmt",
    SUM(s."Quantity" * (s."UnitPrice" - s."NetPrice")) / NULLIF(SUM(s."Quantity" * s."UnitPrice"), 0) AS "DiscountPct"
FROM "sales" s
JOIN "product" p ON p."ProductKey" = s."ProductKey"
GROUP BY p."CategoryName"
ORDER BY "DiscountAmt" DESC, p."CategoryName"`,

  '45-top-category-per-continent-selectedvalue': `
WITH cont_cat AS (
    SELECT c."Continent", p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "customer" c ON c."CustomerKey" = s."CustomerKey"
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY c."Continent", p."CategoryName"
),
ranked AS (
    SELECT
        "Continent",
        "CategoryName",
        sales,
        ROW_NUMBER() OVER (PARTITION BY "Continent" ORDER BY sales DESC, "CategoryName" ASC) AS rn
    FROM cont_cat
)
SELECT
    "Continent",
    SUM(sales) AS "TotalSales",
    MAX("CategoryName") FILTER (WHERE rn = 1) AS "TopCategory",
    MAX(sales) FILTER (WHERE rn = 1) AS "TopCatSales"
FROM ranked
GROUP BY "Continent"
ORDER BY "Continent"`,

  '46-basket-three-way-category-overlap': `
WITH cust_flags AS (
    SELECT
        s."CustomerKey",
        BOOL_OR(p."CategoryName" = 'Audio') AS has_audio,
        BOOL_OR(p."CategoryName" = 'Computers') AS has_comp,
        BOOL_OR(p."CategoryName" = 'Cell phones') AS has_phone
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    WHERE p."CategoryName" IN ('Audio', 'Computers', 'Cell phones')
    GROUP BY s."CustomerKey"
)
SELECT
    NULLIF(COUNT(*) FILTER (WHERE has_audio), 0) AS "Audio",
    NULLIF(COUNT(*) FILTER (WHERE has_comp), 0) AS "Computers",
    NULLIF(COUNT(*) FILTER (WHERE has_audio AND has_comp), 0) AS "AudioAndComputers",
    NULLIF(COUNT(*) FILTER (WHERE has_audio AND has_comp AND has_phone), 0) AS "AllThree"
FROM cust_flags`,

  '47-customer-lifetime-value-buckets': `
WITH cust_sales AS (
    SELECT "CustomerKey", SUM("Quantity" * "NetPrice") AS sales
    FROM "sales"
    GROUP BY "CustomerKey"
)
SELECT
    c."Continent",
    NULLIF(COUNT(*) FILTER (WHERE cs.sales > 0 AND cs.sales < 1000), 0) AS "Bronze",
    NULLIF(COUNT(*) FILTER (WHERE cs.sales >= 1000 AND cs.sales < 5000), 0) AS "Silver",
    NULLIF(COUNT(*) FILTER (WHERE cs.sales >= 5000), 0) AS "Gold"
FROM cust_sales cs
JOIN "customer" c ON c."CustomerKey" = cs."CustomerKey"
GROUP BY c."Continent"
ORDER BY c."Continent"`,

  '48-dayofweek-sales-share-matrix': `
WITH dow AS (
    SELECT
        d."DayofWeekNumber",
        d."DayofWeek",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        COUNT(DISTINCT s."OrderKey") AS orders
    FROM "sales" s
    JOIN "date" d ON d."Date" = s."OrderDate"
    GROUP BY d."DayofWeekNumber", d."DayofWeek"
)
SELECT
    "DayofWeekNumber",
    "DayofWeek",
    sales AS "Sales",
    orders AS "Orders",
    sales / NULLIF(SUM(sales) OVER (), 0) AS "ShareOfWeek"
FROM dow
ORDER BY "DayofWeekNumber"`,

  '49-store-country-currency-mix': `
SELECT
    st."CountryName",
    s."CurrencyCode",
    SUM(s."Quantity" * s."NetPrice") AS "LocalSales",
    SUM(s."Quantity" * s."NetPrice" * s."ExchangeRate") AS "USDSales",
    AVG(s."ExchangeRate") AS "AvgRate"
FROM "sales" s
JOIN "store" st ON st."StoreKey" = s."StoreKey"
GROUP BY st."CountryName", s."CurrencyCode"
ORDER BY st."CountryName", s."CurrencyCode"`,

  '50-pareto-80pct-product-count-by-category': `
WITH prod_sales AS (
    SELECT p."CategoryName", s."ProductKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM "sales" s
    JOIN "product" p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", s."ProductKey"
),
ranked AS (
    SELECT
        "CategoryName",
        sales,
        COUNT(*) OVER (PARTITION BY "CategoryName") AS total_prods,
        RANK() OVER (PARTITION BY "CategoryName" ORDER BY sales DESC) AS rnk
    FROM prod_sales
)
SELECT
    "CategoryName",
    MAX(total_prods) AS "TotalProducts",
    SUM(sales) FILTER (WHERE rnk <= GREATEST(1, FLOOR(total_prods * 0.2)::BIGINT)) AS "Top20PctSales",
    (SUM(sales) FILTER (WHERE rnk <= GREATEST(1, FLOOR(total_prods * 0.2)::BIGINT))) / NULLIF(SUM(sales), 0) AS "Top20PctShare"
FROM ranked
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,
};
