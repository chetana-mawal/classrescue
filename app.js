/* global DATA, ENGINE */
(function () {
  const $ = id => document.getElementById(id);
  const EXAMPLES = ['Patil sir is on leave after 11', "Patil sir won't be there post 11", 'Lab 2 PCs are down today',
    'Deshmukh sir is on leave today', 'Patil sir will be 30 minutes late', 'Sir is not coming'];
  let state = ENGINE.newState();
  let pending = null;   // suggestion waiting for Apply
  let lastShown = null; // suggestion shown in the panels
  let talk = [];        // unfinished conversation with the AI
  let run = 0;          // lets Reset cancel a reply that is still on its way

  // Text is always added with textContent, never as HTML.
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function fill(id, nodes, emptyText) {
    $(id).replaceChildren(...(nodes.length ? nodes : [el('p', emptyText, 'empty')]));
  }
  const list = items => { const ul = el('ul'); ul.append(...items.map(t => el('li', t))); return ul; };
  function say(text, kind) { $('status').textContent = text; $('status').className = kind || ''; }
  const line = e => e.cls + ', ' + DATA.PERIODS[e.period].label + ': ' + e.subject;

  function drawTable() {
    const table = pending ? pending.timetable : state.timetable;
    const open = pending ? pending.unresolved.map(u => u.id) : state.unresolved;
    $('tableTitle').textContent = pending ? 'Updated timetable (preview, not applied)' : state.version ? 'Updated timetable' : "Today's timetable";

    const head = el('tr');
    head.append(el('th', 'Time'), ...DATA.CLASSES.map(c => el('th', c)));
    const rows = DATA.PERIODS.map((p, i) => {
      const tr = el('tr');
      tr.append(el('th', p.label));
      DATA.CLASSES.forEach(cls => {
        const now = table.find(e => e.period === i && e.cls === cls);
        const was = DATA.TIMETABLE.find(e => e.id === now.id);
        const td = el('td');
        const field = (key, tag) => {
          const row = el(tag);
          if (now[key] !== was[key]) row.append(el('del', was[key]), ' ');
          row.append(now[key]);
          td.append(row);
        };
        field('subject', 'strong'); field('teacher', 'small'); field('room', 'small');
        if (open.includes(now.id)) { td.className = 'open'; td.append(el('span', 'NO SOLUTION', 'tag')); }
        else if (['subject', 'teacher', 'room'].some(k => now[k] !== was[k])) { td.className = 'changed'; td.append(el('span', 'CHANGED', 'tag')); }
        tr.append(td);
      });
      return tr;
    });
    $('table').replaceChildren(head, ...rows);
  }

  function drawPanels() {
    const s = lastShown;
    const affected = s ? s.affected.map(e => line(e) + ' (' + e.teacher + ', ' + e.room + ')' +
      (e.brokenFix ? '. An earlier fix no longer works.' : '') + (e.stillUnresolved ? '. Still unresolved from before.' : '')) : [];
    fill('affected', affected.length ? [list(affected)] : [], s ? 'No classes are affected.' : 'Nothing yet.');

    const changes = [];
    if (s) {
      const broken = s.affected.filter(e => e.brokenFix);
      if (broken.length) changes.push(el('p', 'Earlier fix broken for: ' + broken.map(line).join('; ') + '. Repair shown below.', 'msg changed'));
      s.changes.forEach(c => changes.push(el('div', line(c.before) + ' → ' + c.reason + '.', 'msg')));
      s.unresolved.forEach(u => changes.push(el('div', 'Cannot fix ' + line(u) + ': ' + u.reason + '.', 'msg open')));
    }
    fill('changes', changes, s ? 'No change is needed.' : 'Nothing yet.');

    const notes = s ? ENGINE.notices(s) : [];
    fill('notice', notes.map(t => el('div', t, 'msg')), 'Nothing to send.');
    $('copy').disabled = !notes.length;

    fill('history', state.history.length ? [list(state.history.map(h =>
      '"' + h.message + '": ' + h.disruption.name + ' unavailable ' + h.disruption.from + ' to ' + h.disruption.to +
      '. Changed ' + h.changed + ', unresolved ' + h.unresolved + '.'))] : [], 'No disruptions applied today.');
  }

  function draw() { drawTable(); drawPanels(); $('apply').disabled = !pending; }

  async function submit(event) {
    event.preventDefault();
    const text = $('message').value.trim();
    if (!text) return;
    const mine = ++run;
    const messages = [...talk, { role: 'user', text }].slice(-7);
    $('send').disabled = true;
    say('Reading your message…');
    try {
      const reply = await fetch('/api/parse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) });
      const raw = await reply.json().catch(() => null);
      if (!reply.ok || !raw) throw new Error((raw && raw.error) || 'The AI service is not reachable.');
      if (mine !== run) return;

      const userText = messages.filter(m => m.role === 'user').map(m => m.text).join(' ');
      const checked = ENGINE.checkParsed(raw, userText, state.timetable);
      pending = null;
      lastShown = null;
      if (!checked.ok) {
        talk = [...messages, { role: 'model', text: checked.question }];
        say(checked.question, 'ask');
        $('message').value = '';
      } else {
        talk = [];
        const d = checked.disruption;
        pending = lastShown = { ...ENGINE.plan(state, d), message: userText };
        say('Understood: ' + d.name + ' unavailable from ' + d.from + ' to ' + d.to + '. ' + checked.note + ' Check the preview, then press Apply changes.');
        $('message').value = '';
      }
      draw();
    } catch (err) {
      if (mine === run) say(err.message + ' Nothing was changed.', 'error');
    } finally {
      if (mine === run) $('send').disabled = false;
    }
  }

  $('form').addEventListener('submit', submit);
  $('apply').addEventListener('click', () => {
    try {
      state = ENGINE.apply(state, pending, pending.message);
      pending = null;
      say('Changes applied. You can report another problem.');
    } catch (err) { say(err.message, 'error'); }
    draw();
  });
  $('reset').addEventListener('click', () => {
    run++; state = ENGINE.newState(); pending = lastShown = null; talk = [];
    $('message').value = ''; $('send').disabled = false; say(''); draw();
  });
  $('copy').addEventListener('click', async () => {
    const text = 'Timetable update\n' + ENGINE.notices(lastShown).join('\n');
    try { await navigator.clipboard.writeText(text); say('Notice copied.' + (pending ? ' Apply the changes before sending it.' : '')); }
    catch (e) { say('Copy failed. Select the notice text and copy it.', 'error'); }
  });
  EXAMPLES.forEach(text => {
    const b = el('button', text);
    b.type = 'button';
    b.onclick = () => { $('message').value = text; $('message').focus(); };
    $('examples').append(b);
  });
  draw();
})();
