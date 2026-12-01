/* Selection is visitor-local; no catalogue or admin records are written. */
const basketItems = new Map();
function selectionIcon(selected) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M5 12h14${selected ? '' : 'M12 5v14'}"/></svg>`;
}
function selectedBooks() {
  return BOOKS.filter(b => b.status === 'available' && basketItems.has(b.id));
}
function selectionTotal() {
  return selectedBooks().reduce((sum, b) => sum + Number(basketItems.get(b.id)), 0);
}
function validSelection() {
  return selectedBooks().length > 0 && selectedBooks().every(b => {
    const amount = Number(basketItems.get(b.id));
    return Number.isInteger(amount) && amount >= +S.minPrice && amount <= +S.maxPrice;
  });
}
function updateSelection() {
  for (const id of basketItems.keys()) {
    if (!BOOKS.some(b => b.id === id && b.status === 'available')) basketItems.delete(id);
  }
  try { sessionStorage.setItem('ptp-selection', JSON.stringify([...basketItems])); } catch {}
  const count = selectedBooks().length;
  $('selectionBar').hidden = !count;
  $('reviewSelection').textContent = `Review ${count} book${count === 1 ? '' : 's'}${validSelection() ? ` · ₹${inr(selectionTotal())}` : ''}`;
  document.querySelectorAll('[data-add]').forEach(button => {
    const b = BOOKS.find(b => b.id === button.dataset.add);
    const added = basketItems.has(b.id);
    button.innerHTML = selectionIcon(added);
    button.setAttribute('aria-pressed', String(added));
    button.setAttribute('aria-label', `${added ? 'Remove' : 'Add'} ${shownTitle(b)} ${added ? 'from' : 'to'} selection`);
  });
}
function toggleBook(id) {
  const book = BOOKS.find(b => b.id === id);
  if (!book || book.status !== 'available') return;
  if (basketItems.has(id)) basketItems.delete(id);
  else basketItems.set(id, +S.minPrice);
  updateSelection();
}
function updateBasketTotal() {
  const count = selectedBooks().length;
  const valid = validSelection();
  $('basketTotal').textContent = valid ? `${count} book${count === 1 ? '' : 's'} · Total ₹${inr(selectionTotal())} · Minimum ₹${inr(count * S.minPrice)}` : count ? `Enter ₹${inr(S.minPrice)}–₹${inr(S.maxPrice)} for every book.` : 'No books selected. Keep browsing to add books.';
  $('sendSelection').disabled = !valid || !$('acceptRules').checked;
}
function renderBasket() {
  $('basketRows').innerHTML = selectedBooks().map(b => `<article class="basket-row"><div class="basket-book"><strong>${esc(shownTitle(b))}</strong><p>${esc(b.blind ? b.hint || 'A little mystery' : b.author)}</p><span class="basket-meta">${esc(ED[b.edition].label)} · ${esc(COND[b.condition].label)} condition</span><button class="basket-remove" type="button" data-remove="${esc(b.id)}" aria-label="Remove ${esc(shownTitle(b))} from selection">Remove</button></div><label class="contribution-label"><span>Your contribution</span><span class="contribution-input"><span aria-hidden="true">₹</span><input type="number" inputmode="numeric" name="contribution-${esc(b.id)}" min="${S.minPrice}" max="${S.maxPrice}" step="1" data-amount="${esc(b.id)}" value="${esc(basketItems.get(b.id))}" aria-label="Contribution for ${esc(shownTitle(b))}"></span><small>₹${inr(S.minPrice)}–₹${inr(S.maxPrice)}</small></label></article>`).join('');
  updateBasketTotal();
}
function openBasket() {
  updateSelection(); renderBasket();
  if (!$('basket').open) $('basket').showModal();
}
function selectionMessage(delivery) {
  if (!validSelection() || !['courier', 'mumbai'].includes(delivery)) return '';
  const books = selectedBooks();
  return [
    `Hi ${S.owner.split(' ')[0]}! I'd like ${books.length} book${books.length === 1 ? '' : 's'} from Pass the Page.`,
    ...books.map((b, i) => `${i + 1}. ${shownTitle(b)}${b.blind ? ` (clue: ${b.hint || 'A little mystery'})` : ` by ${b.author}`} · ${ED[b.edition].label} · ${COND[b.condition].label} · Book ID: ${b.id} · ₹${basketItems.get(b.id)}`),
    `Total book contribution: ₹${selectionTotal()}, supporting ${S.ngoName}.`,
    delivery === 'courier' ? 'Delivery: Courier. Please share the extra delivery charge on WhatsApp; it is not included in the book total. I will send and double-check my address and phone number.' : 'Delivery: Meet in Mumbai, with no delivery charge. Let’s agree on a meeting place.',
    'I agree to the giveaway rules. I understand books are sold as is, with no returns, and are confirmed only after my payment screenshot is verified. If two people pay for the same book, the earlier payment wins; the other gets a refund or another book.',
    $('basketName').value?.trim() ? `My name is ${$('basketName').value.trim()}.` : '',
    'Please confirm availability and share your payment details.'
  ].join('\n\n');
}
function initSelection() {
  try {
    const saved = JSON.parse(sessionStorage.getItem('ptp-selection') || '[]');
    if (Array.isArray(saved)) for (const entry of saved) {
      if (!Array.isArray(entry)) continue;
      const [id, amount] = entry;
      if (BOOKS.some(b => b.id === id && b.status === 'available')) basketItems.set(id, Number.isInteger(amount) && amount >= +S.minPrice && amount <= +S.maxPrice ? amount : +S.minPrice);
    }
  } catch {}
  try { $('basketName').value = localStorage.getItem('ptp-name') || ''; } catch {}
  updateSelection();
  $('reviewSelection').onclick = openBasket;
  $('closeBasket').onclick = () => $('basket').close();
  $('basketRules').innerHTML = $('rules').querySelector('ol').outerHTML;
  $('basketRows').oninput = event => {
    if (!event.target.matches('[data-amount]')) return;
    basketItems.set(event.target.dataset.amount, event.target.value === '' ? '' : Number(event.target.value));
    updateSelection(); updateBasketTotal();
  };
  $('basketRows').onclick = event => {
    const button = event.target.closest('[data-remove]');
    if (!button) return;
    basketItems.delete(button.dataset.remove); updateSelection(); renderBasket();
  };
  $('acceptRules').onchange = updateBasketTotal;
  $('delivery').onchange = () => {
    $('deliveryNote').textContent = $('delivery').value === 'courier' ? 'The courier amount will be shared on WhatsApp. Please double-check your address and phone number when sending them.' : 'Agree on a meeting place in Mumbai on WhatsApp. There is no delivery charge.';
  };
  $('sendSelection').onclick = () => {
    const message = selectionMessage($('delivery').value);
    if (!message || !$('acceptRules').checked) return;
    try { localStorage.setItem('ptp-name', $('basketName').value.trim()); } catch {}
    window.open(`https://wa.me/${S.whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  };
}
