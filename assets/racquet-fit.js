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
      ['flat-striker', 'Hit flat and hard']] }
  ];

  function score(data, ans) {
    var swTarget = ({ beginner: 300, intermediate: 312, competitive: 322, advanced: 330 }[ans.level] || 318)
      + ({ 'big-fast': 6, compact: -6 }[ans.swing] || 0);
    var level = ans.level === 'advanced' ? ['advanced', 'college'] : [ans.level];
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

  function racquetCard(r, rank) {
    var c = el('div', 'fit-card');
    c.appendChild(el('div', 'fit-rank', rank === 1 ? 'Your best match' : 'Match #' + rank));
    c.appendChild(el('h3', null, r.brand + ' ' + r.model));
    c.appendChild(el('p', 'fit-specs', r.headSize + ' sq in · ' + r.weight + 'g · swingweight ' + r.swingweight + ' · ' + r.pattern));
    c.appendChild(el('p', null, r.description));
    c.appendChild(el('p', 'fit-best', 'Best for: ' + r.bestFor));
    var row = el('div', 'fit-buyrow');
    row.appendChild(buy(r.url, 'See price at Tenniszon'));
    row.appendChild(el('span', 'fit-coupon', 'Code ' + COUPON + ' = 10% off'));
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
    function render() {
      root.replaceChildren();
      var q = QUESTIONS[i];
      root.appendChild(el('div', 'fit-progress', 'Question ' + (i + 1) + ' of ' + QUESTIONS.length));
      var bar = el('div', 'fit-bar'); var fill = el('span'); fill.style.width = ((i) / QUESTIONS.length * 100) + '%'; bar.appendChild(fill); root.appendChild(bar);
      root.appendChild(el('h2', 'fit-q', q.q));
      var opts = el('div', 'fit-opts');
      q.a.forEach(function (o) {
        var b = el('button', 'fit-opt', o[1]); b.type = 'button';
        b.addEventListener('click', function () {
          ans[q.id] = o[0]; i++;
          if (i < QUESTIONS.length) render(); else { try { localStorage.setItem(KEY, JSON.stringify(ans)); } catch (e) {} onDone(ans); }
        });
        opts.appendChild(b);
      });
      root.appendChild(opts);
      if (i > 0) { var back = el('button', 'fit-back', '← Back'); back.type = 'button'; back.addEventListener('click', function () { i--; render(); }); root.appendChild(back); }
    }
    render();
  };

  window.MPTFitTop = function (root, ans) {
    root.replaceChildren(el('p', 'fit-loading', 'Finding your racquet...'));
    return loadData().then(function (data) {
      var p = score(data, ans);
      root.replaceChildren(racquetCard(p[0], 1));
    });
  };

  window.MPTFitFull = function (root, empty) {
    var ans; try { ans = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!ans) { empty.hidden = false; return; }
    loadData().then(function (data) {
      root.replaceChildren();
      root.appendChild(el('h2', 'fit-h', 'Your top 3 racquets'));
      score(data, ans).forEach(function (r, k) { root.appendChild(racquetCard(r, k + 1)); });
      root.appendChild(el('h2', 'fit-h', 'Your string setup'));
      strings(data, ans).forEach(function (s) { root.appendChild(stringCard(s, ans)); });
      root.appendChild(nextSteps('results'));
    });
  };
})();
