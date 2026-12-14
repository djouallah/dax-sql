// The queries the site compiles, live, with the compiler on main. They run over the Contoso V2
// semantic model in docs/contoso-v2.js (same schema as the 10M SQLBI benchmark: Sales, Product,
// Customer, Store, Date, CurrencyExchange).

// The problem, in five steps: a question in SQL, the next question, the model written once,
// the question as names, and the SQL it compiles to. The hand-written SQL is labelled as such
// on the page; the rest is compiled in the browser.
const sql1 = `SELECT d."Year", SUM(s."Quantity" * s."NetPrice") AS "Sales"
FROM "sales" AS s
JOIN "date" AS d ON d."Date" = s."OrderDate"
GROUP BY d."Year"
ORDER BY d."Year"`;

const sql2 = `SELECT d."Year",
  SUM(s."Quantity" * s."NetPrice") AS "Sales",
  SUM(CASE WHEN p."CategoryName" = 'Audio' THEN s."Quantity" * s."NetPrice" END) AS "Audio",
  SUM(CASE WHEN p."CategoryName" = 'Audio' THEN s."Quantity" * s."NetPrice" END)
    / NULLIF(SUM(s."Quantity" * s."NetPrice"), 0) AS "Audio share"
FROM "sales" AS s
JOIN "date" AS d ON d."Date" = s."OrderDate"
JOIN "product" AS p ON p."ProductKey" = s."ProductKey"
GROUP BY d."Year"
ORDER BY d."Year"`;

const dax2 = `EVALUATE
SUMMARIZECOLUMNS (
    'Date'[Year],
    "Sales", [Sales Amount],
    "Audio",
        CALCULATE (
            [Sales Amount],
            'Product'[CategoryName] = "Audio"
        ),
    "Audio share",
        DIVIDE (
            CALCULATE (
                [Sales Amount],
                'Product'[CategoryName] = "Audio"
            ),
            [Sales Amount]
        )
)
ORDER BY
    'Date'[Year]`;

const checks2 = [
  'Sales meets Date on OrderDate, not DeliveryDate',
  'Sales meets Product on ProductKey',
  'a join that repeats a sale counts it twice',
  '"Audio" is the same filter in every column that needs it',
  '"Sales Amount" is SUMX(Sales, Quantity * NetPrice) every time',
];

export const problem = [
  {
    title: 'A question in SQL',
    lang: 'sql', write: sql1, sql: sql1,
    checks: ['Sales meets Date on OrderDate, not DeliveryDate', 'group by the year', '"Sales Amount" is SUM(Quantity * NetPrice)'],
    say: 'Sales by year. In SQL you write the whole query: the join, the group, the sum. It is exact, and this one is easy.',
  },
  {
    title: 'The next question',
    lang: 'sql', write: sql2, sql: sql2,
    checks: checks2,
    say: 'Now Audio beside all sales, and its share. The whole query again: another join, a filter, a safe division. Still exact, but every question restates how the tables meet and what "Sales Amount" means, and each new line is one more place to get it wrong.',
  },
  {
    title: 'A semantic model writes it once',
    lang: 'model',
    rels: ['Sales_OrderDate', 'Sales_Product'],
    measures: ['Sales Amount'],
    checks: ['how Sales meets Date', 'how Sales meets Product', 'what "Sales Amount" means'],
    say: 'A semantic model holds the parts every question repeats: how the tables meet (the relationships) and what the numbers mean (the measures). They are written once, next to the data.',
  },
  {
    title: 'Then a question is just names',
    lang: 'dax', write: dax2, dax: dax2,
    checks: checks2,
    say: 'The same question, asked by name: the year, [Sales Amount], and a filter on CategoryName. No joins in it. The model knows how Product and Date reach Sales, so the query only says what it wants.',
  },
  {
    title: 'Why not let AI write it?',
    lang: 'sql', write: sql2, sql: sql2, who: 'llm',
    writeHead: 'What an LLM might write, at run time',
    rightHead: 'What it must get right, every time it is asked',
    checks: checks2,
    say: 'Modern LLMs can write this SQL at run time, and they are often right. Often is not always, and a wrong query still returns numbers that look fine. From here it is opinion. Some people think that means we no longer need a compiler. My view: turning names into SQL is a deterministic problem, like arithmetic, and AI is the least efficient way to solve a deterministic problem. Nobody asks an LLM to add up a column; they give it a calculator. A compiler is that calculator: let AI pick the names, and let the compiler write the SQL.',
  },
];

