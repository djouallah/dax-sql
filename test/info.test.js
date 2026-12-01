// The INFO functions: the model as tables of constants (functions/info.js), Power BI's columns and
// codes, restrictions, the INFO.VIEW functions under a role, and dependencies.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { harness } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';

let h;
before(async () => { h = await harness(bim, setup, { columnNames: 'dax' }); });

test('INFO.TABLES lists every table, calculated ones and calculation groups too, a restriction keeping some', async () => {
  assert.deepEqual(await h.run('EVALUATE ROW("n", COUNTROWS(INFO.TABLES()))'), [{ '[n]': 12 }]);
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(INFO.TABLES("Name", "Sales"), "Name", [Name], "IsHidden", [IsHidden])'),
    [{ '[Name]': 'Sales', '[IsHidden]': false }]);
  assert.deepEqual(await h.run('EVALUATE ROW("n", COUNTROWS(INFO.TABLES("Name", "None")))'), [{ '[n]': null }]);
  const groups = await h.run('EVALUATE SELECTCOLUMNS(FILTER(INFO.TABLES(), NOT ISBLANK([CalculationGroupID])), "Name", [Name]) ORDER BY [Name]');
  assert.deepEqual(groups.map(r => r['[Name]']), ['Scale', 'Time Calc']);
});

test('INFO.COLUMNS held in a variable joins INFO.TABLES by its IDs: Power BI\'s data types and column types', async () => {
  const rows = await h.run(`EVALUATE
    VAR _t = SELECTCOLUMNS(INFO.TABLES(), "TableID", [ID], "Table", [Name])
    VAR _c = NATURALLEFTOUTERJOIN(INFO.COLUMNS(), _t)
    RETURN SELECTCOLUMNS(FILTER(_c, [Table] = "Product"), "Column", [ExplicitName], "DataType", [ExplicitDataType], "Type", [Type], "IsKey", [IsKey], "Expression", [Expression])
    ORDER BY [Column]`);
  assert.deepEqual(rows.map(r => Object.values(r)), [
    ['CategoryKey', 6, 1, false, null], ['Color', 2, 1, false, null], ['Name', 2, 1, false, null], ['Price', 8, 1, false, null],
    ['PriceBand', 2, 2, false, 'IF(Product[Price] >= 100, "High", "Low")'], ['ProductKey', 6, 1, true, null],
    ['RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61', 6, 3, false, null],
  ]);
  const sorted = await h.run(`EVALUATE SELECTCOLUMNS(FILTER(INFO.COLUMNS(), NOT ISBLANK([SortByColumnID])), "Column", [ExplicitName],
    "SortBy", VAR s = [SortByColumnID] RETURN MAXX(FILTER(INFO.COLUMNS(), [ID] = s), [ExplicitName])) ORDER BY [Column]`);
  assert.deepEqual(sorted.map(r => Object.values(r)), [['Scale', 'Ordinal'], ['Time Calc', 'Ordinal']]);
});

test('INFO.RELATIONSHIPS in codes, INFO.VIEW.RELATIONSHIPS in words', async () => {
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(INFO.RELATIONSHIPS("Name", "target_city"), "IsActive", [IsActive], "From", [FromCardinality], "To", [ToCardinality], "Cross", [CrossFilteringBehavior])'),
    [{ '[IsActive]': true, '[From]': 2, '[To]': 2, '[Cross]': 1 }]);
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(FILTER(INFO.VIEW.RELATIONSHIPS(), NOT [IsActive]), [Relationship], [FromCardinality], [CrossFilteringBehavior])'),
    [{ '[Relationship]': "'Sales'[ShipDate] *[<-]1 'Date'[Date]", '[FromCardinality]': 'Many', '[CrossFilteringBehavior]': 'OneDirection' }]);
});

test('an INFO table is a constant: no filter context changes it', async () => {
  const rows = await h.run(`DEFINE MEASURE Sales[Tables] = COUNTROWS(INFO.VIEW.TABLES())
    EVALUATE SUMMARIZECOLUMNS(Product[Color], "Tables", [Tables], "Sales", [Sales Amount]) ORDER BY Product[Color]`);
  assert.ok(rows.length > 1 && rows.every(r => r['[Tables]'] === 12));
});

