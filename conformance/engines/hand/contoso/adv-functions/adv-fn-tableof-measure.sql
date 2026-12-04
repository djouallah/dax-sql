SELECT (SELECT count(*) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024), '''Returns'''
