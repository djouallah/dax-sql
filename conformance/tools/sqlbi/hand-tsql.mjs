// Hand-written optimal T-SQL (Fabric Data Warehouse / SQL analytics endpoint) for all 50 SQLBI
// Contoso V2 benchmark queries. Serves as the OneLake / Fabric DWH performance floor alongside
// dax-sql's compiled T-SQL.
export function handTsql(tableOf) {
  const S = tableOf('sales');
  const P = tableOf('product');
  const C = tableOf('customer');
  const ST = tableOf('store');
  const D = tableOf('date');

  return {
    '01-sales-by-category-year': `
WITH by_pd AS (
    SELECT "ProductKey", "OrderDate",
           SUM("Quantity" * "NetPrice") AS sales,
           SUM("Quantity" * "UnitCost") AS cost,
           SUM("Quantity") AS qty
    FROM ${S}
    GROUP BY "ProductKey", "OrderDate"
)
SELECT
    p."CategoryName",
    d."Year",
    SUM(b.sales) AS "Sales",
    SUM(b.sales) - SUM(b.cost) AS "Margin",
    (SUM(b.sales) - SUM(b.cost)) / NULLIF(SUM(b.sales), 0) AS "MarginPct",
    SUM(b.qty) AS "Qty"
FROM by_pd b
JOIN ${P} p ON p."ProductKey" = b."ProductKey"
JOIN ${D} d ON d."Date" = b."OrderDate"
GROUP BY p."CategoryName", d."Year"
ORDER BY d."Year", p."CategoryName"`,

    '02-sales-by-continent-brand-quarter': `
WITH ord_agg AS (
    SELECT
        c."Continent",
        p."Brand",
        d."YearQuarter",
        SUM(s."Quantity" * s."NetPrice") AS "Sales",
        COUNT_BIG(DISTINCT s."OrderKey") AS "Orders"
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY c."Continent", p."Brand", d."YearQuarter"
),
cust_agg AS (
    SELECT
        c."Continent",
        p."Brand",
        d."YearQuarter",
        COUNT_BIG(DISTINCT s."CustomerKey") AS "Customers"
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY c."Continent", p."Brand", d."YearQuarter"
)
SELECT
    o."Continent",
    o."Brand",
    o."YearQuarter",
    o."Sales",
    o."Orders",
    cu."Customers"
FROM ord_agg o
JOIN cust_agg cu
    ON o."Continent" = cu."Continent" AND o."Brand" = cu."Brand" AND o."YearQuarter" = cu."YearQuarter"
ORDER BY o."YearQuarter", o."Continent", o."Brand"`,

    '03-time-intel-ytd-py-yoy': `
WITH monthly AS (
    SELECT d."Year", d."MonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "MonthNumber" FROM ${D}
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY p."CategoryName", d."Year", d."Quarter", d."YearQuarterNumber"
),
cats AS (SELECT DISTINCT "CategoryName" FROM ${P}),
qtrs AS (SELECT DISTINCT "Year", "Quarter", "YearQuarterNumber" FROM ${D}),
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
WITH ordered AS (
    SELECT d."Year", d."MonthNumber", SUM(s."Quantity" * s."NetPrice") AS amt
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber"
),
delivered AS (
    SELECT d."Year", d."MonthNumber", SUM(s."Quantity" * s."NetPrice") AS amt
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."DeliveryDate"
    GROUP BY d."Year", d."MonthNumber"
)
SELECT
    COALESCE(o."Year", dv."Year") AS "Year",
    COALESCE(o."MonthNumber", dv."MonthNumber") AS "MonthNumber",
    o.amt AS "Ordered",
    dv.amt AS "Delivered",
    COALESCE(o.amt, 0.0) - COALESCE(dv.amt, 0.0) AS "Diff"
FROM ordered o
FULL OUTER JOIN delivered dv
    ON o."Year" = dv."Year" AND o."MonthNumber" = dv."MonthNumber"
ORDER BY "Year", "MonthNumber"`,

    '06-events-in-progress-open-orders': `
WITH orders AS (
    SELECT "OrderKey", MIN("OrderDate") AS od, MAX("DeliveryDate") AS dd
    FROM ${S}
    GROUP BY "OrderKey"
),
months AS (
    SELECT "Year", "MonthNumber", "YearMonthNumber"
    FROM ${D}
    GROUP BY "Year", "MonthNumber", "YearMonthNumber"
),
ord_m AS (
    SELECT d."YearMonthNumber" AS ym, COUNT_BIG(*) AS ord_cnt
    FROM orders o
    JOIN ${D} d ON d."Date" = o.od
    GROUP BY d."YearMonthNumber"
),
del_m AS (
    SELECT d."YearMonthNumber" AS ym, COUNT_BIG(*) AS del_cnt
    FROM orders o
    JOIN ${D} d ON d."Date" = o.dd
    GROUP BY d."YearMonthNumber"
),
series AS (
    SELECT
        m."Year",
        m."MonthNumber",
        om.ord_cnt AS "Orders",
        NULLIF(
            SUM(COALESCE(om.ord_cnt, CAST(0 AS BIGINT)) - COALESCE(dm.del_cnt, CAST(0 AS BIGINT)))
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
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY s."CustomerKey", d."Year"
)
SELECT
    "Year",
    COUNT_BIG(*) AS "Active",
    NULLIF(COUNT_BIG(CASE WHEN "Year" = first_year THEN 1 END), 0) AS "New",
    NULLIF(COUNT_BIG(CASE WHEN "Year" > first_year THEN 1 END), 0) AS "Returning"
FROM cust_years
GROUP BY "Year"
ORDER BY "Year"`,

    '08-new-and-returning-by-continent': `
WITH cust_years AS (
    SELECT s."CustomerKey", d."Year",
           MIN(d."Year") OVER (PARTITION BY s."CustomerKey") AS first_year
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY s."CustomerKey", d."Year"
)
SELECT
    c."Continent",
    cy."Year",
    COUNT_BIG(*) AS "Active",
    NULLIF(COUNT_BIG(CASE WHEN cy."Year" = cy.first_year THEN 1 END), 0) AS "New",
    NULLIF(COUNT_BIG(CASE WHEN cy."Year" > cy.first_year THEN 1 END), 0) AS "Returning"
FROM cust_years cy
JOIN ${C} c ON c."CustomerKey" = cy."CustomerKey"
GROUP BY c."Continent", cy."Year"
ORDER BY cy."Year", c."Continent"`,

    '09-abc-pareto-category-cumulative-share': `
WITH by_prod AS (
    SELECT "ProductKey", SUM("Quantity" * "NetPrice") AS sales FROM ${S} GROUP BY "ProductKey"
),
cat_sales AS (
    SELECT p."CategoryName", SUM(b.sales) AS sales
    FROM by_prod b
    JOIN ${P} p ON p."ProductKey" = b."ProductKey"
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    SUM(CASE WHEN rnk <= 10 THEN sales END) AS "Top10Products",
    SUM(CASE WHEN rnk <= 10 THEN sales END) / NULLIF(SUM(sales), 0) AS "Top10Share"
FROM ranked
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

    '13-basket-cross-sell-categories': `
WITH cust_cat AS (
    SELECT DISTINCT s."CustomerKey", p."CategoryName"
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
),
audio_cust AS (
    SELECT "CustomerKey" FROM cust_cat WHERE "CategoryName" = 'Audio'
)
SELECT
    cc."CategoryName",
    COUNT_BIG(*) AS "Customers",
    NULLIF(COUNT_BIG(ac."CustomerKey"), 0) AS "AlsoBoughtAudio"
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
    COUNT_BIG(DISTINCT s."OrderKey") AS "Orders"
FROM ${S} s
LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
GROUP BY s."CurrencyCode", d."Year"
ORDER BY d."Year", s."CurrencyCode"`,

    '15-dynamic-customer-age-segments': `
SELECT
    c."Continent",
    SUM(CASE WHEN c."Age" < 30 THEN s."Quantity" * s."NetPrice" END) AS "Under30",
    SUM(CASE WHEN c."Age" >= 30 AND c."Age" <= 50 THEN s."Quantity" * s."NetPrice" END) AS "Age30to50",
    SUM(CASE WHEN c."Age" > 50 THEN s."Quantity" * s."NetPrice" END) AS "Over50",
    SUM(s."Quantity" * s."NetPrice") / NULLIF(CAST(COUNT_BIG(DISTINCT s."OrderKey") AS FLOAT), 0) AS "AvgOrder"
FROM ${S} s
LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
GROUP BY c."Continent"
ORDER BY c."Continent"`,

    '16-rollup-matrix-continent-category': `
WITH max_yr AS (SELECT MAX("Year") AS y FROM ${D}),
base AS (
    SELECT
        c."Continent",
        p."CategoryName",
        d."Year",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        SUM(s."Quantity" * s."UnitCost") AS cost
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY c."Continent", p."CategoryName", d."Year"
),
cells AS (
    SELECT "Continent", "CategoryName", CAST(0 AS BIT) AS "IsTotalContinent", CAST(0 AS BIT) AS "IsTotalCategory",
           SUM(sales) AS "Sales", (SUM(sales) - SUM(cost)) / NULLIF(SUM(sales), 0) AS "MarginPct",
           SUM(CASE WHEN "Year" < my.y THEN sales END) AS py_sales
    FROM base CROSS JOIN max_yr my GROUP BY "Continent", "CategoryName"
    UNION ALL
    SELECT "Continent", NULL, CAST(0 AS BIT), CAST(1 AS BIT),
           SUM(sales), (SUM(sales) - SUM(cost)) / NULLIF(SUM(sales), 0),
           SUM(CASE WHEN "Year" < my.y THEN sales END)
    FROM base CROSS JOIN max_yr my GROUP BY "Continent"
    UNION ALL
    SELECT NULL, "CategoryName", CAST(1 AS BIT), CAST(0 AS BIT),
           SUM(sales), (SUM(sales) - SUM(cost)) / NULLIF(SUM(sales), 0),
           SUM(CASE WHEN "Year" < my.y THEN sales END)
    FROM base CROSS JOIN max_yr my GROUP BY "CategoryName"
    UNION ALL
    SELECT NULL, NULL, CAST(1 AS BIT), CAST(1 AS BIT),
           SUM(sales), (SUM(sales) - SUM(cost)) / NULLIF(SUM(sales), 0),
           SUM(CASE WHEN "Year" < my.y THEN sales END)
    FROM base CROSS JOIN max_yr my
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
    FROM ${S}
    GROUP BY "StoreKey"
)
SELECT
    st."CountryName",
    st."Status",
    COUNT_BIG(DISTINCT st."StoreKey") AS "Stores",
    SUM(ss.sales) AS "Sales",
    SUM(ss.sales) / NULLIF(CAST(SUM(st."SquareMeters") AS FLOAT), 0) AS "SalesPerSqm"
FROM ${ST} st
LEFT JOIN store_sales ss ON ss."StoreKey" = st."StoreKey"
GROUP BY st."CountryName", st."Status"
ORDER BY st."CountryName", st."Status"`,

    '18-moving-3m-average-sales': `
WITH daily AS (
    SELECT d."YearMonthNumber" AS ym, s."OrderDate" AS dt, SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."YearMonthNumber", s."OrderDate"
),
months AS (
    SELECT DISTINCT "Year", "MonthNumber", "YearMonthNumber" AS ym
    FROM ${D}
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."SubCategoryName"
),
pct AS (
    SELECT
        "CategoryName",
        sales,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY sales) OVER (PARTITION BY "CategoryName") AS med,
        PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY sales) OVER (PARTITION BY "CategoryName") AS p90
    FROM sub_sales
)
SELECT
    "CategoryName",
    SUM(sales) AS "Sales",
    MAX(med) AS "MedSubcat",
    MAX(p90) AS "P90Subcat"
