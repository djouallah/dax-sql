// Canonical SQLBI DAX Patterns benchmark queries over SQLBI's Contoso V2 dataset
// (https://github.com/sql-bi/Contoso-Data-Generator-V2-Data, MIT License;
// patterns inspired by https://www.daxpatterns.com/).
export const QUERIES = [
  {
    id: '01-sales-by-category-year',
    group: 'Aggregation',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    'Date'[Year],
    "Sales", [Sales Amount],
    "Margin", [Margin],
    "MarginPct", [Margin %],
    "Qty", [Total Quantity]
)
ORDER BY 'Date'[Year], 'Product'[CategoryName]`,
  },
  {
    id: '02-sales-by-continent-brand-quarter',
    group: 'Aggregation',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    'Product'[Brand],
    'Date'[YearQuarter],
    "Sales", [Sales Amount],
    "Orders", [Orders],
    "Customers", [Active Customers]
)
ORDER BY 'Date'[YearQuarter], 'Customer'[Continent], 'Product'[Brand]`,
  },
  {
    id: '03-time-intel-ytd-py-yoy',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Sales", [Sales Amount],
    "YTD", [Sales YTD],
    "PY", [Sales PY],
    "YoY", [Sales YoY],
    "YoYPct", [Sales YoY %]
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '04-time-intel-mat-by-category',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    'Date'[Year],
    'Date'[Quarter],
    "Sales", [Sales Amount],
    "MAT", [Sales MAT],
    "YoYPct", [Sales YoY %]
)
ORDER BY 'Date'[Year], 'Date'[Quarter], 'Product'[CategoryName]`,
  },
  {
    id: '05-userelationship-ordered-vs-delivered',
    group: 'Relationships',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Ordered", [Sales Amount],
    "Delivered", [Sales Delivered],
    "Diff", [Sales Amount] - [Sales Delivered]
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '06-events-in-progress-open-orders',
    group: 'Events in progress',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Orders", [Orders],
    "OpenOrders", [Open Orders]
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '07-new-and-returning-customers-by-year',
    group: 'New & returning customers',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    "Active", [Active Customers],
    "New", [New Customers],
    "Returning", [Returning Customers]
)
ORDER BY 'Date'[Year]`,
  },
  {
    id: '08-new-and-returning-by-continent',
    group: 'New & returning customers',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    'Date'[Year],
    "Active", [Active Customers],
    "New", [New Customers],
    "Returning", [Returning Customers]
)
ORDER BY 'Date'[Year], 'Customer'[Continent]`,
  },
  {
    id: '09-abc-pareto-category-cumulative-share',
    group: 'ABC / Pareto',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "Sales", [Sales Amount],
    "CumSales",
        VAR cur = [Sales Amount]
        RETURN SUMX(FILTER(ALL('Product'[CategoryName]), [Sales Amount] >= cur), [Sales Amount]),
    "CumShare",
        VAR cur = [Sales Amount]
        VAR tot = CALCULATE([Sales Amount], ALL('Product'[CategoryName]))
        RETURN DIVIDE(SUMX(FILTER(ALL('Product'[CategoryName]), [Sales Amount] >= cur), [Sales Amount]), tot)
)
ORDER BY [Sales] DESC, 'Product'[CategoryName]`,
  },
  {
    id: '10-abc-classification-brands',
    group: 'ABC / Pareto',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[Brand],
    "Sales", [Sales Amount],
    "ABC",
        VAR cur = [Sales Amount]
        VAR tot = CALCULATE([Sales Amount], ALL('Product'[Brand]))
        VAR pct = DIVIDE(SUMX(FILTER(ALL('Product'[Brand]), [Sales Amount] >= cur), [Sales Amount]), tot)
        RETURN IF(pct <= 0.7, "A", IF(pct <= 0.9, "B", "C"))
)
ORDER BY [Sales] DESC, 'Product'[Brand]`,
  },
  {
    id: '11-rankx-dense-subcategory-within-category',
    group: 'Ranking',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    'Product'[SubCategoryName],
    "Sales", [Sales Amount],
    "RankInCat", RANKX(ALL('Product'[SubCategoryName]), [Sales Amount], , DESC, Dense),
    "ShareOfCat", DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLSELECTED('Product'[SubCategoryName])))
)
ORDER BY 'Product'[CategoryName], [RankInCat], 'Product'[SubCategoryName]`,
  },
  {
    id: '12-topn-products-per-category-share',
    group: 'TopN',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "TotalSales", [Sales Amount],
    "Top10Products", CALCULATE([Sales Amount], TOPN(10, VALUES('Product'[ProductKey]), [Sales Amount], DESC)),
    "Top10Share", DIVIDE(CALCULATE([Sales Amount], TOPN(10, VALUES('Product'[ProductKey]), [Sales Amount], DESC)), [Sales Amount])
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '13-basket-cross-sell-categories',
    group: 'Basket analysis',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "Customers", [Active Customers],
    "AlsoBoughtAudio",
        VAR cur = VALUES('Sales'[CustomerKey])
        VAR audio = CALCULATETABLE(VALUES('Sales'[CustomerKey]), REMOVEFILTERS('Product'), 'Product'[CategoryName] = "Audio")
        RETURN COUNTROWS(INTERSECT(cur, audio))
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '14-currency-conversion-usd-by-currency',
    group: 'Currency conversion',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Sales'[CurrencyCode],
    'Date'[Year],
    "LocalSales", [Sales Amount],
    "USDSales", [Sales in USD],
    "Orders", [Orders]
)
ORDER BY 'Date'[Year], 'Sales'[CurrencyCode]`,
  },
  {
    id: '15-dynamic-customer-age-segments',
    group: 'Dynamic segmentation',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    "Under30", CALCULATE([Sales Amount], 'Customer'[Age] < 30),
    "Age30to50", CALCULATE([Sales Amount], 'Customer'[Age] >= 30 && 'Customer'[Age] <= 50),
    "Over50", CALCULATE([Sales Amount], 'Customer'[Age] > 50),
    "AvgOrder", [Avg Order Value]
)
ORDER BY 'Customer'[Continent]`,
  },
  {
    id: '16-rollup-matrix-continent-category',
    group: 'Rollup / matrix',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    ROLLUPADDISSUBTOTAL('Customer'[Continent], "IsTotalContinent"),
    ROLLUPADDISSUBTOTAL('Product'[CategoryName], "IsTotalCategory"),
    "Sales", [Sales Amount],
    "MarginPct", [Margin %],
    "YoYPct", [Sales YoY %]
)
ORDER BY [IsTotalContinent], 'Customer'[Continent], [IsTotalCategory], 'Product'[CategoryName]`,
  },
  {
    id: '17-store-performance-sales-per-sqm',
    group: 'Store analytics',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Store'[CountryName],
    'Store'[Status],
    "Stores", DISTINCTCOUNT('Store'[StoreKey]),
    "Sales", [Sales Amount],
    "SalesPerSqm", DIVIDE([Sales Amount], SUM('Store'[SquareMeters]))
)
ORDER BY 'Store'[CountryName], 'Store'[Status]`,
  },
  {
    id: '18-moving-3m-average-sales',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Sales", [Sales Amount],
    "Sales3M", CALCULATE([Sales Amount], DATESINPERIOD('Date'[Date], MAX('Date'[Date]), -3, MONTH)),
    "AvgMonthly3M", AVERAGEX(DATESINPERIOD('Date'[Date], MAX('Date'[Date]), -3, MONTH), [Sales Amount])
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '19-percentile-and-median-by-subcategory',
    group: 'Statistical',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "Sales", [Sales Amount],
    "MedSubcat", MEDIANX(VALUES('Product'[SubCategoryName]), [Sales Amount]),
    "P90Subcat", PERCENTILEX.INC(VALUES('Product'[SubCategoryName]), [Sales Amount], 0.9)
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '20-high-value-customers-filter-having',
    group: 'Customer analytics',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[CountryFull],
    "TotalCust", [Active Customers],
    "HighValueCust", COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Sales Amount] > 5000)),
    "HighValueSales", SUMX(FILTER(VALUES('Customer'[CustomerKey]), [Sales Amount] > 5000), [Sales Amount])
)
ORDER BY [HighValueSales] DESC, 'Customer'[CountryFull]`,
  },
  {
    id: '21-format-and-top-brands-concatenatex',
    group: 'Formatting & text',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "FmtSales", FORMAT([Sales Amount], "$#,##0.00"),
    "FmtMargin", FORMAT([Margin %], "0.0%"),
    "Top3Brands", CONCATENATEX(
        TOPN(3, VALUES('Product'[Brand]), [Sales Amount], DESC, 'Product'[Brand], ASC),
        'Product'[Brand] & " (" & FORMAT([Sales Amount], "#,##0") & ")",
        ", ",
        [Sales Amount], DESC, 'Product'[Brand], ASC
    )
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '22-working-day-vs-weekend-sales',
    group: 'Calendar',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[WorkingDay],
    "Sales", [Sales Amount],
    "Orders", [Orders],
    "AvgOrder", [Avg Order Value]
)
ORDER BY 'Date'[Year], 'Date'[WorkingDay]`,
  },
  {
    id: '23-repeat-purchase-frequency',
    group: 'Customer analytics',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    "OneOrder", COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Orders] = 1)),
    "MultiOrder", COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Orders] > 1)),
    "RepeatShare", DIVIDE(COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Orders] > 1)), [Active Customers])
)
ORDER BY 'Customer'[Continent]`,
  },
  {
    id: '24-top-20-customers-table',
    group: 'TopN',
    dax: `EVALUATE
TOPN(
    20,
    SUMMARIZECOLUMNS(
        'Customer'[CustomerKey],
        'Customer'[CountryFull],
        "Sales", [Sales Amount],
        "Orders", [Orders],
        "Margin", [Margin]
    ),
    [Sales], DESC, 'Customer'[CustomerKey], ASC
)
ORDER BY [Sales] DESC, 'Customer'[CustomerKey]`,
  },
  {
    id: '25-year-over-year-with-slicer-treatas',
    group: 'Slicers & filters',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    'Customer'[Continent],
    TREATAS({ 2019, 2020 }, 'Date'[Year]),
    TREATAS({ "Black", "Silver", "Blue" }, 'Product'[Color]),
    "Sales", [Sales Amount],
    "PY", [Sales PY],
    "YoYPct", [Sales YoY %],
    "MarginPct", [Margin %]
)
ORDER BY 'Product'[CategoryName], 'Customer'[Continent]`,
  },
];
