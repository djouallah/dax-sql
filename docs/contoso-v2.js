// Contoso V2 semantic model (matching conformance/tools/sqlbi/model.bim) and a compact, realistic
// 2018-2020 DuckDB dataset so every playground example and all 50 SQLBI Contoso V2 benchmark
// queries run live in the browser.

export const bim = {
  name: 'contoso',
  compatibilityLevel: 1604,
  model: {
    culture: 'en-US',
    tables: [
      {
        name: 'Sales',
        columns: [
          { name: 'OrderKey', dataType: 'int64', sourceColumn: 'OrderKey' },
          { name: 'LineNumber', dataType: 'int64', sourceColumn: 'LineNumber' },
          { name: 'OrderDate', dataType: 'dateTime', sourceColumn: 'OrderDate' },
          { name: 'DeliveryDate', dataType: 'dateTime', sourceColumn: 'DeliveryDate' },
          { name: 'CustomerKey', dataType: 'int64', sourceColumn: 'CustomerKey' },
          { name: 'StoreKey', dataType: 'int64', sourceColumn: 'StoreKey' },
          { name: 'ProductKey', dataType: 'int64', sourceColumn: 'ProductKey' },
          { name: 'Quantity', dataType: 'int64', sourceColumn: 'Quantity' },
          { name: 'UnitPrice', dataType: 'double', sourceColumn: 'UnitPrice' },
          { name: 'NetPrice', dataType: 'double', sourceColumn: 'NetPrice' },
          { name: 'UnitCost', dataType: 'double', sourceColumn: 'UnitCost' },
          { name: 'CurrencyCode', dataType: 'string', sourceColumn: 'CurrencyCode' },
          { name: 'ExchangeRate', dataType: 'double', sourceColumn: 'ExchangeRate' },
        ],
        measures: [
          { name: 'Sales Amount', expression: "SUMX('Sales', 'Sales'[Quantity] * 'Sales'[NetPrice])" },
          { name: 'Total Cost', expression: "SUMX('Sales', 'Sales'[Quantity] * 'Sales'[UnitCost])" },
          { name: 'Margin', expression: '[Sales Amount] - [Total Cost]' },
          { name: 'Margin %', expression: 'DIVIDE([Margin], [Sales Amount])' },
          { name: 'Total Quantity', expression: "SUM('Sales'[Quantity])" },
          { name: 'Orders', expression: "DISTINCTCOUNT('Sales'[OrderKey])" },
          { name: 'Active Customers', expression: "DISTINCTCOUNT('Sales'[CustomerKey])" },
          { name: 'Avg Order Value', expression: 'DIVIDE([Sales Amount], [Orders])' },
          { name: 'Sales YTD', expression: "CALCULATE([Sales Amount], DATESYTD('Date'[Date]))" },
          { name: 'Sales PY', expression: "CALCULATE([Sales Amount], SAMEPERIODLASTYEAR('Date'[Date]))" },
          { name: 'Sales YoY', expression: 'VAR cur = [Sales Amount] VAR py = [Sales PY] RETURN IF(NOT ISBLANK(cur) && NOT ISBLANK(py), cur - py)' },
          { name: 'Sales YoY %', expression: 'DIVIDE([Sales YoY], [Sales PY])' },
          { name: 'Sales MAT', expression: "CALCULATE([Sales Amount], DATESINPERIOD('Date'[Date], MAX('Date'[Date]), -1, YEAR))" },
          { name: 'Sales Delivered', expression: "CALCULATE([Sales Amount], USERELATIONSHIP('Sales'[DeliveryDate], 'Date'[Date]))" },
          { name: 'Sales in USD', expression: "SUMX('Sales', 'Sales'[Quantity] * 'Sales'[NetPrice] * 'Sales'[ExchangeRate])" },
          { name: 'Open Orders', expression: "VAR d = MAX('Date'[Date]) RETURN CALCULATE(DISTINCTCOUNT('Sales'[OrderKey]), REMOVEFILTERS('Date'), 'Sales'[OrderDate] <= d, 'Sales'[DeliveryDate] > d)" },
          { name: 'New Customers', expression: "VAR cur = VALUES('Sales'[CustomerKey]) VAR prev = CALCULATETABLE(VALUES('Sales'[CustomerKey]), FILTER(ALL('Date'[Date]), 'Date'[Date] < MIN('Date'[Date]))) RETURN COUNTROWS(EXCEPT(cur, prev))" },
          { name: 'Returning Customers', expression: "VAR cur = VALUES('Sales'[CustomerKey]) VAR prev = CALCULATETABLE(VALUES('Sales'[CustomerKey]), FILTER(ALL('Date'[Date]), 'Date'[Date] < MIN('Date'[Date]))) RETURN COUNTROWS(INTERSECT(cur, prev))" },
        ],
        partitions: [{ name: 'Sales', source: { type: 'entity', entityName: 'sales' } }],
      },
      {
        name: 'Product',
        columns: [
          { name: 'ProductKey', dataType: 'int64', sourceColumn: 'ProductKey', isKey: true },
          { name: 'ProductCode', dataType: 'string', sourceColumn: 'ProductCode' },
          { name: 'ProductName', dataType: 'string', sourceColumn: 'ProductName' },
          { name: 'Manufacturer', dataType: 'string', sourceColumn: 'Manufacturer' },
          { name: 'Brand', dataType: 'string', sourceColumn: 'Brand' },
          { name: 'Color', dataType: 'string', sourceColumn: 'Color' },
          { name: 'WeightUnit', dataType: 'string', sourceColumn: 'WeightUnit' },
          { name: 'Weight', dataType: 'double', sourceColumn: 'Weight' },
          { name: 'Cost', dataType: 'double', sourceColumn: 'Cost' },
          { name: 'Price', dataType: 'double', sourceColumn: 'Price' },
          { name: 'CategoryKey', dataType: 'int64', sourceColumn: 'CategoryKey' },
          { name: 'CategoryName', dataType: 'string', sourceColumn: 'CategoryName' },
          { name: 'SubCategoryKey', dataType: 'int64', sourceColumn: 'SubCategoryKey' },
          { name: 'SubCategoryName', dataType: 'string', sourceColumn: 'SubCategoryName' },
        ],
        partitions: [{ name: 'Product', source: { type: 'entity', entityName: 'product' } }],
      },
      {
        name: 'Customer',
        columns: [
          { name: 'CustomerKey', dataType: 'int64', sourceColumn: 'CustomerKey', isKey: true },
          { name: 'GeoAreaKey', dataType: 'int64', sourceColumn: 'GeoAreaKey' },
          { name: 'Continent', dataType: 'string', sourceColumn: 'Continent' },
          { name: 'Gender', dataType: 'string', sourceColumn: 'Gender' },
          { name: 'GivenName', dataType: 'string', sourceColumn: 'GivenName' },
          { name: 'Surname', dataType: 'string', sourceColumn: 'Surname' },
          { name: 'City', dataType: 'string', sourceColumn: 'City' },
          { name: 'State', dataType: 'string', sourceColumn: 'State' },
          { name: 'StateFull', dataType: 'string', sourceColumn: 'StateFull' },
          { name: 'Country', dataType: 'string', sourceColumn: 'Country' },
          { name: 'CountryFull', dataType: 'string', sourceColumn: 'CountryFull' },
          { name: 'Age', dataType: 'int64', sourceColumn: 'Age' },
          { name: 'Occupation', dataType: 'string', sourceColumn: 'Occupation' },
          { name: 'Company', dataType: 'string', sourceColumn: 'Company' },
        ],
        partitions: [{ name: 'Customer', source: { type: 'entity', entityName: 'customer' } }],
      },
      {
        name: 'Store',
        columns: [
          { name: 'StoreKey', dataType: 'int64', sourceColumn: 'StoreKey', isKey: true },
          { name: 'StoreCode', dataType: 'int64', sourceColumn: 'StoreCode' },
          { name: 'CountryCode', dataType: 'string', sourceColumn: 'CountryCode' },
          { name: 'CountryName', dataType: 'string', sourceColumn: 'CountryName' },
          { name: 'State', dataType: 'string', sourceColumn: 'State' },
          { name: 'OpenDate', dataType: 'dateTime', sourceColumn: 'OpenDate' },
          { name: 'CloseDate', dataType: 'dateTime', sourceColumn: 'CloseDate' },
          { name: 'Description', dataType: 'string', sourceColumn: 'Description' },
          { name: 'SquareMeters', dataType: 'int64', sourceColumn: 'SquareMeters' },
          { name: 'Status', dataType: 'string', sourceColumn: 'Status' },
        ],
        partitions: [{ name: 'Store', source: { type: 'entity', entityName: 'store' } }],
      },
      {
        name: 'Date',
        dataCategory: 'Time',
        columns: [
          { name: 'Date', dataType: 'dateTime', sourceColumn: 'Date', isKey: true },
          { name: 'DateKey', dataType: 'string', sourceColumn: 'DateKey' },
          { name: 'Year', dataType: 'int64', sourceColumn: 'Year' },
          { name: 'YearQuarter', dataType: 'string', sourceColumn: 'YearQuarter' },
          { name: 'YearQuarterNumber', dataType: 'int64', sourceColumn: 'YearQuarterNumber' },
          { name: 'Quarter', dataType: 'string', sourceColumn: 'Quarter' },
          { name: 'YearMonth', dataType: 'string', sourceColumn: 'YearMonth' },
          { name: 'YearMonthShort', dataType: 'string', sourceColumn: 'YearMonthShort' },
          { name: 'YearMonthNumber', dataType: 'int64', sourceColumn: 'YearMonthNumber' },
          { name: 'Month', dataType: 'string', sourceColumn: 'Month' },
          { name: 'MonthShort', dataType: 'string', sourceColumn: 'MonthShort' },
          { name: 'MonthNumber', dataType: 'int64', sourceColumn: 'MonthNumber' },
          { name: 'DayofWeek', dataType: 'string', sourceColumn: 'DayofWeek' },
          { name: 'DayofWeekShort', dataType: 'string', sourceColumn: 'DayofWeekShort' },
          { name: 'DayofWeekNumber', dataType: 'int64', sourceColumn: 'DayofWeekNumber' },
          { name: 'WorkingDay', dataType: 'int64', sourceColumn: 'WorkingDay' },
          { name: 'WorkingDayNumber', dataType: 'int64', sourceColumn: 'WorkingDayNumber' },
        ],
        partitions: [{ name: 'Date', source: { type: 'entity', entityName: 'date' } }],
      },
      {
        name: 'CurrencyExchange',
        columns: [
          { name: 'Date', dataType: 'dateTime', sourceColumn: 'Date' },
          { name: 'FromCurrency', dataType: 'string', sourceColumn: 'FromCurrency' },
          { name: 'ToCurrency', dataType: 'string', sourceColumn: 'ToCurrency' },
          { name: 'Exchange', dataType: 'double', sourceColumn: 'Exchange' },
        ],
        partitions: [{ name: 'CurrencyExchange', source: { type: 'entity', entityName: 'currencyexchange' } }],
      },
    ],
    relationships: [
      { name: 'Sales_Product', fromTable: 'Sales', fromColumn: 'ProductKey', toTable: 'Product', toColumn: 'ProductKey', relyOnReferentialIntegrity: true },
      { name: 'Sales_Customer', fromTable: 'Sales', fromColumn: 'CustomerKey', toTable: 'Customer', toColumn: 'CustomerKey', relyOnReferentialIntegrity: true },
      { name: 'Sales_Store', fromTable: 'Sales', fromColumn: 'StoreKey', toTable: 'Store', toColumn: 'StoreKey', relyOnReferentialIntegrity: true },
      { name: 'Sales_OrderDate', fromTable: 'Sales', fromColumn: 'OrderDate', toTable: 'Date', toColumn: 'Date', relyOnReferentialIntegrity: true },
      { name: 'Sales_DeliveryDate', fromTable: 'Sales', fromColumn: 'DeliveryDate', toTable: 'Date', toColumn: 'Date', isActive: false, relyOnReferentialIntegrity: true },
    ],
  },
};

