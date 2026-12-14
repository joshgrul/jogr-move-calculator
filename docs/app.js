/* JoGr Move Calculator · MIT */
(() => {
  'use strict';
  const { defaults, currencies, calculate, parse } = window.MoveMath;
  const el = id => document.getElementById(id);
  const all = selector => document.querySelectorAll(selector);
  const write = (id, value) => { el(id).textContent = value; };
  const listen = (id, fn) => el(id).addEventListener('click', fn);
  const form = el('details');
  const amounts = ['subtotal', 'origin', 'discount', 'packing'];
  const fields = [...amounts, 'lineRate', 'cardRate'];
  const copyLabels = { line: 'line haul', binder: 'binder', fee: 'processing fee', ceiling: 'highest binder', materials: 'packing' };
  const KEY = 'jogr.move.quotes.v1';
  const MAX = 50;
  let currency = defaults.currency;
  let display, result, toastTimer, lastName = '', saved = [], storageOK = true;
  let mode = 'new', undo = null;
  const priceFormat = code => new Intl.NumberFormat('en-US', {style:'currency', currency:code, currencyDisplay:'narrowSymbol', minimumFractionDigits:2, maximumFractionDigits:2});
  const money = cents => display.format(cents / 100);
  const pct = bp => (bp / 100).toString() + '%';
  const element = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function toast(message) {
    clearTimeout(toastTimer);
    write('toast',message);
    el('toast').hidden = false;
    toastTimer = setTimeout(() => { el('toast').hidden = true; }, 3000);
  }
  function inputs() {
    const data = Object.fromEntries(new FormData(form));
    data.cardRate = el('cardRate').value;
    return data;
  }
  function fillForm(data, title = '', type = 'new') {
    for (const key of [...fields, 'currency']) el(key).value = data[key] ?? defaults[key];
    form.elements.method.value = data.method || 'card';
    lastName = title;
    mode = type;
    render();
  }
  function showCurrency(code) {
    currency = code;
    display = priceFormat(code);
    const symbol = display.formatToParts(0).find(v => v.type === 'currency').value;
    all('[data-unit]').forEach(node => node.textContent = symbol);
  }
  function line(id, cents) {
    const button = el(id).closest('button');
    const empty = cents == null || !Number.isFinite(cents);
    write(id, empty ? '—' : money(cents));
    button.disabled = empty || (result.ready && !result.allowed);
    button.title = 'Copy ' + copyLabels[id];
    button.setAttribute('aria-label', button.title + (empty ? '' : ' ' + money(cents)));
    button.dataset.value = empty ? '' : (cents / 100).toFixed(2);
  }
  function render() {
    const data = inputs();
    const check = data.method === 'check';
    if (check && (!Number.isFinite(parse(data.cardRate)) || parse(data.cardRate) >= 10000)) {
      data.cardRate = el('cardRate').value = defaults.cardRate;
    }
    if (data.currency !== currency || !display) showCurrency(data.currency);
    el('cardRate').disabled = check;
    write('rateHint', 'Line haul comes out of the carrier subtotal. ' + (check ? 'Checks and cash have no processing fee.' : 'The card fee applies to the deposit only.'));
    result = calculate(data);
    const q = result;
    const blocked = q.cap?.maxBinder === null || (q.ready && !q.allowed);
    const invalid = Object.keys(q.errors).length > 0;
    for (const field of fields) {
      const error = q.errors[field];
      el(field).setAttribute('aria-invalid',String(!!error));
      write('e-' + field, error || '');
    }
    for (const key of ['total', 'deposit', 'balance', 'pickup', 'delivery']) {
      write(key, q.ready ? money(q[key]) : (key === 'pickup' || key === 'delivery' ? '—' : money(0)));
    }
    const hero = document.querySelector('.hero');
    hero.classList.toggle('long', el('total').textContent.length > 10);
    hero.classList.toggle('live', q.ready);
    hero.classList.toggle('bad', blocked);
    el('fill').style.width = q.ready ? q.deposit / q.total * 100 + '%' : '0%';
    let state = 'Enter both move charges to start';
    if (q.cap) state = 'Enter origin / destination, or 0';
    if (q.ready) state = (mode === 'example' ? 'Example · ' : '') + currency + ' · ' + (check ? 'Check / cash' : 'Credit card');
    if (invalid) state = 'Check the highlighted fields';
    if (blocked) state = 'Deposit exceeds the carrier limit';
    write('state', state);
    write('announce', q.ready && !blocked ? 'Total ' + money(q.total) + '. Deposit ' + money(q.deposit) + '. Remaining ' + money(q.balance) : state);
    write('line-tag', !q.errors.lineRate ? pct(q.lineRate) : '');
    line('line', q.cap?.line);
    line('binder', q.binder);
    line('fee', q.ready ? q.fee : q.cap?.maxFee);
    write('feeTitle', check ? 'Processing fee waived' : (!q.ready && q.cap?.maxFee != null ? 'Card fee at limit' : 'Card processing fee'));
    line('materials', q.packing);
    el('packingRow').hidden = !q.packing;
    line('ceiling', q.cap?.maxBinder);
    let hint = 'Enter a carrier subtotal to see the limit.';
    if (q.cap) hint = 'Carrier balance before packing is ' + money(q.cap.carrier) + '.';
    if (q.allowed) hint = money(q.cap.maxBinder - q.binder) + ' available before the limit. Packing is excluded.';
    if (q.cap?.maxBinder === null) hint = 'Even a zero binder exceeds the carrier limit.';
    write('limitHint',hint);
    el('warning').hidden = !blocked;
    let warning = '';
    if (q.cap?.maxBinder === null) {
      warning = 'Line haul and processing already exceed the carrier balance of ' + money(q.cap.carrier) + '. Lower the line haul rate or review the payment method.';
    } else if (blocked) {
      warning = 'The deposit exceeds the carrier balance of ' + money(q.cap.carrier) + ' before packing. Reduce origin / destination or increase the discount by at least ' + money(q.excess) + '.';
    }
    write('warning', warning);
    for (const id of ['save','copy','print']) el(id).disabled = !q.allowed;
    write('document','');
    if (q.allowed) buildPrint(q);
    const canUndo = mode === 'example' && undo;
    el('sample').lastChild.textContent = canUndo ? 'Exit example' : 'Try example';
  }

  function summary(q) {
    return [
      ['Currency', currency],
      ['Carrier subtotal',money(q.subtotal)], ['Origin / destination',money(q.origin)],
      ['Discount',money(q.discount)], ['Packing materials',money(q.packing)],
      ['Payment method',form.elements.method.value === 'card' ? 'Credit card' : 'Check / cash'],
      ['Line haul (' + pct(q.lineRate) + ')',money(q.cap.line)], ['Binder after discount',money(q.binder)],
      ['Processing fee (' + pct(q.rate) + ')',money(q.fee)], ['Total move cost',money(q.total)],
      ['Required deposit',money(q.deposit)], ['Remaining balance',money(q.balance)],
      ['At pickup',money(q.pickup)], ['At delivery',money(q.delivery)]
    ];
  }
  function buildPrint(q) {
    const doc = el('document');
    doc.append(element('h2',mode === 'example' ? 'Example estimate' : 'Quote breakdown'));
    for (const row of summary(q)) {
      const div = element('div');
      div.append(element('span',row[0]),element('strong',row[1]));
      doc.append(div);
    }
    doc.append(element('p','Packing is included in the remaining balance. Confirm the final charges and payment terms with your mover.'));
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      toast('Copied to clipboard');
    } catch {
      el('copyText').value = value;
      el('copyDialog').showModal();
      el('copyText').select();
    }
  }
  function readSaved() {
    try {
      const raw = localStorage.getItem(KEY);
      const data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data)) throw new Error('Invalid storage');
      saved = data.filter(row => row && typeof row.id === 'string' && typeof row.name === 'string' &&
        Number.isFinite(row.date) && row.inputs && currencies.includes(row.inputs.currency) &&
        fields.every(key => typeof row.inputs[key] === 'string') && calculate(row.inputs).allowed);
      if (saved.length !== data.length) throw new Error('Invalid entries');
    } catch { storageOK = false; }
    updateCount();
  }
  function updateCount() {
    write('count', saved.length);
    el('count').hidden = !saved.length;
    write('historyHint', storageOK ? 'Select a quote to reopen it with the original rates.' : 'Storage is unavailable. Changes last until this tab is reloaded.');
  }
  function persist() {
    if (storageOK) {
      try { localStorage.setItem(KEY, JSON.stringify(saved)); }
      catch { storageOK = false; }
    }
    updateCount();
  }
  function showList() {
    const list = el('entries');
    const term = el('search').value.toLowerCase().trim().replaceAll(',','');
    list.replaceChildren();
    for (const item of saved) {
      const q = calculate(item.inputs);
      const price = priceFormat(item.inputs.currency).format(q.total / 100);
      const date = new Date(item.date).toLocaleDateString(undefined, {month:'short',day:'numeric',year:'numeric'});
      const detail = [price + ' ' + item.inputs.currency, pct(q.lineRate) + ' haul', date].join(' · ');
      if (!(item.name + ' ' + detail).toLowerCase().replaceAll(',','').includes(term)) continue;
      const row = element('li');
      const pick = element('button',item.name);
      pick.append(element('span',detail));
      pick.onclick = () => {
        undo = null;
        fillForm(item.inputs,item.name);
        el('historyDialog').close();
        toast('Opened ' + item.name);
        form.scrollIntoView({block:'nearest'});
      };
      const remove = element('button');
      remove.className = 'remove';
      remove.title = 'Delete quote';
      remove.setAttribute('aria-label','Delete ' + item.name);
      remove.innerHTML = '<svg aria-hidden="true"><use href="#i-trash"/></svg>';
      remove.onclick = () => {
        if (remove.textContent !== 'Delete?') {
          remove.textContent = 'Delete?';
          remove.setAttribute('aria-label','Confirm deletion of ' + item.name);
          return;
        }
        saved = saved.filter(other => other.id !== item.id);
        persist();
        showList();
        el('search').focus();
      };
      row.append(pick,remove);
      list.append(row);
    }
    if (!list.childElementCount) list.append(element('li', saved.length ? 'No matching quotes.' : 'No saved quotes yet.'));
  }
  currencies.forEach(code => el('currency').add(new Option(code,code)));
  readSaved();
  form.onsubmit = event => event.preventDefault();
  form.addEventListener('input',render);
  el('currency').addEventListener('change',() => toast('Currency changed. Amounts were not converted.'));
  listen('guide',()=>el('helpDialog').showModal());
  listen('about',()=>el('aboutDialog').showModal());
  listen('reset',() => {
    const data = inputs();
    for (const key of amounts) data[key] = '';
    if (result.errors.lineRate) data.lineRate = defaults.lineRate;
    if (result.errors.cardRate) data.cardRate = defaults.cardRate;
    undo = null;
    fillForm(data);
    el('subtotal').focus();
  });
  listen('sample',() => {
    if (mode === 'example' && undo) {
      const previous = undo;
      undo = null;
      fillForm(previous.data,previous.name);
      return;
    }
    undo = {data:inputs(), name:lastName};
    const data = {...undo.data,subtotal:'4000',origin:'650',discount:'100',packing:'150'};
    if (result.errors.lineRate) data.lineRate = defaults.lineRate;
    if (result.errors.cardRate) data.cardRate = defaults.cardRate;
    fillForm(data, 'Example', 'example');
  });
  listen('copy', () => {
    if (result.allowed) copy(['JoGr · ' + (mode === 'example' ? 'Example moving estimate' : 'Moving estimate'), ...summary(result).map(row => row.join('  '))].join('\n'));
  });
  listen('print',() => { if (result.allowed) window.print(); });
  all('[data-copy]').forEach(button => button.onclick = () => { if (!button.disabled) copy(button.dataset.value); });
  all('dialog .close').forEach(button => button.onclick = () => button.closest('dialog').close());
  listen('save',() => {
    if (!result.allowed) return;
    el('name').value = lastName || 'Quote ' + new Date().toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    write('storageHint', !storageOK ? 'Browser storage is unavailable. This quote will last until you reload the tab.' :
      saved.length >= MAX ? 'History is full. Delete an old quote from History before saving another.' : 'Saved in this browser only. Anyone using this browser profile can view these quotes.');
    el('saveForm').querySelector('button[type=submit]').disabled = saved.length >= MAX;
    el('saveDialog').showModal();
    el('name').select();
  });
  el('saveForm').onsubmit = event => {
    event.preventDefault();
    if (!result.allowed || saved.length >= MAX) return;
    lastName = el('name').value.trim() || 'Untitled quote';
    const date = Date.now();
    saved.unshift({date, id:date.toString(36) + Math.random().toString(36).slice(2,8), name:lastName, inputs:inputs()});
    persist();
    el('saveDialog').close();
    toast(storageOK ? 'Quote saved to history' : 'Saved in this tab only. Browser storage is unavailable.');
  };
  listen('history',() => {
    el('search').value = '';
    showList();
    el('historyDialog').showModal();
  });
  el('search').oninput = showList;
  window.addEventListener('storage',event => {
    if ((event.key === KEY || !event.key) && storageOK) {
      readSaved();
      if (el('historyDialog').open) showList();
    }
  });
  fillForm(defaults);
})();
