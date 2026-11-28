const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

// Representative saved order line: order creation stores HSN but no gstRate.
const items = [
  {
    id: 5,
    sku: 'OIL-002',
    name: 'Cold-Pressed Groundnut Oil 5L',
    hsn: '1508',
    price: 1120,
    qty: 2
  }
];

test('CURRENT BEHAVIOUR: ledger applies the HSN slab and coupon cap before GST', function () {
  const totals = pricing.computeTotals(items, 'SAVE10');

  assert.equal(totals.subtotal, 2240);
  assert.equal(totals.discount, 150);
  assert.equal(totals.tax, 104.5);
  assert.equal(totals.cgst, 52.25);
  assert.equal(totals.sgst, 52.25);
  assert.equal(totals.total, 2194.5);
  assert.equal(totals.lines[0].gstPercent, 5);
  assert.equal(totals.lines[0].taxable, 2090);
});

test('invoice GST breakdown and total match the ledger billing calculations', function () {
  const order = {
    id: 1004,
    date: '30/01/2022',
    customer: 'Kalyani Foods (Wholesale)',
    paymentMode: 'khata',
    status: 'completed',
    items: items,
    coupon: 'SAVE10',
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5
  };

  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.subtotal, 2240);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 104.5);
  assert.equal(figures.tax, 104.5);
  assert.equal(figures.cgst, 52.25);
  assert.equal(figures.sgst, 52.25);
  assert.equal(figures.discount, 150);
  assert.equal(figures.total, 2194.5);

  const rendered = invoice.render(order);
  assert.doesNotMatch(rendered, /differs from Order Ledger recorded total/);
  assert.match(rendered, /2194\.50/);
});

test('inactive historical coupon preserves saved totals and discloses reconstructed line GST', function () {
  const order = {
    id: 1009,
    date: '15/03/2022',
    customer: 'Walk-in',
    paymentMode: 'cash',
    status: 'completed',
    items: [
      {
        id: 10,
        sku: 'GRN-004',
        name: 'Organic Kolhapuri Jaggery 1kg',
        hsn: '1006',
        price: 1500,
        qty: 1
      }
    ],
    coupon: 'DIWALI20',
    subtotal: 1500,
    discount: 250,
    tax: 62.5,
    total: 1312.5
  };

  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.subtotal, 1500);
  assert.equal(figures.discount, 250);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 62.5);
  assert.equal(figures.tax, 62.5);
  assert.equal(figures.cgst, 31.25);
  assert.equal(figures.sgst, 31.25);
  assert.equal(figures.total, 1312.5);

  const rendered = invoice.render(order);
  assert.doesNotMatch(rendered, /differs from Order Ledger recorded total/);
  assert.match(rendered, /1312\.50/);
  assert.match(rendered, /original per-line tax snapshots are unavailable/);
});