// The playground's examples over Contoso V2: each entry is [name, semanticSqlOrDax, dax?].
// Keeping semantic SQL in slot [1] preserves Ossie Layer 3 + pipeline.js tour compatibility while
// giving the Playground's [DAX | Semantic SQL] input tabs clean, idiomatic queries in both languages.
export const playground = [
  ['Sales by year',
`SELECT "Date".Year,
  AGG("Sales Amount") AS sales,
  AGG(Margin) AS margin,
  AGG(Orders) AS orders
FROM contoso
GROUP BY ALL
ORDER BY Year`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Date'[Year],
    "Sales", [Sales Amount],
    "Margin", [Margin],
    "Orders", [Orders]
)
ORDER BY
    'Date'[Year]`],
  ['Measures that change the filter',
`SELECT "Date".Year, "Date".MonthNumber,
  AGG("Sales Amount") AS sales,
  AGG("Sales YTD") AS ytd,
  AGG("Sales PY") AS py,
  AGG("Sales YoY %") AS yoy_pct
FROM contoso
GROUP BY ALL
ORDER BY Year, MonthNumber`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Date'[Year],
    'Date'[MonthNumber],
    "Sales", [Sales Amount],
    "YTD", [Sales YTD],
    "PY", [Sales PY],
    "YoY %", [Sales YoY %]
)
ORDER BY
    'Date'[Year],
    'Date'[MonthNumber]`],
  ['Filters',
`SELECT Product.CategoryName, Product.Color,
  AGG("Sales Amount") AS sales,
  AGG(Orders) AS orders
FROM contoso
WHERE Customer.Continent IN ('Europe', 'North America')
GROUP BY ALL`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Product'[CategoryName],
    'Product'[Color],
    FILTER (
        VALUES ( 'Customer'[Continent] ),
        'Customer'[Continent] IN { "Europe", "North America" }
    ),
    "Sales", [Sales Amount],
    "Orders", [Orders]
)
ORDER BY
    'Product'[CategoryName],
    'Product'[Color]`],
  ['Inactive relationship (Ordered vs Delivered)',
`SELECT "Date".Year, "Date".MonthNumber,
  AGG("Sales Amount") AS ordered,
  AGG("Sales Delivered") AS delivered
FROM contoso
GROUP BY ALL
ORDER BY Year, MonthNumber`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Date'[Year],
    'Date'[MonthNumber],
    "Ordered", [Sales Amount],
    "Delivered", [Sales Delivered]
)
ORDER BY
    'Date'[Year],
    'Date'[MonthNumber]`],
  ['Events in progress (Open Orders)',
`SELECT "Date".Year, "Date".MonthNumber,
  AGG(Orders) AS placed,
  AGG("Open Orders") AS open_orders
FROM contoso
GROUP BY ALL
ORDER BY Year, MonthNumber`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Date'[Year],
    'Date'[MonthNumber],
    "Placed", [Orders],
    "Open Orders", [Open Orders]
)
ORDER BY
    'Date'[Year],
    'Date'[MonthNumber]`],
  ['New vs returning customers',
`SELECT "Date".Year,
  AGG("Active Customers") AS active,
  AGG("New Customers") AS new_cust,
  AGG("Returning Customers") AS returning_cust
