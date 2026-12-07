-- note: generation, revenue and capture price by date
SELECT dim_calendar.date, AGG("Generation MWh") AS generation, AGG(Revenue) AS revenue, AGG("Capture price") AS capture FROM model GROUP BY ALL