test('the model\'s measures, calculation items, roles and their permissions', async () => {
  const measures = await h.run('DEFINE MEASURE Sales[Query Only] = 1 EVALUATE ROW("n", COUNTROWS(INFO.MEASURES()), "q", CONTAINS(INFO.VIEW.MEASURES(), [Name], "Query Only"))');
  assert.equal(measures[0]['[q]'], false);
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(INFO.CALCULATIONITEMS("Name", "YTD"), "Ordinal", [Ordinal], "Expression", [Expression])'),
    [{ '[Ordinal]': 1, '[Expression]': "CALCULATE(SELECTEDMEASURE(), DATESYTD('Date'[Date]))" }]);
  const perms = await h.run(`EVALUATE
    VAR _r = SELECTCOLUMNS(INFO.ROLES(), "RoleID", [ID], "Role", [Name])
    RETURN SELECTCOLUMNS(NATURALINNERJOIN(INFO.TABLEPERMISSIONS(), _r), "Role", [Role], "Filter", [FilterExpression]) ORDER BY [Role]`);
  assert.deepEqual(perms.map(r => r['[Role]']), ['Me', 'Paris', 'RedOnly']);
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(FILTER(INFO.EXTENDEDPROPERTIES(), [Name] = "ParameterMetadata"), "Type", [Type], "Value", [Value])'),
    [{ '[Type]': 1, '[Value]': '{\n  "version": 3,\n  "kind": 2\n}' }]);
});

test('dependencies: what an object references, and what a query needs', async () => {
  const rows = await h.run(`EVALUATE SELECTCOLUMNS(FILTER(INFO.DEPENDENCIES(), [OBJECT] = "Share of Category"), "Type", [REFERENCED_OBJECT_TYPE], "Table", [REFERENCED_TABLE], "Object", [REFERENCED_OBJECT])
    ORDER BY [Type], [Table], [Object]`);
  assert.deepEqual(rows.map(r => Object.values(r)), [
    ['COLUMN', 'Category', 'Category'], ['MEASURE', 'Sales', 'Sales Amount'], ['TABLE', 'Category', 'Category'], ['TABLE', 'Product', 'Product'],
  ]);
  const q = await h.run(`EVALUATE SELECTCOLUMNS(INFO.CALCDEPENDENCY("QUERY", "EVALUATE { [Line Value] }"), "Type", [REFERENCED_OBJECT_TYPE], "Table", [REFERENCED_TABLE], "Object", [REFERENCED_OBJECT])
    ORDER BY [Type], [Table], [Object]`);
  assert.deepEqual(q.map(r => Object.values(r)), [
    ['ACTIVE_RELATIONSHIP', 'Sales', 'sales_product'], ['COLUMN', 'Product', 'Price'], ['COLUMN', 'Sales', 'Qty'],
    ['COLUMN', 'Sales', 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61'], ['MEASURE', 'Sales', 'Line Value'], ['TABLE', 'Sales', 'Sales'],
  ]);
});

test('Power BI\'s errors: restrictions in pairs and by known names, INFO.VIEW with none, the rest for administrators only', () => {
  const fails = (dax, re, options = {}) => assert.throws(() => createCompiler(tmslToModel(bim), options).compile(dax), e => e.name === 'DaxError' && re.test(e.message), dax);
  fails('EVALUATE INFO.TABLES("Name")', /even number of arguments/);
  fails('EVALUATE INFO.TABLES("Nope", 1)', /'Nope' is not a valid restriction name/);
  fails('EVALUATE INFO.CALCDEPENDENCY("OBJECT", "Sales")', /'OBJECT' is not a valid restriction name/);
  fails('EVALUATE INFO.VIEW.TABLES("Name", "Sales")', /maximum argument count for the function is 0/);
  fails('EVALUATE INFO.TABLES()', /administrator/, { roles: ['Paris'] });
  const c = createCompiler(tmslToModel(bim), { roles: ['Paris'] });
  assert.ok(c.compile('EVALUATE INFO.VIEW.TABLES()').sql);
});

test('the objects the model cannot hold: no rows', async () => {
  assert.deepEqual(await h.run('EVALUATE ROW("p", COUNTROWS(INFO.PERSPECTIVES()), "d", COUNTROWS(INFO.DATASOURCES()))'),
    [{ '[p]': null, '[d]': null }]);
});

test("the storage views: Power BI's Direct Lake model raises on them", () => {
  assert.throws(() => h.dax.compile('EVALUATE ROW("s", ISEMPTY(INFO.TABLESTORAGES()))'), /xldc\.cpp/);
});
