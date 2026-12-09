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
  {
    id: '26-time-intel-qtd-mtd-by-month',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Sales", [Sales Amount],
    "QTD", CALCULATE([Sales Amount], DATESQTD('Date'[Date])),
    "MTD", CALCULATE([Sales Amount], DATESMTD('Date'[Date]))
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '27-parallelperiod-prev-quarter-and-year',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[Quarter],
    "Sales", [Sales Amount],
    "PrevQtr", CALCULATE([Sales Amount], PARALLELPERIOD('Date'[Date], -1, QUARTER)),
    "PrevYr", CALCULATE([Sales Amount], PARALLELPERIOD('Date'[Date], -1, YEAR))
)
ORDER BY 'Date'[Year], 'Date'[Quarter]`,
  },
  {
    id: '28-dateadd-minus-1-month-mom-growth',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Sales", [Sales Amount],
    "PM", CALCULATE([Sales Amount], DATEADD('Date'[Date], -1, MONTH)),
    "MoMPct", DIVIDE([Sales Amount] - CALCULATE([Sales Amount], DATEADD('Date'[Date], -1, MONTH)), CALCULATE([Sales Amount], DATEADD('Date'[Date], -1, MONTH)))
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '29-cumulative-sales-running-total-all-time',
    group: 'Cumulative total',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    'Date'[MonthNumber],
    "Sales", [Sales Amount],
    "CumSales",
        VAR d = MAX('Date'[Date])
        RETURN CALCULATE([Sales Amount], FILTER(ALL('Date'[Date]), 'Date'[Date] <= d))
)
ORDER BY 'Date'[Year], 'Date'[MonthNumber]`,
  },
  {
    id: '30-lost-customers-churn-by-year',
    group: 'New & returning customers',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    "Active", [Active Customers],
    "LostFromPrevYr",
        VAR cur = VALUES('Sales'[CustomerKey])
        VAR prev = CALCULATETABLE(VALUES('Sales'[CustomerKey]), SAMEPERIODLASTYEAR('Date'[Date]))
        RETURN COUNTROWS(EXCEPT(prev, cur))
)
ORDER BY 'Date'[Year]`,
  },
  {
    id: '31-customer-first-and-last-order-year',
    group: 'Customer analytics',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    'Customer'[Gender],
    "Customers", [Active Customers],
    "FirstOrder", MIN('Sales'[OrderDate]),
    "LastOrder", MAX('Sales'[OrderDate]),
    "AvgOrder", [Avg Order Value]
)
ORDER BY 'Customer'[Continent], 'Customer'[Gender]`,
  },
  {
    id: '32-same-store-sales-open-before-2018',
    group: 'Store analytics',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    "AllStoreSales", [Sales Amount],
    "MatureStoreSales", CALCULATE([Sales Amount], 'Store'[OpenDate] < DATE(2018, 1, 1)),
    "MatureShare", DIVIDE(CALCULATE([Sales Amount], 'Store'[OpenDate] < DATE(2018, 1, 1)), [Sales Amount])
)
ORDER BY 'Date'[Year]`,
  },
  {
    id: '33-product-price-tier-bucketing-switch',
    group: 'Dynamic segmentation',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "Budget", CALCULATE([Sales Amount], 'Product'[Price] < 100),
    "MidRange", CALCULATE([Sales Amount], 'Product'[Price] >= 100 && 'Product'[Price] < 500),
    "Premium", CALCULATE([Sales Amount], 'Product'[Price] >= 500),
    "Total", [Sales Amount]
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '34-isinscope-category-subcategory-rollup',
    group: 'Rollup / matrix',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    ROLLUPADDISSUBTOTAL('Product'[CategoryName], "IsTotalCat", 'Product'[SubCategoryName], "IsTotalSub"),
    "Sales", [Sales Amount],
    "Share",
        IF(
            ISINSCOPE('Product'[SubCategoryName]),
            DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLSELECTED('Product'[SubCategoryName]))),
            IF(
                ISINSCOPE('Product'[CategoryName]),
                DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLSELECTED('Product'[CategoryName]))),
                1
            )
        )
)
ORDER BY [IsTotalCat], 'Product'[CategoryName], [IsTotalSub], 'Product'[SubCategoryName]`,
  },
  {
    id: '35-rankx-skip-vs-dense-brands-by-margin',
    group: 'Ranking',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[Brand],
    "Margin", [Margin],
    "RankSkip", RANKX(ALL('Product'[Brand]), [Margin], , DESC, Skip),
    "RankDense", RANKX(ALL('Product'[Brand]), [Margin], , DESC, Dense)
)
ORDER BY [RankDense], 'Product'[Brand]`,
  },
  {
    id: '36-top-5-brands-plus-others-summary',
    group: 'TopN',
    dax: `EVALUATE