// Realistic miniature Contoso V2 dataset (2018-2020): exercises every SQLBI pattern including
// YTD/PY/YoY/MAT, inactive DeliveryDate, open orders across month boundaries, new/returning/churned
// customers, multi-order repeat frequency, high-value buckets, multi-brand & 3-way basket overlap.
// Views, each a statement: Iceblood makes no tables in a browser.
const view = (name, columns, rows) => {
  const cols = columns.split(',').map(c => c.trim().split(' '));
  return `CREATE TEMP VIEW "${name}" AS
SELECT ${cols.map(([c, type]) => `${c}::${type} AS ${c}`).join(', ')}
FROM (VALUES${rows}) AS t(${cols.map(([c]) => c).join(', ')})`;
};
export const setup = [
`CREATE TEMP VIEW "date" AS
SELECT
  d::DATE AS "Date",
  strftime(d, '%Y%m%d') AS "DateKey",
  year(d)::BIGINT AS "Year",
  year(d) || 'Q' || quarter(d) AS "YearQuarter",
  (year(d) * 10 + quarter(d))::BIGINT AS "YearQuarterNumber",
  'Q' || quarter(d) AS "Quarter",
  strftime(d, '%B %Y') AS "YearMonth",
  strftime(d, '%b %Y') AS "YearMonthShort",
  (year(d) * 100 + month(d))::BIGINT AS "YearMonthNumber",
  strftime(d, '%B') AS "Month",
  strftime(d, '%b') AS "MonthShort",
  month(d)::BIGINT AS "MonthNumber",
  strftime(d, '%A') AS "DayofWeek",
  strftime(d, '%a') AS "DayofWeekShort",
  (dayofweek(d) + 1)::BIGINT AS "DayofWeekNumber",
  CASE WHEN dayofweek(d) IN (0, 6) THEN 0 ELSE 1 END::BIGINT AS "WorkingDay",
  CASE WHEN dayofweek(d) IN (0, 6) THEN 0 ELSE 1 END::BIGINT AS "WorkingDayNumber"
FROM generate_series(DATE '2018-01-01', DATE '2020-12-31', INTERVAL 1 DAY) t(d)`,

view('product', `
  "ProductKey" BIGINT, "ProductCode" VARCHAR, "ProductName" VARCHAR, "Manufacturer" VARCHAR,
  "Brand" VARCHAR, "Color" VARCHAR, "WeightUnit" VARCHAR, "Weight" DOUBLE,
  "Cost" DOUBLE, "Price" DOUBLE, "CategoryKey" BIGINT, "CategoryName" VARCHAR,
  "SubCategoryKey" BIGINT, "SubCategoryName" VARCHAR`, `
  (1,  'P01', 'Contoso Studio Speaker',   'Contoso',       'Contoso',       'Black',  'kg', 1.2,   48.0,   120.0, 1, 'Audio',          11, 'Speakers'),
  (2,  'P02', 'Contoso ANC Headset',      'Contoso',       'Contoso',       'Silver', 'kg', 0.4,   85.0,   210.0, 1, 'Audio',          12, 'Headsets'),
  (3,  'P03', 'Fabrikam Ultrabook 14',    'Fabrikam',      'Fabrikam',      'Black',  'kg', 1.4,  480.0,  1100.0, 2, 'Computers',      21, 'Laptops'),
  (4,  'P04', 'Fabrikam Workstation Pro', 'Fabrikam',      'Fabrikam',      'Blue',   'kg', 5.5,  720.0,  1650.0, 2, 'Computers',      22, 'Desktops'),
  (5,  'P05', 'Litware Smart 5G',         'Litware',       'Litware',       'Black',  'kg', 0.2,  210.0,   540.0, 3, 'Cell phones',    31, 'Smartphones'),
  (6,  'P06', 'Litware Compact Phone',    'Litware',       'Litware',       'Blue',   'kg', 0.2,  110.0,   290.0, 3, 'Cell phones',    31, 'Smartphones'),
  (7,  'P07', 'Adventure Mirror Camera',  'Adventure',     'Adventure',     'Black',  'kg', 0.7,  340.0,   820.0, 4, 'Cameras',        41, 'Digital Cameras'),
  (8,  'P08', 'Northwind Action Cam',     'Northwind',     'Northwind',     'Silver', 'kg', 0.3,   90.0,   240.0, 4, 'Cameras',        42, 'Camcorders'),
  (9,  'P09', 'Proseware Wireless Dock',  'Proseware',     'Proseware',     'Black',  'kg', 0.3,   30.0,    75.0, 2, 'Computers',      23, 'Accessories'),
  (10, 'P10', 'Tailspin Mini Earbuds',    'Tailspin Toys', 'Tailspin Toys', 'Blue',   'kg', 0.1,   20.0,    60.0, 1, 'Audio',          12, 'Headsets')`),

view('customer', `
  "CustomerKey" BIGINT, "GeoAreaKey" BIGINT, "Continent" VARCHAR, "Gender" VARCHAR,
  "GivenName" VARCHAR, "Surname" VARCHAR, "City" VARCHAR, "State" VARCHAR, "StateFull" VARCHAR,
  "Country" VARCHAR, "CountryFull" VARCHAR, "Age" BIGINT, "Occupation" VARCHAR, "Company" VARCHAR`, `
  (1, 1, 'Europe',        'F', 'Alice',  'Martin',  'Paris',   'IDF', 'Ile-de-France', 'FR', 'France',        26, 'Engineer',   'Helios'),
  (2, 1, 'Europe',        'M', 'Lukas',  'Weber',   'Berlin',  'BE',  'Berlin',        'DE', 'Germany',       44, 'Director',   'Nordic'),
  (3, 2, 'North America', 'F', 'Carol',  'Chen',    'Seattle', 'WA',  'Washington',    'US', 'United States', 35, 'Architect',  'Cascade'),
  (4, 2, 'North America', 'M', 'Dan',    'Miller',  'Austin',  'TX',  'Texas',         'US', 'United States', 56, 'VP Ops',     'LoneStar'),
  (5, 2, 'North America', 'F', 'Sofia',  'Roy',     'Toronto', 'ON',  'Ontario',       'CA', 'Canada',        29, 'Analyst',    'Maple'),
  (6, 3, 'Asia',          'F', 'Yuki',   'Sato',    'Tokyo',   'TK',  'Tokyo',         'JP', 'Japan',         39, 'PM',         'Sakura'),
  (7, 3, 'Asia',          'M', 'Arjun',  'Patel',   'Sydney',  'NSW', 'New South Wales','AU','Australia',     52, 'Consultant', 'Harbour'),
  (8, 1, 'Europe',        'F', 'Claire', 'Dupont',  'Lyon',    'ARA', 'Auvergne',      'FR', 'France',        24, 'Designer',   'Atelier')`),

view('store', `
  "StoreKey" BIGINT, "StoreCode" BIGINT, "CountryCode" VARCHAR, "CountryName" VARCHAR,
  "State" VARCHAR, "OpenDate" DATE, "CloseDate" DATE, "Description" VARCHAR,
  "SquareMeters" BIGINT, "Status" VARCHAR`, `
  (1, 101, 'US', 'United States', 'WA', DATE '2015-03-01', NULL, 'Seattle Flagship', 1200, 'Active'),
  (2, 102, 'FR', 'France',        'IDF',DATE '2016-06-15', NULL, 'Paris Central',     900, 'Active'),
  (3, 103, 'DE', 'Germany',       'BE', DATE '2017-09-01', NULL, 'Berlin Mitte',      800, 'Active'),
  (4, 104, 'JP', 'Japan',         'TK', DATE '2019-02-01', NULL, 'Tokyo Shibuya',     650, 'Active')`),

view('currencyexchange', `
  "Date" DATE, "FromCurrency" VARCHAR, "ToCurrency" VARCHAR, "Exchange" DOUBLE`, `
  (DATE '2018-01-01', 'USD', 'USD', 1.00),
  (DATE '2018-01-01', 'EUR', 'USD', 1.18),
  (DATE '2019-01-01', 'EUR', 'USD', 1.12),
  (DATE '2020-01-01', 'EUR', 'USD', 1.15),
  (DATE '2019-01-01', 'JPY', 'USD', 0.0092)`),

view('sales', `
  "OrderKey" BIGINT, "LineNumber" BIGINT, "OrderDate" DATE, "DeliveryDate" DATE,
  "CustomerKey" BIGINT, "StoreKey" BIGINT, "ProductKey" BIGINT,
  "Quantity" BIGINT, "UnitPrice" DOUBLE, "NetPrice" DOUBLE, "UnitCost" DOUBLE,
  "CurrencyCode" VARCHAR, "ExchangeRate" DOUBLE`, `
  -- 2018 orders (including multi-line basket orders & month-boundary deliveries)
  (1001, 1, DATE '2018-01-14', DATE '2018-01-19', 1, 2, 1,  3,  120.0,  110.0,  48.0, 'EUR', 1.18),
  (1001, 2, DATE '2018-01-14', DATE '2018-01-19', 1, 2, 3,  2, 1100.0, 1050.0, 480.0, 'EUR', 1.18),
  (1001, 3, DATE '2018-01-14', DATE '2018-01-19', 1, 2, 5,  1,  540.0,  510.0, 210.0, 'EUR', 1.18),
  (1002, 1, DATE '2018-02-25', DATE '2018-03-04', 2, 3, 4,  4, 1650.0, 1550.0, 720.0, 'EUR', 1.18),
  (1003, 1, DATE '2018-04-08', DATE '2018-04-12', 3, 1, 1,  5,  120.0,  115.0,  48.0, 'USD', 1.00),
  (1003, 2, DATE '2018-04-08', DATE '2018-04-12', 3, 1, 3,  3, 1100.0, 1020.0, 480.0, 'USD', 1.00),
  (1004, 1, DATE '2018-06-29', DATE '2018-07-05', 4, 1, 7,  2,  820.0,  780.0, 340.0, 'USD', 1.00),
  (1005, 1, DATE '2018-08-19', DATE '2018-08-23', 6, 1, 5,  3,  540.0,  500.0, 210.0, 'USD', 1.00),
  (1006, 1, DATE '2018-10-12', DATE '2018-10-17', 7, 1, 2,  2,  210.0,  195.0,  85.0, 'USD', 1.00),
  (1007, 1, DATE '2018-11-28', DATE '2018-12-03', 3, 1, 5,  4,  540.0,  515.0, 210.0, 'USD', 1.00),
  (1008, 1, DATE '2018-12-27', DATE '2019-01-04', 1, 2, 2,  3,  210.0,  200.0,  85.0, 'EUR', 1.18),
  -- 2019 H1 & H2 orders (returning customers 1,2,3,4,6 + new customer 5, mature & new store 4)
  (2001, 1, DATE '2019-01-18', DATE '2019-01-22', 1, 2, 3,  3, 1100.0, 1040.0, 480.0, 'EUR', 1.12),
  (2001, 2, DATE '2019-01-18', DATE '2019-01-22', 1, 2, 9,  4,   75.0,   70.0,  30.0, 'EUR', 1.12),
  (2002, 1, DATE '2019-02-10', DATE '2019-02-14', 3, 1, 4,  4, 1650.0, 1580.0, 720.0, 'USD', 1.00),
  (2003, 1, DATE '2019-03-29', DATE '2019-04-04', 5, 1, 1,  4,  120.0,  112.0,  48.0, 'USD', 1.00),
  (2003, 2, DATE '2019-03-29', DATE '2019-04-04', 5, 1, 6,  2,  290.0,  275.0, 110.0, 'USD', 1.00),
  (2004, 1, DATE '2019-05-11', DATE '2019-05-16', 6, 4, 3,  2, 1100.0, 1060.0, 480.0, 'JPY', 0.0092),
  (2004, 2, DATE '2019-05-11', DATE '2019-05-16', 6, 4, 1,  3,  120.0,  115.0,  48.0, 'JPY', 0.0092),
  (2005, 1, DATE '2019-06-15', DATE '2019-06-21', 2, 3, 5,  5,  540.0,  510.0, 210.0, 'EUR', 1.12),
  (2006, 1, DATE '2019-07-04', DATE '2019-07-09', 4, 1, 8,  3,  240.0,  225.0,  90.0, 'USD', 1.00),
  (2007, 1, DATE '2019-08-22', DATE '2019-08-27', 3, 1, 7,  2,  820.0,  790.0, 340.0, 'USD', 1.00),
  (2008, 1, DATE '2019-09-28', DATE '2019-10-04', 1, 2, 10, 6,   60.0,   55.0,  20.0, 'EUR', 1.12),
  (2009, 1, DATE '2019-10-19', DATE '2019-10-25', 5, 1, 3,  2, 1100.0, 1050.0, 480.0, 'USD', 1.00),
  (2010, 1, DATE '2019-11-09', DATE '2019-11-15', 6, 4, 5,  4,  540.0,  505.0, 210.0, 'JPY', 0.0092),
  (2011, 1, DATE '2019-12-28', DATE '2020-01-03', 2, 3, 1,  5,  120.0,  114.0,  48.0, 'EUR', 1.12),
  -- 2020 orders (returning 1,3,5,6 + new single-order customer 8, churned customers 2,4,7)
  (3001, 1, DATE '2020-01-12', DATE '2020-01-17', 3, 1, 3,  5, 1100.0, 1050.0, 480.0, 'USD', 1.00),
  (3001, 2, DATE '2020-01-12', DATE '2020-01-17', 3, 1, 2,  3,  210.0,  198.0,  85.0, 'USD', 1.00),
  (3002, 1, DATE '2020-02-27', DATE '2020-03-04', 1, 2, 4,  3, 1650.0, 1590.0, 720.0, 'EUR', 1.15),
  (3003, 1, DATE '2020-04-05', DATE '2020-04-11', 8, 2, 6,  2,  290.0,  270.0, 110.0, 'EUR', 1.15),
  (3004, 1, DATE '2020-05-20', DATE '2020-05-25', 5, 1, 5,  4,  540.0,  520.0, 210.0, 'USD', 1.00),
  (3005, 1, DATE '2020-07-14', DATE '2020-07-20', 6, 4, 7,  3,  820.0,  785.0, 340.0, 'JPY', 0.0092),
  (3006, 1, DATE '2020-09-29', DATE '2020-10-05', 1, 2, 1,  4,  120.0,  112.0,  48.0, 'EUR', 1.15),
  (3007, 1, DATE '2020-11-18', DATE '2020-11-24', 3, 1, 4,  2, 1650.0, 1600.0, 720.0, 'USD', 1.00)`),
];
