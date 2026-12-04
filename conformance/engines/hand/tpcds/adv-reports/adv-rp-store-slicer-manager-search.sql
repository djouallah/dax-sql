-- Store managers whose name contains "br", any case.
SELECT DISTINCT s_manager FROM store WHERE contains(lower(s_manager), 'br')
ORDER BY lower(s_manager)
