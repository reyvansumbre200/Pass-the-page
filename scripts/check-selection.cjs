const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const nodes = new Map();
const node = id => {
  if (!nodes.has(id)) nodes.set(id, {hidden: false, checked: false, textContent: '', innerHTML: ''});
  return nodes.get(id);
};
const context = vm.createContext({
  $: node, document: {querySelectorAll: () => []},
  sessionStorage: {setItem() {}},
  S: {minPrice: 50, maxPrice: 500, owner: 'Reyvan Sumbre', ngoName: 'NGO'},
  BOOKS: [
    {id: 'a', title: 'One', author: 'Writer', status: 'available', edition: 'original', condition: 'good'},
    {id: 'b', title: 'Two', author: 'Writer', status: 'available', edition: 'original', condition: 'good'},
    {id: 'c', title: 'Secret', author: 'Hidden', hint: 'A clue', blind: true, status: 'available', edition: 'original', condition: 'good'},
    {id: 'd', status: 'sold'}, {id: 'e', status: 'reserved'}
  ],
  ED: {original: {label: 'Original'}}, COND: {good: {label: 'Good'}},
  shownTitle: b => b.blind ? 'Blind date with a book' : b.title,
  inr: n => Number(n).toLocaleString('en-IN')
});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '../selection.js'), 'utf8'), context);
const run = code => vm.runInContext(code, context);
run("toggleBook('a'); toggleBook('b'); toggleBook('c'); toggleBook('d'); toggleBook('e');");
assert.equal(run('basketItems.size'), 3);
assert.equal(run('selectionTotal()'), 150);
run('updateBasketTotal()');
assert.equal(node('sendSelection').disabled, true);
node('acceptRules').checked = true;
run('updateBasketTotal()');
assert.equal(node('sendSelection').disabled, false);
let message = run("selectionMessage('courier')");
assert(message.includes('₹150'));
assert(message.includes('Book ID: c'));
assert(message.includes('extra delivery charge'));
assert(!message.includes('Secret'));
assert(!message.includes('Hidden'));
assert(run("selectionMessage('mumbai')").includes('no delivery charge'));
for (const value of [49, 501, -100, 50.5, '', 'NaN']) {
  context.amount = value;
  run("basketItems.set('a', amount); updateBasketTotal()");
  assert.equal(node('sendSelection').disabled, true);
  assert.equal(run("selectionMessage('courier')"), '');
}
run("basketItems.set('a',500)");
assert.equal(run('selectionTotal()'), 600);
run("toggleBook('b')");
assert.equal(run('selectionTotal()'), 550);
run("BOOKS[0].status='sold'; updateSelection()");
assert.equal(run('basketItems.size'), 1);
assert.equal(run('selectionTotal()'), 50);
run("toggleBook('c'); updateBasketTotal()");
assert.equal(node('selectionBar').hidden, true);
assert.equal(node('sendSelection').disabled, true);
console.log('Passed: three-book ₹150 minimum, per-book limits, removals, unavailable books, empty selection, rules acceptance, delivery messages and mystery privacy.');