FROM pct
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

    '20-high-value-customers-filter-having': `
WITH cust_sales AS (
    SELECT s."CustomerKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    GROUP BY s."CustomerKey"
)
SELECT
    c."CountryFull",
    COUNT_BIG(*) AS "TotalCust",
    NULLIF(COUNT_BIG(CASE WHEN cs.sales > 5000 THEN 1 END), 0) AS "HighValueCust",
    SUM(CASE WHEN cs.sales > 5000 THEN cs.sales END) AS "HighValueSales"
FROM cust_sales cs
JOIN ${C} c ON c."CustomerKey" = cs."CustomerKey"
GROUP BY c."CountryFull"
ORDER BY "HighValueSales" DESC, c."CountryFull"`,

    '21-format-and-top-brands-concatenatex': `
WITH brand_sales AS (
    SELECT
        p."CategoryName",
        p."Brand",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        SUM(s."Quantity" * s."UnitCost") AS cost
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    FORMAT(SUM(sales), '$#,##0.00', 'en-US') AS "FmtSales",
    FORMAT((SUM(sales) - SUM(cost)) / NULLIF(SUM(sales), 0), '0.0%', 'en-US') AS "FmtMargin",
    STRING_AGG(
        CASE WHEN rn <= 3 THEN CAST("Brand" + ' (' + FORMAT(sales, '#,##0', 'en-US') + ')' AS VARCHAR(MAX)) END,
        ', '
    ) WITHIN GROUP (ORDER BY sales DESC, "Brand" ASC) AS "Top3Brands"
FROM ranked
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

    '22-working-day-vs-weekend-sales': `