VAR Top5 = TOPN(5, SUMMARIZECOLUMNS('Product'[Brand], "Sales", [Sales Amount]), [Sales], DESC, 'Product'[Brand], ASC)
VAR Top5Sales = SUMX(Top5, [Sales])
VAR AllSales = CALCULATE([Sales Amount], ALL('Product'[Brand]))
RETURN
UNION(
    SELECTCOLUMNS(Top5, "Brand", 'Product'[Brand], "Sales", [Sales]),
    ROW("Brand", "Others", "Sales", AllSales - Top5Sales)
)
ORDER BY [Sales] DESC, [Brand]`,
  },
  {
    id: '37-window-3-month-moving-sum',
    group: 'Window functions',
    dax: `EVALUATE
ADDCOLUMNS(
    SUMMARIZECOLUMNS('Date'[YearMonthNumber], "Sales", [Sales Amount]),
    "Roll3M",
        SUMX(
            WINDOW(-2, REL, 0, REL, SUMMARIZECOLUMNS('Date'[YearMonthNumber], "Sales", [Sales Amount]), ORDERBY('Date'[YearMonthNumber], ASC)),
            [Sales]
        )
)
ORDER BY 'Date'[YearMonthNumber]`,
  },
  {
    id: '38-offset-previous-year-sales-by-category',
    group: 'Window functions',
    dax: `EVALUATE
VAR Base = SUMMARIZECOLUMNS('Product'[CategoryName], 'Date'[Year], "Sales", [Sales Amount])
RETURN
ADDCOLUMNS(
    Base,
    "PrevYearSales",
        SUMX(
            OFFSET(-1, Base, ORDERBY('Date'[Year], ASC), , PARTITIONBY('Product'[CategoryName])),
            [Sales]
        )
)
ORDER BY 'Product'[CategoryName], 'Date'[Year]`,
  },
  {
    id: '39-allexcept-category-share-across-colors',
    group: 'Filter context',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    'Product'[Color],
    "Sales", [Sales Amount],
    "CatTotal", CALCULATE([Sales Amount], ALLEXCEPT('Product', 'Product'[CategoryName])),
    "ColorShare", DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLEXCEPT('Product', 'Product'[CategoryName])))
)
ORDER BY 'Product'[CategoryName], [Sales] DESC, 'Product'[Color]`,
  },
  {
    id: '40-keepfilters-multi-brand-comparison',
    group: 'Filter context',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[Year],
    "Contoso", CALCULATE([Sales Amount], KEEPFILTERS('Product'[Brand] = "Contoso")),
    "Fabrikam", CALCULATE([Sales Amount], KEEPFILTERS('Product'[Brand] = "Fabrikam")),
    "Litware", CALCULATE([Sales Amount], KEEPFILTERS('Product'[Brand] = "Litware")),
    "AllBrands", [Sales Amount]
)
ORDER BY 'Date'[Year]`,
  },
  {
    id: '41-datesbetween-h1-vs-h2-2019',
    group: 'Time intelligence',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "H1_2019", CALCULATE([Sales Amount], DATESBETWEEN('Date'[Date], DATE(2019, 1, 1), DATE(2019, 6, 30))),
    "H2_2019", CALCULATE([Sales Amount], DATESBETWEEN('Date'[Date], DATE(2019, 7, 1), DATE(2019, 12, 31)))
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '42-stdevx-and-varx-product-sales-by-category',
    group: 'Statistical',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "AvgProd", AVERAGEX(VALUES('Product'[ProductKey]), [Sales Amount]),
    "StdProd", STDEVX.S(VALUES('Product'[ProductKey]), [Sales Amount]),
    "MinProd", MINX(VALUES('Product'[ProductKey]), [Sales Amount]),
    "MaxProd", MAXX(VALUES('Product'[ProductKey]), [Sales Amount])
)
ORDER BY 'Product'[CategoryName]`,
  },
  {
    id: '43-delivery-lead-time-avg-and-max-days',
    group: 'Calendar',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    'Date'[Year],
    "Orders", [Orders],
    "AvgLeadDays", AVERAGEX('Sales', DATEDIFF('Sales'[OrderDate], 'Sales'[DeliveryDate], DAY)),
    "MaxLeadDays", MAXX('Sales', DATEDIFF('Sales'[OrderDate], 'Sales'[DeliveryDate], DAY))
)
ORDER BY 'Date'[Year], 'Customer'[Continent]`,
  },
  {
    id: '44-discount-impact-unitprice-vs-netprice',
    group: 'Aggregation',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "GrossSales", SUMX('Sales', 'Sales'[Quantity] * 'Sales'[UnitPrice]),
    "NetSales", [Sales Amount],
    "DiscountAmt", SUMX('Sales', 'Sales'[Quantity] * ('Sales'[UnitPrice] - 'Sales'[NetPrice])),
    "DiscountPct", DIVIDE(SUMX('Sales', 'Sales'[Quantity] * ('Sales'[UnitPrice] - 'Sales'[NetPrice])), SUMX('Sales', 'Sales'[Quantity] * 'Sales'[UnitPrice]))
)
ORDER BY [DiscountAmt] DESC, 'Product'[CategoryName]`,
  },
  {
    id: '45-top-category-per-continent-selectedvalue',
    group: 'TopN',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    "TotalSales", [Sales Amount],
    "TopCategory", MAXX(TOPN(1, VALUES('Product'[CategoryName]), [Sales Amount], DESC, 'Product'[CategoryName], ASC), 'Product'[CategoryName]),
    "TopCatSales", MAXX(TOPN(1, VALUES('Product'[CategoryName]), [Sales Amount], DESC, 'Product'[CategoryName], ASC), [Sales Amount])
)
ORDER BY 'Customer'[Continent]`,
  },
  {
    id: '46-basket-three-way-category-overlap',
    group: 'Basket analysis',
    dax: `EVALUATE
