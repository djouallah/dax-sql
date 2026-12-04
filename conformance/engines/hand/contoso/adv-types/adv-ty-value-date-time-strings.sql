-- VALUE of a date/time text: its serial number, days since 1899-12-30 plus the fraction of the day.
SELECT epoch(TIME '12:00:00') / 86400.0,
       date_diff('day', DATE '1899-12-30', DATE '2024-01-01')::DOUBLE,
       date_diff('day', DATE '1899-12-30', strptime('6/30/2024', '%m/%d/%Y')::DATE)::DOUBLE,
       epoch(strptime('3:00 PM', '%I:%M %p')::TIME) / 86400.0
