SELECT (SELECT count(*) FROM Product), (SELECT count(*) FROM Product WHERE Color = 'Red'), '''Product'''