VAR AudioCust = CALCULATETABLE(VALUES('Sales'[CustomerKey]), 'Product'[CategoryName] = "Audio")
VAR CompCust = CALCULATETABLE(VALUES('Sales'[CustomerKey]), 'Product'[CategoryName] = "Computers")
VAR PhoneCust = CALCULATETABLE(VALUES('Sales'[CustomerKey]), 'Product'[CategoryName] = "Cell phones")
RETURN
ROW(
    "Audio", COUNTROWS(AudioCust),
    "Computers", COUNTROWS(CompCust),
    "AudioAndComputers", COUNTROWS(INTERSECT(AudioCust, CompCust)),
    "AllThree", COUNTROWS(INTERSECT(INTERSECT(AudioCust, CompCust), PhoneCust))
)`,
  },
  {
    id: '47-customer-lifetime-value-buckets',
    group: 'Dynamic segmentation',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Customer'[Continent],
    "Bronze", COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Sales Amount] > 0 && [Sales Amount] < 1000)),
    "Silver", COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Sales Amount] >= 1000 && [Sales Amount] < 5000)),
    "Gold", COUNTROWS(FILTER(VALUES('Customer'[CustomerKey]), [Sales Amount] >= 5000))
)
ORDER BY 'Customer'[Continent]`,
  },
  {
    id: '48-dayofweek-sales-share-matrix',
    group: 'Calendar',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Date'[DayofWeekNumber],
    'Date'[DayofWeek],
    "Sales", [Sales Amount],
    "Orders", [Orders],
    "ShareOfWeek", DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALL('Date'[DayofWeekNumber], 'Date'[DayofWeek])))
)
ORDER BY 'Date'[DayofWeekNumber]`,
  },
  {
    id: '49-store-country-currency-mix',
    group: 'Currency conversion',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Store'[CountryName],
    'Sales'[CurrencyCode],
    "LocalSales", [Sales Amount],
    "USDSales", [Sales in USD],
    "AvgRate", AVERAGE('Sales'[ExchangeRate])
)
ORDER BY 'Store'[CountryName], 'Sales'[CurrencyCode]`,
  },
  {
    id: '50-pareto-80pct-product-count-by-category',
    group: 'ABC / Pareto',
    dax: `EVALUATE
SUMMARIZECOLUMNS(
    'Product'[CategoryName],
    "TotalProducts", DISTINCTCOUNT('Sales'[ProductKey]),
    "Top20PctSales",
        VAR n = MAX(1, INT(DISTINCTCOUNT('Sales'[ProductKey]) * 0.2))
        RETURN CALCULATE([Sales Amount], TOPN(n, VALUES('Product'[ProductKey]), [Sales Amount], DESC)),
    "Top20PctShare",
        VAR n = MAX(1, INT(DISTINCTCOUNT('Sales'[ProductKey]) * 0.2))
        RETURN DIVIDE(CALCULATE([Sales Amount], TOPN(n, VALUES('Product'[ProductKey]), [Sales Amount], DESC)), [Sales Amount])
)
ORDER BY 'Product'[CategoryName]`,
  },
];
