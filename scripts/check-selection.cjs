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

// Exercise the actual initialization and event handlers, including reloads.
let stored = JSON.stringify([['a', 125], ['b', 999], ['d', 50], ['missing', 50], null]);
let storageBlocked = false;
const opened = [];
context.sessionStorage = {
  getItem() { if (storageBlocked) throw new Error('Storage blocked'); return stored; },
  setItem(key, value) { if (storageBlocked) throw new Error('Storage blocked'); stored = value; }
};
context.localStorage = {getItem: () => 'Reader', setItem() {}};
context.window = {open: (...args) => opened.push(args)};
context.esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
node('rules').querySelector = () => ({outerHTML: '<ol><li>Rules</li></ol>'});
node('basket').showModal = function() {this.open = true;};
node('basket').close = function() {this.open = false;};
run("BOOKS[0].status='available'; initSelection()");
assert.equal(run("basketItems.get('a')"), 125);
assert.equal(run("basketItems.get('b')"), 50);
assert.equal(run('basketItems.size'), 2);
assert.equal(node('basketName').value, 'Reader');
node('reviewSelection').onclick();
assert.equal(node('basket').open, true);
assert(node('basketRows').innerHTML.includes('value="125"'));
node('closeBasket').onclick();
assert.equal(node('basket').open, false);
const input = value => node('basketRows').oninput({target: {matches: () => true, dataset: {amount: 'a'}, value}});
input('200');
assert.equal(run('selectionTotal()'), 250);
run('basketItems.clear(); initSelection()');
assert.equal(run("basketItems.get('a')"), 200); // Reload retains typed amount.
node('delivery').value = 'courier';
node('acceptRules').checked = false;
node('sendSelection').onclick();
assert.equal(opened.length, 0);
node('acceptRules').checked = true;
node('acceptRules').onchange();
node('sendSelection').onclick();
assert.equal(opened.length, 1);
const url = new URL(opened[0][0]);
assert.equal(url.hostname, 'wa.me');
assert(url.searchParams.get('text').includes('₹250'));
assert(url.searchParams.get('text').includes('My name is Reader.'));
assert.equal(opened[0][2], 'noopener');
input('');
node('sendSelection').onclick();
assert.equal(opened.length, 1);
input('50');
node('delivery').value = 'mumbai';
node('delivery').onchange();
assert(node('deliveryNote').textContent.includes('no delivery charge'));
node('sendSelection').onclick();
assert(new URL(opened[1][0]).searchParams.get('text').includes('Meet in Mumbai'));
node('basketRows').onclick({target: {closest: () => ({dataset: {remove: 'a'}})}});
assert.equal(run('selectionTotal()'), 50);
run('basketItems.clear()');
stored = '{broken json';
run('initSelection()');
assert.equal(run('basketItems.size'), 0);
storageBlocked = true;
run("initSelection(); toggleBook('a')");
assert.equal(run('selectionTotal()'), 50);
context.BOOKS[0].title = '<img src=x onerror=alert(1)>';
run('renderBasket()');
assert(!node('basketRows').innerHTML.includes('<img'));
assert(node('basketRows').innerHTML.includes('&lt;img'));
console.log('Passed: saved selection restoration, stale IDs, typed amounts across reload, corrupt/blocked storage, real review/remove/delivery/send handlers, WhatsApp URL and optional name, and escaped catalogue text.');
