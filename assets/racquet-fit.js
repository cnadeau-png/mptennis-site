/* MPTennis Racquet Fit: quiz, matching and result cards.
   Racquet and string data comes from Ace (assets/racquet-fit-data.json). */
(function () {
  var KEY = 'mpt_fit_answers';
  var ACE = 'https://www.acetenniscoach.ca/?utm_source=mptennis&utm_medium=racquet-fit&utm_campaign=';
  var COUPON = 'MPTENNIS10';

  var QUESTIONS = [
    { id: 'level', q: 'What level do you play?', a: [
      ['beginner', 'Just starting out'],
      ['intermediate', 'Club player (about 3.0 to 3.5)'],
      ['competitive', 'Strong club player (4.0 and up)'],
      ['advanced', 'College or open level']] },
    { id: 'swing', q: 'What does your swing look like?', a: [
      ['compact', 'Short and compact'],
      ['moderate', 'Medium, modern swing'],
      ['big-fast', 'Big and fast'],
      ['heavy-topspin', 'Lots of topspin, a big whip'],
      ['flat', 'Flat and driving']] },
    { id: 'miss', q: 'Where do your misses go?', a: [
      ['control', 'Long or wide. Too much power'],
      ['power', 'Short or into the net. Not enough depth'],
      ['stability', 'Racquet gets pushed around by big balls'],
      ['spin', 'Ball goes flat. Not enough spin']] },
    { id: 'arm', q: 'Any arm, elbow or wrist pain?', a: [
      ['yes', 'Yes, it bothers me'],
      ['sometimes', 'Sometimes after long matches'],
      ['no', 'No, my arm feels fine']] },
    { id: 'style', q: 'How do you like to win points?', a: [
      ['heavy-topspin', 'Grind from the back with spin'],
      ['aggressive-baseliner', 'Attack from the baseline'],
      ['all-court', 'Mix it up, come to net'],
      ['big-server', 'Big serve, first strike'],
      ['counterpuncher', 'Get everything back'],
      ['flat-striker', 'Hit flat and hard']] },
    { id: 'current', type: 'text', q: 'What racquet do you use now?', hint: 'Optional. Type it the way you would say it, like "Pure Drive" or "old Head Prestige".' },
    { id: 'feel', q: 'How does your racquet feel to swing?', only: function (a) { return !!a.current; }, a: [
      ['heavy', 'Heavy. I am often late'],
      ['right', 'About right'],
      ['light', 'Light. It gets pushed around']] }
  ];

  function score(data, ans) {
    var swTarget = ({ beginner: 300, intermediate: 312, competitive: 322, advanced: 330 }[ans.level] || 318)
      + ({ 'big-fast': 6, compact: -6 }[ans.swing] || 0);
    var level = ans.level === 'advanced' ? ['advanced', 'college'] : [ans.level];
    var own = matchOwn(data, ans.current);
    var arm = ans.arm === 'yes' ? 3 : ans.arm === 'sometimes' ? 1 : 0;
    var list = data.racquets.map(function (r) {
      var s = 0;
      if (r.identities.indexOf(ans.style) > -1) s += 3;
      var pm = ans.miss === 'control'
        ? r.priorities.some(function (p) { return ['control', 'feel', 'precision'].indexOf(p) > -1; })
        : r.priorities.indexOf(ans.miss) > -1;
      if (pm) s += 2;
      if (r.swingStyles.indexOf(ans.swing) > -1) s += 2;
      if (r.level.some(function (l) { return level.indexOf(l) > -1; })) s += 2;
      if (arm && r.priorities.indexOf('comfort') > -1) s += arm;
      if (ans.arm === 'yes' && r.swingweight > 330) s -= 2;
      s -= Math.abs((r.swingweight || swTarget) - swTarget) / 8;
      if (ans.feel === 'heavy' && r.swingweight < swTarget) s += 1;
      if (ans.feel === 'light' && r.swingweight > swTarget) s += 1;
      if (own && r.id === own.id) s -= 100;
      return { r: r, s: s };
    });
    list.sort(function (a, b) { return b.s - a.s; });
    var picks = [], brands = {};
    // Top 3, at most 2 from one brand so players see real options.
    list.forEach(function (x) {
      if (picks.length < 3 && (brands[x.r.brand] || 0) < 2) { picks.push(x.r); brands[x.r.brand] = (brands[x.r.brand] || 0) + 1; }
    });
    return picks;
  }

  // Best guess at their racquet from what they typed. Used only for specs, never shown as a pick.
  function norm(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function matchOwn(data, typed) {
    var t = norm(typed); if (t.length < 3) return null;
    var words = t.split(' ').filter(function (w) { return w.length > 1 && ['the', 'old', 'new', 'my'].indexOf(w) < 0; });
    var best = null, bestN = 0;
    data.racquets.forEach(function (r) {
      var name = norm(r.brand + ' ' + r.model), n = 0;
      words.forEach(function (w) { if (name.indexOf(w) > -1) n += /\d/.test(w) ? 2 : 1; });
      if (n > bestN) { bestN = n; best = r; }
    });
    var need = Math.min(2, words.length);
    return bestN >= need ? best : null;
  }

  function compareLine(r, ans, own) {
    if (!ans.current) return null;
    var name = ans.current.replace(/^\s*(my|an|a|the)\s+/i, '');
    if (own) {
      var d = r.swingweight - own.swingweight;
      var a = Math.abs(d), how = a < 6 ? 'Swings about the same as' : a < 10 ? (d < 0 ? 'A little easier to swing than' : 'A little more solid than') : (d < 0 ? 'Noticeably easier to swing than' : 'Noticeably more solid and stable than');
      var sw = how + ' yours (swingweight ' + own.swingweight + ' → ' + r.swingweight + '. A change under 6 is hard to feel; 10 or more you will notice).';
      var head = r.headSize !== own.headSize ? ' Head size ' + own.headSize + ' → ' + r.headSize + (r.headSize > own.headSize ? ', more forgiving.' : ', more precise.') : '';
      return 'Vs your ' + name + ' (current model specs): ' + sw + head;
    }
    var tip = ans.feel === 'heavy' ? (r.swingweight <= 318 ? 'should feel quicker than your ' + name + ', which helps if you are late.' : 'is not a light frame, so pair it with a slightly lower tension.')
      : ans.feel === 'light' ? (r.swingweight >= 320 ? 'should feel more solid than your ' + name + ' on big balls.' : 'is easy to swing. Add lead tape at 3 and 9 if it feels light.')
      : 'has a swingweight of ' + r.swingweight + '. Demo it next to your ' + name + ' and feel the difference.';
    return 'Vs your ' + name + ': this one ' + tip.replace(' than your ' + name, ' than yours').replace(' next to your ' + name, ' next to yours');
  }

  function strings(data, ans) {
    var want = ans.arm !== 'no' ? 'comfort' : ans.miss === 'power' ? 'power' : ans.miss === 'spin' ? 'spin' : 'control';
    var list = data.strings.map(function (s) {
      var v = 0;
      if (s.playerTypes.indexOf(ans.style) > -1) v += 3;
      if (s.bestFor.indexOf(want) > -1) v += ans.arm === 'yes' ? 4 : 2;
      if (s.crossOnly) v -= 2;
      return { s: s, v: v };
    });
    list.sort(function (a, b) { return b.v - a.v; });
    return list.slice(0, 2).map(function (x) { return x.s; });
  }

  function tensionTip(ans) {
    if (ans.arm === 'yes') return 'Arm pain: string at the low end of the range, and think about a softer string in the crosses.';
    if (ans.miss === 'control') return 'Misses go long: string toward the middle of the range for more control.';
    if (ans.miss === 'power') return 'Misses land short: string at the low end of the range for easy depth.';
    return 'Start in the middle of the range and adjust after a few sessions.';
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function buy(url, label) { var a = el('a', 'fit-buy', label); a.href = url; a.target = '_blank'; a.rel = 'noopener sponsored'; return a; }

  function racquetCard(r, rank, cmp) {
    var c = el('div', 'fit-card');
    c.appendChild(el('div', 'fit-rank', rank === 1 ? 'Your best match' : 'Match #' + rank));
    c.appendChild(el('h3', null, r.brand + ' ' + r.model));
    c.appendChild(el('p', 'fit-specs', r.headSize + ' sq in · ' + r.weight + 'g · swingweight ' + r.swingweight + ' · ' + r.pattern));
    c.appendChild(el('p', null, r.description));
    c.appendChild(el('p', 'fit-best', 'Best for: ' + r.bestFor));
    if (cmp) c.appendChild(el('p', 'fit-compare', cmp));
    var row = el('div', 'fit-buyrow');
    var host = ''; try { host = new URL(r.url).hostname; } catch (e) {}
    if (/tenniszon/.test(host)) {
      row.appendChild(buy(r.url, 'See price at Tenniszon'));
      row.appendChild(el('span', 'fit-coupon', 'Code ' + COUPON + ' = 10% off'));
    } else if (/tennis-warehouse/.test(host)) {
      row.appendChild(buy(r.url, 'See price at Tennis Warehouse'));
    } else {
      row.appendChild(buy(r.url, 'See this racquet'));
    }
    c.appendChild(row);
    return c;
  }

  function stringCard(s, ans) {
    var c = el('div', 'fit-card');
    c.appendChild(el('div', 'fit-rank', 'String pick'));
    c.appendChild(el('h3', null, s.brand + ' ' + s.model));
    c.appendChild(el('p', 'fit-specs', s.type + ' · ' + s.gauge + ' · tension ' + s.tension + ' lbs'));
    c.appendChild(el('p', null, s.description));
    c.appendChild(el('p', 'fit-best', tensionTip(ans)));
    var row = el('div', 'fit-buyrow');
    row.appendChild(buy(s.url, 'See this string'));
    c.appendChild(row);
    return c;
  }

  function nextSteps(campaign) {
    var c = el('div', 'fit-next');
    var a1 = el('a', 'fit-next-btn', 'Questions about your pick? Ask Ace');
    a1.href = ACE + campaign + '-ask'; a1.target = '_blank'; a1.rel = 'noopener';
    var a2 = el('a', 'fit-next-btn alt', 'Want to win more matches? Try Ace coaching');
    a2.href = ACE + campaign + '-coach'; a2.target = '_blank'; a2.rel = 'noopener';
    c.appendChild(a1); c.appendChild(a2);
    return c;
  }

  function loadData() { return fetch('/assets/racquet-fit-data.json?v=1').then(function (r) { return r.json(); }); }

  // Quiz page
  window.MPTFitQuiz = function (root, onDone) {
    var ans = {}, i = 0;
    function next() {
      i++;
      while (i < QUESTIONS.length && QUESTIONS[i].only && !QUESTIONS[i].only(ans)) i++;
      if (i < QUESTIONS.length) render(); else { try { localStorage.setItem(KEY, JSON.stringify(ans)); } catch (e) {} onDone(ans); }
    }
    function render() {
      root.replaceChildren();
      var q = QUESTIONS[i];
      root.appendChild(el('div', 'fit-progress', 'Question ' + (i + 1) + ' of ' + (ans.current ? QUESTIONS.length : QUESTIONS.length - 1)));
      var bar = el('div', 'fit-bar'); var fill = el('span'); fill.style.width = ((i) / QUESTIONS.length * 100) + '%'; bar.appendChild(fill); root.appendChild(bar);
      root.appendChild(el('h2', 'fit-q', q.q));
      var opts = el('div', 'fit-opts');
      if (q.type === 'text') {
        if (q.hint) root.appendChild(el('p', 'fit-hint', q.hint));
        var inp = el('input', 'fit-input'); inp.type = 'text'; inp.maxLength = 60; inp.placeholder = 'e.g. Babolat Pure Drive'; inp.value = ans[q.id] || '';
        inp.setAttribute('aria-label', q.q);
        var go = el('button', 'fit-opt fit-go', 'Next'); go.type = 'button';
        var skip = el('button', 'fit-opt', "Skip. I don't have one or don't know"); skip.type = 'button';
        function done(v) { ans[q.id] = v; if (!v) delete ans.feel; next(); }
        go.addEventListener('click', function () { done(inp.value.trim()); });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(inp.value.trim()); });
        skip.addEventListener('click', function () { done(''); });
        opts.appendChild(inp); opts.appendChild(go); opts.appendChild(skip);
      } else q.a.forEach(function (o) {
        var b = el('button', 'fit-opt', o[1]); b.type = 'button';
        b.addEventListener('click', function () { ans[q.id] = o[0]; next(); });
        opts.appendChild(b);
      });
      root.appendChild(opts);
      if (i > 0) { var back = el('button', 'fit-back', '← Back'); back.type = 'button'; back.addEventListener('click', function () { i--; while (i > 0 && QUESTIONS[i].only && !QUESTIONS[i].only(ans)) i--; render(); }); root.appendChild(back); }
    }
    render();
  };

  window.MPTFitTop = function (root, ans) {
    root.replaceChildren(el('p', 'fit-loading', 'Finding your racquet...'));
    return loadData().then(function (data) {
      var p = score(data, ans);
      var own = matchOwn(data, ans.current);
      root.replaceChildren(racquetCard(p[0], 1, compareLine(p[0], ans, own)));
    });
  };

  window.MPTFitFull = function (root, empty) {
    var ans; try { ans = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!ans) { empty.hidden = false; return; }
    loadData().then(function (data) {
      root.replaceChildren();
      root.appendChild(el('h2', 'fit-h', 'Your top 3 racquets'));
      var own = matchOwn(data, ans.current);
      score(data, ans).forEach(function (r, k) { root.appendChild(racquetCard(r, k + 1, compareLine(r, ans, own))); });
      root.appendChild(el('h2', 'fit-h', 'Your string setup'));
      strings(data, ans).forEach(function (s) { root.appendChild(stringCard(s, ans)); });
      root.appendChild(nextSteps('results'));
    });
  };
})();