FROM contoso
GROUP BY ALL`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Date'[Year],
    "Active", [Active Customers],
    "New", [New Customers],
    "Returning", [Returning Customers]
)
ORDER BY
    'Date'[Year]`],
  ['Top products',
`SELECT Product.ProductName,
  AGG("Sales Amount") AS sales,
  AGG("Margin %") AS margin_pct
FROM contoso
GROUP BY ALL
ORDER BY sales DESC
FETCH FIRST 5 ROWS WITH TIES`,
`EVALUATE
TOPN (
    5,
    SUMMARIZECOLUMNS (
        'Product'[ProductName],
        "Sales", [Sales Amount],
        "Margin %", [Margin %]
    ),
    [Sales],
    DESC
)
ORDER BY
    [Sales] DESC`],
  ['Subtotals (ROLLUP)',
`SELECT Product.CategoryName, Product.Color,
  AGG("Sales Amount") AS sales,
  GROUPING(Product.Color) AS is_total
FROM contoso
GROUP BY Product.CategoryName, ROLLUP(Product.Color)
ORDER BY CategoryName, is_total, Color`,
`EVALUATE
SUMMARIZECOLUMNS (
    'Product'[CategoryName],
    ROLLUPADDISSUBTOTAL ( 'Product'[Color], "IsTotalColor" ),
    "Sales", [Sales Amount]
)
ORDER BY
    'Product'[CategoryName],
    [IsTotalColor],
    'Product'[Color]`],
  ['Groups that pass a test (HAVING)',
`SELECT Customer.CountryFull,
  AGG(Orders) AS orders,
  AGG("Sales Amount") AS sales
FROM contoso
GROUP BY ALL
HAVING orders > 1
ORDER BY sales DESC`,
`EVALUATE
FILTER (
    SUMMARIZECOLUMNS (
        'Customer'[CountryFull],
        "Orders", [Orders],
        "Sales", [Sales Amount]
    ),
    [Orders] > 1
)
ORDER BY
    [Sales] DESC`],
  ['ABC / Pareto cumulative share (DAX)', `EVALUATE
VAR AllSales =
    CALCULATE (
        [Sales Amount],
        REMOVEFILTERS ( 'Product'[CategoryName] )
    )
RETURN
    SUMMARIZECOLUMNS (
        'Product'[CategoryName],
        "Sales", [Sales Amount],
        "CumSales",
            VAR CurSales = [Sales Amount]
            RETURN
                SUMX (
                    FILTER (
                        ALL ( 'Product'[CategoryName] ),
                        [Sales Amount] >= CurSales
                    ),
                    [Sales Amount]
                ),
        "CumShare",
            VAR CurSales = [Sales Amount]
            RETURN
                DIVIDE (
                    SUMX (
                        FILTER (
                            ALL ( 'Product'[CategoryName] ),
                            [Sales Amount] >= CurSales
                        ),
                        [Sales Amount]
                    ),
                    AllSales
                )
    )
ORDER BY
    [Sales] DESC`],
  ['RANKX Skip vs Dense (DAX)', `EVALUATE
SUMMARIZECOLUMNS (
    'Product'[Brand],
    "Margin", [Margin],
    "RankSkip",
        RANKX (
            ALL ( 'Product'[Brand] ),
            [Margin],
            ,
            DESC,
            SKIP
        ),
    "RankDense",
        RANKX (
            ALL ( 'Product'[Brand] ),
            [Margin],
            ,
            DESC,
            DENSE
        )
)
ORDER BY
    [RankDense],
    'Product'[Brand]`],
  ['3-month moving sum via WINDOW (DAX)', `EVALUATE
SUMMARIZECOLUMNS (
    'Date'[YearMonthNumber],
    "Sales", [Sales Amount],
    "Roll3M",
        CALCULATE (
            [Sales Amount],
            WINDOW (
                -2,
                REL,
                0,
                REL,
                ALLSELECTED ( 'Date'[YearMonthNumber] ),
                ORDERBY ( 'Date'[YearMonthNumber], ASC )
            )
        )
)
ORDER BY
    'Date'[YearMonthNumber]`],
];
