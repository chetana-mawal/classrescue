// All timetable decisions happen here, in plain code. The AI never picks a teacher or room.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
  const ROOMS = [...D.CLASSROOMS, ...D.LABS];
  const DAY_START = D.PERIODS[0].start;
  const DAY_END = D.PERIODS[D.PERIODS.length - 1].end;

  const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const teacherOf = name => D.TEACHERS.find(t => t.name === name);
  const who = name => name + ' ' + teacherOf(name).title;
  const label = e => D.PERIODS[e.period].label;

  const newState = () => ({ version: 0, timetable: D.TIMETABLE.map(e => ({ ...e })), unavailable: [], unresolved: [], history: [] });

  function blocked(list, type, name, period) {
    const p = D.PERIODS[period];
    return list.some(u => u.type === type && u.name === name && mins(u.from) < mins(p.end) && mins(u.to) > mins(p.start));
  }

  function validateTimetable(table) {
    const problems = [];
    const seen = new Map();
    for (const e of table) {
      for (const [kind, value] of [['Teacher', e.teacher], ['Class', e.cls], ['Room', e.room]]) {
        const key = e.period + '|' + kind + '|' + value;
        if (seen.has(key)) problems.push(kind + ' ' + value + ' has two classes at ' + label(e));
        seen.set(key, e);
      }
    }
    return problems;
  }

  // Turns the AI's JSON into a checked disruption, or a question for the coordinator.
  function checkParsed(raw, userText, table) {
    const ask = question => ({ ok: false, question });
    if (!raw || typeof raw !== 'object') return ask('I could not understand that. Who or which room is unavailable, and from what time?');
    if (raw.question) return ask(String(raw.question));
    if (raw.type !== 'teacher' && raw.type !== 'room') return ask('Is it a teacher or a room that is unavailable?');

    const said = String(userText).toLowerCase();
    const given = String(raw.name || '').toLowerCase().replace(/\b(sir|madam|maam|ma'am|mam|prof|professor)\b\.?/g, '').trim();
    let name;
    if (raw.type === 'teacher') {
      const t = D.TEACHERS.find(x => x.name.toLowerCase() === given);
      // The surname must really appear in the message, so the AI cannot guess a person.
      if (!t || !said.includes(t.name.toLowerCase())) return ask('Which teacher do you mean? Teachers: ' + D.TEACHERS.map(x => x.name).join(', ') + '.');
      name = t.name;
    } else {
      name = ROOMS.find(r => r.toLowerCase() === given);
      const number = name && name.split(' ')[1];
      const words = { 1: 'one', 2: 'two', 3: 'three' };
      if (!name || !(said.includes(number) || (words[number] && said.includes(words[number])))) return ask('Which room or lab do you mean? Rooms: ' + ROOMS.join(', ') + '.');
    }

    const isTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    let { from, to } = raw;
    let note = '';
    if (raw.lateMinutes != null) {
      const late = Number(raw.lateMinutes);
      if (raw.type !== 'teacher' || !(late > 0 && late <= 480)) return ask('How many minutes late will the teacher be?');
      if (!isTime(from)) {
        const first = table.filter(e => e.teacher === name).sort((a, b) => a.period - b.period)[0];
        if (!first) return ask(who(name) + ' has no class today. Which time is the delay for?');
        from = D.PERIODS[first.period].start;
        note = 'No start time was given, so the delay is counted from the first class at ' + from + '.';
      }
      to = clock(Math.min(mins(from) + late, mins(DAY_END)));
    }
    if (!isTime(from) || !isTime(to)) return ask('From what time, and until when, is ' + name + ' unavailable?');
    if (mins(from) >= mins(to)) return ask('The end time must be after the start time. What times do you mean?');
    if (mins(to) <= mins(DAY_START) || mins(from) >= mins(DAY_END)) return ask('That is outside college hours (09:00 to 17:00). Which time do you mean?');
    return { ok: true, disruption: { type: raw.type, name, from, to }, note };
  }

  // Possible fixes for one class, best first. Each is checked against the draft timetable.
  function options(entry, draft, unavailable) {
    const p = entry.period;
    const inPeriod = draft.filter(e => e.period === p && e.id !== entry.id);
    const teacherFree = n => !inPeriod.some(e => e.teacher === n) && !blocked(unavailable, 'teacher', n, p);
    const roomFree = r => !inPeriod.some(e => e.room === r) && !blocked(unavailable, 'room', r, p);
    const load = n => draft.filter(e => e.teacher === n).length;
    const needTeacher = blocked(unavailable, 'teacher', entry.teacher, p);
    const needRoom = blocked(unavailable, 'room', entry.room, p);
    const topic = entry.subject.replace(/ Lab$/, '');

    let teachers = [{ teacher: entry.teacher, subject: entry.subject, lab: entry.lab, rank: 0 }];
    if (needTeacher) {
      teachers = [];
      for (const t of D.TEACHERS) {
        if (t.name === entry.teacher || !teacherFree(t.name)) continue;
        const sameSubject = Object.values(t.teaches).includes(topic);
        const ownSubject = t.teaches[entry.cls];
        if (sameSubject) teachers.push({ teacher: t.name, subject: entry.subject, lab: entry.lab, rank: ownSubject ? 1 : 2 });
        else if (ownSubject) teachers.push({ teacher: t.name, subject: ownSubject, lab: false, rank: 10 });
      }
      teachers.sort((a, b) => a.rank - b.rank || load(a.teacher) - load(b.teacher));
    }

    const result = [];
    for (const t of teachers) {
      // A lab that turns into a theory period moves to a classroom.
      const mustMove = needRoom || (entry.lab && !t.lab);
      const rooms = mustMove ? (t.lab ? D.LABS : D.CLASSROOMS).filter(roomFree) : [entry.room];
      for (const room of rooms) {
        const changed = { ...entry, teacher: t.teacher, subject: t.subject, lab: t.lab, room };
        const trial = draft.map(e => (e.id === entry.id ? changed : e));
        if (validateTimetable(trial).length === 0) result.push({ changed, cost: t.rank });
      }
    }
    return result;
  }

  function whyNot(entry, draft, unavailable) {
    const reasons = [];
    const p = entry.period;
    if (blocked(unavailable, 'teacher', entry.teacher, p)) {
      const anyone = options({ ...entry, room: entry.room }, draft, unavailable.filter(u => u.type === 'teacher'));
      if (!anyone.length) reasons.push('no teacher of ' + entry.subject.replace(/ Lab$/, '') + ' or of ' + entry.cls + ' is free with a suitable room');
    }
    if (blocked(unavailable, 'room', entry.room, p)) {
      const pool = entry.lab ? D.LABS : D.CLASSROOMS;
      const free = pool.filter(r => !blocked(unavailable, 'room', r, p) && !draft.some(e => e.period === p && e.id !== entry.id && e.room === r));
      if (!free.length) reasons.push('no ' + (entry.lab ? 'working lab' : 'classroom') + ' is free');
    }
    return reasons.join(' and ') || 'no combination of free teacher and room works without a clash';
  }

  function explain(before, after) {
    const reasons = [];
    const period = label(before);
    if (after.teacher !== before.teacher) {
      const sameSubject = after.subject === before.subject;
      reasons.push(who(after.teacher) + ': free ' + period + ', ' +
        (sameSubject ? 'teaches ' + before.subject.replace(/ Lab$/, '') : 'teaches ' + after.cls + ', takes own subject. Subject changes from ' + before.subject + ' to ' + after.subject) +
        ', no clash');
    }
    if (after.room !== before.room) reasons.push(after.room + ': free ' + period + ', ' + (after.lab ? 'working lab for a lab session' : 'classroom for a theory class') + ', no clash');
    return reasons.join('. ');
  }

  // Works out a suggestion without changing the state.
  function plan(state, disruption) {
    const unavailable = [...state.unavailable, disruption];
    const hit = e => blocked(unavailable, 'teacher', e.teacher, e.period) || blocked(unavailable, 'room', e.room, e.period);
    const affected = state.timetable.filter(hit).map(e => {
      const original = D.TIMETABLE.find(o => o.id === e.id);
      const brokenFix = ['teacher', 'room'].some(k => e[k] !== original[k] && blocked([disruption], k, e[k], e.period));
      return { ...e, brokenFix, stillUnresolved: state.unresolved.includes(e.id) };
    });

    let draft = state.timetable.map(e => ({ ...e }));
    const changes = [];
    const unresolved = [];
    D.PERIODS.forEach((_, p) => {
      const todo = draft.filter(e => e.period === p && hit(e));
      if (!todo.length) return;
      // Try every combination: fix the most classes first, then prefer same-subject teachers.
      let best = null;
      (function search(i, table, fixed, cost) {
        if (i === todo.length) {
          if (!best || fixed > best.fixed || (fixed === best.fixed && cost < best.cost)) best = { table, fixed, cost };
          return;
        }
        for (const o of options(todo[i], table, unavailable)) search(i + 1, table.map(e => (e.id === o.changed.id ? o.changed : e)), fixed + 1, cost + o.cost);
        search(i + 1, table, fixed, cost);
      })(0, draft, 0, 0);
      draft = best.table;
      for (const before of todo) {
        const after = draft.find(e => e.id === before.id);
        if (hit(after)) unresolved.push({ ...after, reason: whyNot(after, draft, unavailable) });
        else changes.push({ id: before.id, before, after, reason: explain(before, after) });
      }
    });

    return { baseVersion: state.version, disruption, affected, changes, unresolved, timetable: draft, clashes: validateTimetable(draft) };
  }

  function apply(state, suggestion, message) {
    if (suggestion.baseVersion !== state.version) throw new Error('This suggestion is out of date. Send the message again.');
    const clashes = validateTimetable(suggestion.timetable);
    if (clashes.length) throw new Error('Not applied, clash found: ' + clashes.join('; '));
    return {
      version: state.version + 1,
      timetable: suggestion.timetable.map(e => ({ ...e })),
      unavailable: [...state.unavailable, suggestion.disruption],
      unresolved: suggestion.unresolved.map(e => e.id),
      history: [...state.history, { message, disruption: suggestion.disruption, changed: suggestion.changes.length, unresolved: suggestion.unresolved.length }]
    };
  }

  function notices(suggestion) {
    const changed = suggestion.changes.map(({ before, after }) => {
      const parts = [];
      if (after.teacher !== before.teacher) parts.push('New teacher: ' + who(after.teacher));
      if (after.room !== before.room) parts.push('New room: ' + after.room);
      const subject = after.subject === before.subject ? after.subject : after.subject + ' (instead of ' + before.subject + ')';
      return { period: after.period, text: after.cls + ', ' + label(after) + ': ' + subject + '. ' + parts.join('. ') + '.' };
    });
    const open = suggestion.unresolved.map(e => ({ period: e.period, text: e.cls + ', ' + label(e) + ': ' + e.subject + ' is UNRESOLVED. No replacement is available yet. Please wait for an update.' }));
    return [...changed, ...open].sort((a, b) => a.period - b.period).map(n => n.text);
  }

  const ENGINE = { newState, validateTimetable, checkParsed, plan, apply, notices, who, ROOMS };
  if (typeof module !== 'undefined') module.exports = ENGINE; else root.ENGINE = ENGINE;
})(this);
