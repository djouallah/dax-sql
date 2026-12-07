-- note: hourly output and price by month
SELECT dim_month.month, AGG("Output MWh hourly") AS output, AGG("Price at hour") AS price, AGG("Month days") AS days FROM model GROUP BY ALL