SELECT
    d."Year",
    d."WorkingDay",
    SUM(s."Quantity" * s."NetPrice") AS "Sales",
    COUNT_BIG(DISTINCT s."OrderKey") AS "Orders",
    SUM(s."Quantity" * s."NetPrice") / NULLIF(CAST(COUNT_BIG(DISTINCT s."OrderKey") AS FLOAT), 0) AS "AvgOrder"
FROM ${S} s
LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
GROUP BY d."Year", d."WorkingDay"
ORDER BY d."Year", d."WorkingDay"`,

    '23-repeat-purchase-frequency': `
WITH cust_orders AS (
    SELECT "CustomerKey", COUNT_BIG(DISTINCT "OrderKey") AS ord_cnt
    FROM ${S}
    GROUP BY "CustomerKey"
)
SELECT
    c."Continent",
    NULLIF(COUNT_BIG(CASE WHEN co.ord_cnt = 1 THEN 1 END), 0) AS "OneOrder",
    NULLIF(COUNT_BIG(CASE WHEN co.ord_cnt > 1 THEN 1 END), 0) AS "MultiOrder",
    CAST(NULLIF(COUNT_BIG(CASE WHEN co.ord_cnt > 1 THEN 1 END), 0) AS FLOAT) / NULLIF(CAST(COUNT_BIG(*) AS FLOAT), 0) AS "RepeatShare"
FROM cust_orders co
JOIN ${C} c ON c."CustomerKey" = co."CustomerKey"
GROUP BY c."Continent"
ORDER BY c."Continent"`,

    '24-top-20-customers-table': `
WITH cust AS (
    SELECT
        s."CustomerKey",
        SUM(s."Quantity" * s."NetPrice") AS "Sales",
        COUNT_BIG(DISTINCT s."OrderKey") AS "Orders",
        SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS "Margin"
    FROM ${S} s
    GROUP BY s."CustomerKey"
)
SELECT TOP (20)
    cu."CustomerKey",
    c."CountryFull",
    cu."Sales",
    cu."Orders",
    cu."Margin"
FROM cust cu
JOIN ${C} c ON c."CustomerKey" = cu."CustomerKey"
ORDER BY cu."Sales" DESC, cu."CustomerKey" ASC`,

    '25-year-over-year-with-slicer-treatas': `
WITH cur AS (
    SELECT
        p."CategoryName",
        c."Continent",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        SUM(s."Quantity" * s."UnitCost") AS cost
    FROM ${S} s
    JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    JOIN ${D} d ON d."Date" = s."OrderDate"
    WHERE d."Year" IN (2019, 2020)
      AND RTRIM(LOWER(p."Color")) IN ('black', 'silver', 'blue')
    GROUP BY p."CategoryName", c."Continent"
),
py AS (
    SELECT
        p."CategoryName",
        c."Continent",
        SUM(s."Quantity" * s."NetPrice") AS py_sales
    FROM ${S} s
    JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    JOIN ${D} d ON d."Date" = s."OrderDate"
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
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."Quarter", d."MonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "Quarter", "MonthNumber" FROM ${D}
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
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."Quarter", d."YearQuarterNumber"
),
yr AS (
    SELECT "Year", SUM(sales) AS sales FROM qtr GROUP BY "Year"
),
cal AS (
    SELECT DISTINCT "Year", "Quarter", "YearQuarterNumber" FROM ${D}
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
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber", d."YearMonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "MonthNumber", "YearMonthNumber" FROM ${D}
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
    (COALESCE("Sales", 0.0) - COALESCE("PM", 0.0)) / NULLIF("PM", 0) AS "MoMPct"
FROM grid
WHERE "Sales" IS NOT NULL OR "PM" IS NOT NULL
ORDER BY "Year", "MonthNumber"`,

    '29-cumulative-sales-running-total-all-time': `
WITH monthly AS (
    SELECT d."Year", d."MonthNumber", d."YearMonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
    GROUP BY d."Year", d."MonthNumber", d."YearMonthNumber"
),
cal AS (
    SELECT DISTINCT "Year", "MonthNumber", "YearMonthNumber" FROM ${D}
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
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
),
active AS (
    SELECT "Year", COUNT_BIG(*) AS active_cnt FROM cust_years GROUP BY "Year"
),
lost AS (
    SELECT prev."Year" + 1 AS "Year", COUNT_BIG(*) AS lost_cnt
    FROM cust_years prev
    LEFT JOIN cust_years cur
        ON cur."CustomerKey" = prev."CustomerKey" AND cur."Year" = prev."Year" + 1
    WHERE cur."CustomerKey" IS NULL
    GROUP BY prev."Year" + 1
),
cal_years AS (SELECT DISTINCT "Year" FROM ${D})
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
WITH ord_agg AS (
    SELECT
        c."Continent",
        c."Gender",
        MIN(s."OrderDate") AS "FirstOrder",
        MAX(s."OrderDate") AS "LastOrder",
        SUM(s."Quantity" * s."NetPrice") / NULLIF(CAST(COUNT_BIG(DISTINCT s."OrderKey") AS FLOAT), 0) AS "AvgOrder"
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    GROUP BY c."Continent", c."Gender"
),
cust_agg AS (
    SELECT
        c."Continent",
        c."Gender",
        COUNT_BIG(DISTINCT s."CustomerKey") AS "Customers"
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    GROUP BY c."Continent", c."Gender"
)
SELECT
    o."Continent",
    o."Gender",
    cu."Customers",
    o."FirstOrder",
    o."LastOrder",
    o."AvgOrder"
FROM ord_agg o
JOIN cust_agg cu
    ON o."Continent" = cu."Continent" AND o."Gender" = cu."Gender"
ORDER BY o."Continent", o."Gender"`,

    '32-same-store-sales-open-before-2018': `
WITH by_ds AS (
    SELECT "OrderDate", "StoreKey", SUM("Quantity" * "NetPrice") AS sales
    FROM ${S}
    GROUP BY "OrderDate", "StoreKey"
)
SELECT
    d."Year",
    SUM(b.sales) AS "AllStoreSales",
    SUM(CASE WHEN st."OpenDate" < CAST('2018-01-01' AS DATETIME2(6)) THEN b.sales END) AS "MatureStoreSales",
    SUM(CASE WHEN st."OpenDate" < CAST('2018-01-01' AS DATETIME2(6)) THEN b.sales END)
        / NULLIF(SUM(b.sales), 0) AS "MatureShare"
FROM by_ds b
LEFT JOIN ${D} d ON d."Date" = b."OrderDate"
LEFT JOIN ${ST} st ON st."StoreKey" = b."StoreKey"
GROUP BY d."Year"
ORDER BY d."Year"`,

    '33-product-price-tier-bucketing-switch': `
WITH by_prod AS (
    SELECT "ProductKey", SUM("Quantity" * "NetPrice") AS sales FROM ${S} GROUP BY "ProductKey"
)
SELECT
    p."CategoryName",
    SUM(CASE WHEN p."Price" < 100 THEN b.sales END) AS "Budget",
    SUM(CASE WHEN p."Price" >= 100 AND p."Price" < 500 THEN b.sales END) AS "MidRange",
    SUM(CASE WHEN p."Price" >= 500 THEN b.sales END) AS "Premium",
    SUM(b.sales) AS "Total"
FROM by_prod b
JOIN ${P} p ON p."ProductKey" = b."ProductKey"
GROUP BY p."CategoryName"
ORDER BY p."CategoryName"`,

    '34-isinscope-category-subcategory-rollup': `
WITH base AS (
    SELECT p."CategoryName", p."SubCategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", p."SubCategoryName"
),
cat_tot AS (
    SELECT "CategoryName", SUM(sales) AS cat_sales FROM base GROUP BY "CategoryName"
),
grand_tot AS (
    SELECT SUM(sales) AS all_sales FROM base
)
SELECT * FROM (
    SELECT b."CategoryName", b."SubCategoryName", CAST(0 AS BIT) AS "IsTotalCat", CAST(0 AS BIT) AS "IsTotalSub",
           b.sales AS "Sales", b.sales / NULLIF(ct.cat_sales, 0) AS "Share"
    FROM base b JOIN cat_tot ct ON ct."CategoryName" = b."CategoryName"
    UNION ALL
    SELECT ct."CategoryName", NULL, CAST(0 AS BIT), CAST(1 AS BIT),
           ct.cat_sales, ct.cat_sales / NULLIF(gt.all_sales, 0)
    FROM cat_tot ct CROSS JOIN grand_tot gt
    UNION ALL
    SELECT NULL, NULL, CAST(1 AS BIT), CAST(1 AS BIT), gt.all_sales, CAST(1.0 AS FLOAT)
    FROM grand_tot gt
) u
ORDER BY "IsTotalCat", "CategoryName", "IsTotalSub", "SubCategoryName"`,

    '35-rankx-skip-vs-dense-brands-by-margin': `
WITH brand_margin AS (
    SELECT p."Brand", SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS margin
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."Brand"
),
ranked AS (
    SELECT "Brand", sales, ROW_NUMBER() OVER (ORDER BY sales DESC, "Brand" ASC) AS rn
    FROM brand_sales
)
SELECT * FROM (
    SELECT "Brand", sales AS "Sales"
    FROM ranked WHERE rn <= 5
    UNION ALL
    SELECT 'Others' AS "Brand", SUM(CASE WHEN rn > 5 THEN sales END) AS "Sales"
    FROM ranked
) u
ORDER BY "Sales" DESC, "Brand"`,

    '37-window-3-month-moving-sum': `
WITH ym AS (
    SELECT d."YearMonthNumber", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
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
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    SUM(CASE WHEN p."Brand" = 'Contoso' THEN s."Quantity" * s."NetPrice" END) AS "Contoso",
    SUM(CASE WHEN p."Brand" = 'Fabrikam' THEN s."Quantity" * s."NetPrice" END) AS "Fabrikam",
    SUM(CASE WHEN p."Brand" = 'Litware' THEN s."Quantity" * s."NetPrice" END) AS "Litware",
    SUM(s."Quantity" * s."NetPrice") AS "AllBrands"
FROM ${S} s
LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
GROUP BY d."Year"
ORDER BY d."Year"`,

    '41-datesbetween-h1-vs-h2-2019': `
SELECT
    p."CategoryName",
    SUM(CASE WHEN s."OrderDate" >= CAST('2019-01-01' AS DATETIME2(6)) AND s."OrderDate" < CAST('2019-07-01' AS DATETIME2(6))
             THEN s."Quantity" * s."NetPrice" END) AS "H1_2019",
    SUM(CASE WHEN s."OrderDate" >= CAST('2019-07-01' AS DATETIME2(6)) AND s."OrderDate" < CAST('2020-01-01' AS DATETIME2(6))
             THEN s."Quantity" * s."NetPrice" END) AS "H2_2019"
FROM ${S} s
LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
WHERE s."OrderDate" >= CAST('2019-01-01' AS DATETIME2(6)) AND s."OrderDate" < CAST('2020-01-01' AS DATETIME2(6))
GROUP BY p."CategoryName"
ORDER BY p."CategoryName"`,

    '42-stdevx-and-varx-product-sales-by-category': `
WITH prod_sales AS (
    SELECT p."CategoryName", s."ProductKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", s."ProductKey"
)
SELECT
    "CategoryName",
    AVG(sales) AS "AvgProd",
    STDEV(sales) AS "StdProd",
    MIN(sales) AS "MinProd",
    MAX(sales) AS "MaxProd"
FROM prod_sales
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,

    '43-delivery-lead-time-avg-and-max-days': `
SELECT
    c."Continent",
    d."Year",
    COUNT_BIG(DISTINCT s."OrderKey") AS "Orders",
    AVG(CAST(DATEDIFF(DAY, s."OrderDate", s."DeliveryDate") AS FLOAT)) AS "AvgLeadDays",
    MAX(DATEDIFF(DAY, s."OrderDate", s."DeliveryDate")) AS "MaxLeadDays"
FROM ${S} s
LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
GROUP BY c."Continent", d."Year"
ORDER BY d."Year", c."Continent"`,

    '44-discount-impact-unitprice-vs-netprice': `
SELECT
    p."CategoryName",
    SUM(s."Quantity" * s."UnitPrice") AS "GrossSales",
    SUM(s."Quantity" * s."NetPrice") AS "NetSales",
    SUM(s."Quantity" * (s."UnitPrice" - s."NetPrice")) AS "DiscountAmt",
    SUM(s."Quantity" * (s."UnitPrice" - s."NetPrice")) / NULLIF(SUM(s."Quantity" * s."UnitPrice"), 0) AS "DiscountPct"
FROM ${S} s
LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
GROUP BY p."CategoryName"
ORDER BY "DiscountAmt" DESC, p."CategoryName"`,

    '45-top-category-per-continent-selectedvalue': `
WITH cont_cat AS (
    SELECT c."Continent", p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${C} c ON c."CustomerKey" = s."CustomerKey"
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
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
    MAX(CASE WHEN rn = 1 THEN "CategoryName" END) AS "TopCategory",
    MAX(CASE WHEN rn = 1 THEN sales END) AS "TopCatSales"
FROM ranked
GROUP BY "Continent"
ORDER BY "Continent"`,

    '46-basket-three-way-category-overlap': `
WITH cust_flags AS (
    SELECT
        s."CustomerKey",
        MAX(CASE WHEN p."CategoryName" = 'Audio' THEN 1 ELSE 0 END) AS has_audio,
        MAX(CASE WHEN p."CategoryName" = 'Computers' THEN 1 ELSE 0 END) AS has_comp,
        MAX(CASE WHEN p."CategoryName" = 'Cell phones' THEN 1 ELSE 0 END) AS has_phone
    FROM ${S} s
    JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    WHERE p."CategoryName" IN ('Audio', 'Computers', 'Cell phones')
    GROUP BY s."CustomerKey"
)
SELECT
    NULLIF(COUNT_BIG(CASE WHEN has_audio = 1 THEN 1 END), 0) AS "Audio",
    NULLIF(COUNT_BIG(CASE WHEN has_comp = 1 THEN 1 END), 0) AS "Computers",
    NULLIF(COUNT_BIG(CASE WHEN has_audio = 1 AND has_comp = 1 THEN 1 END), 0) AS "AudioAndComputers",
    NULLIF(COUNT_BIG(CASE WHEN has_audio = 1 AND has_comp = 1 AND has_phone = 1 THEN 1 END), 0) AS "AllThree"
FROM cust_flags`,

    '47-customer-lifetime-value-buckets': `
WITH cust_sales AS (
    SELECT "CustomerKey", SUM("Quantity" * "NetPrice") AS sales
    FROM ${S}
    GROUP BY "CustomerKey"
)
SELECT
    c."Continent",
    NULLIF(COUNT_BIG(CASE WHEN cs.sales > 0 AND cs.sales < 1000 THEN 1 END), 0) AS "Bronze",
    NULLIF(COUNT_BIG(CASE WHEN cs.sales >= 1000 AND cs.sales < 5000 THEN 1 END), 0) AS "Silver",
    NULLIF(COUNT_BIG(CASE WHEN cs.sales >= 5000 THEN 1 END), 0) AS "Gold"
FROM cust_sales cs
JOIN ${C} c ON c."CustomerKey" = cs."CustomerKey"
GROUP BY c."Continent"
ORDER BY c."Continent"`,

    '48-dayofweek-sales-share-matrix': `
WITH dow AS (
    SELECT
        d."DayofWeekNumber",
        d."DayofWeek",
        SUM(s."Quantity" * s."NetPrice") AS sales,
        COUNT_BIG(DISTINCT s."OrderKey") AS orders
    FROM ${S} s
    LEFT JOIN ${D} d ON d."Date" = s."OrderDate"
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
FROM ${S} s
    LEFT JOIN ${ST} st ON st."StoreKey" = s."StoreKey"
GROUP BY st."CountryName", s."CurrencyCode"
ORDER BY st."CountryName", s."CurrencyCode"`,

    '50-pareto-80pct-product-count-by-category': `
WITH prod_sales AS (
    SELECT p."CategoryName", s."ProductKey", SUM(s."Quantity" * s."NetPrice") AS sales
    FROM ${S} s
    LEFT JOIN ${P} p ON p."ProductKey" = s."ProductKey"
    GROUP BY p."CategoryName", s."ProductKey"
),
ranked AS (
    SELECT
        "CategoryName",
        sales,
        COUNT_BIG(*) OVER (PARTITION BY "CategoryName") AS total_prods,
        RANK() OVER (PARTITION BY "CategoryName" ORDER BY sales DESC) AS rnk
    FROM prod_sales
),
cut AS (
    SELECT
        "CategoryName",
        sales,
        total_prods,
        rnk,
        CASE WHEN CAST(FLOOR(total_prods * 0.2) AS BIGINT) < 1 THEN CAST(1 AS BIGINT)
             ELSE CAST(FLOOR(total_prods * 0.2) AS BIGINT) END AS top_n
    FROM ranked
)
SELECT
    "CategoryName",
    MAX(total_prods) AS "TotalProducts",
    SUM(CASE WHEN rnk <= top_n THEN sales END) AS "Top20PctSales",
    SUM(CASE WHEN rnk <= top_n THEN sales END) / NULLIF(SUM(sales), 0) AS "Top20PctShare"
FROM cut
GROUP BY "CategoryName"
ORDER BY "CategoryName"`,
  };
}
