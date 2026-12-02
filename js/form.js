/* Form behaviour: validation, fake auth, remember-me, eye toggle. Emits events through `emit(name, data)`. */
(function () {
  'use strict';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var MIN_PASSWORD = 8;
  var REMEMBER_KEY = 'login.remember', DAY = 864e5;
  var params = new URLSearchParams(location.search);
  var LOGIN_LATENCY_MS = params.has('latency') ? Number(params.get('latency')) : 900;

  /* Demo name for the welcome view: "nevil.k@x.com" -> "Nevil". */
  function nameFromEmail(email) {
    var first = (email.split('@')[0].split(/[._\-+]/)[0] || '').replace(/[^a-z]/gi, '');
    return first ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : 'there';
  }

  /* Swap point for a real API. Resolve {ok:true,name} or {ok:false,message}.
     Demo rule: any valid email and password signs in, so every visitor can see the happy path.
     A password that starts with "wrong" is rejected, so the sad characters can be shown on purpose. */
  function authenticate(email, password) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (/^wrong/i.test(password)) resolve({ ok: false, message: 'Incorrect email or password.' });
        else resolve({ ok: true, name: nameFromEmail(email) });
      }, LOGIN_LATENCY_MS);
    });
  }

  function init(emit) {
    var $ = function (id) { return document.getElementById(id); };
    var form = $('form'), email = $('email'), pw = $('password'), eye = $('eye'), submit = $('submit');
    var remember = $('remember'), formErr = $('form-err'), loginView = $('loginView'), welcomeView = $('welcomeView');
    var touched = { email: false, password: false }, busy = false;
    var measure = document.createElement('canvas').getContext('2d');

    function validators() {
      return {
        email: function (v) { return !v.trim() ? 'Enter your email.' : (EMAIL_RE.test(v.trim()) ? '' : 'Enter a valid email, like name@example.com.'); },
        password: function (v) { return !v ? 'Enter your password.' : (v.length < MIN_PASSWORD ? 'Use at least ' + MIN_PASSWORD + ' characters.' : ''); }
      };
    }
    var V = validators();
    function setError(name, msg) {
      var input = name === 'email' ? email : pw, wrap = input.closest('.field'), out = $(name + '-err');
      out.textContent = msg; wrap.classList.toggle('invalid', !!msg);
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      return !msg;
    }
    function check(name) { return setError(name, V[name](name === 'email' ? email.value : pw.value)); }

    function caretFraction(input) {
      var cs = getComputedStyle(input);
      measure.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var text = input.type === 'password' ? '•'.repeat(input.value.length) : input.value;
      var pos = input.selectionStart == null ? text.length : Math.min(input.selectionStart, text.length);
      var w = measure.measureText(text.slice(0, pos)).width;
      var avail = input.clientWidth - parseFloat(cs.paddingRight) - parseFloat(cs.paddingLeft);
      return Math.max(0, Math.min(1, w / Math.max(1, avail)));
    }
    function report(input, name) { emit('input', { field: name, caret: caretFraction(input) }); }

    [[email, 'email'], [pw, 'password']].forEach(function (p) {
      var input = p[0], name = p[1];
      input.addEventListener('focus', function () { emit('focus', { field: name, caret: caretFraction(input), el: input }); });
      input.addEventListener('blur', function () {
        touched[name] = true; check(name);
        setTimeout(function () { if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('.field')) emit('blur', { field: name }); }, 0);
      });
      input.addEventListener('input', function () {
        formErr.textContent = '';
        if (touched[name]) check(name);
        emit('type', { field: name, caret: caretFraction(input) });
      });
      ['keyup', 'click', 'select'].forEach(function (ev) { input.addEventListener(ev, function () { report(input, name); }); });
    });

    eye.addEventListener('click', function () {
      var show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      var pos = pw.value.length; pw.focus({ preventScroll: true }); try { pw.setSelectionRange(pos, pos); } catch (e) {}
      emit('eye', { visible: show });
    });

    function setBtn(state) {
      if (state) submit.dataset.state = state; else delete submit.dataset.state;
      submit.setAttribute('aria-busy', String(state === 'loading'));
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      touched.email = touched.password = true;
      formErr.textContent = '';
      var okE = check('email'), okP = check('password');
      if (!okE || !okP) { (okE ? pw : email).focus(); emit('fail', { reason: 'client' }); return; }
      busy = true; setBtn('loading'); emit('loading', {});
      var minSpin = new Promise(function (r) { setTimeout(r, LOGIN_LATENCY_MS === 0 ? 0 : 650); });   // spinner never flashes: the reaction needs a beat
      var attempt = authenticate(email.value.trim(), pw.value).catch(function () { return { ok: false, message: 'Could not reach the server. Try again.' }; });
      Promise.all([attempt, minSpin]).then(function (all) {
        var res = all[0];
        if (res.ok) {
          // stay busy through the celebration so a second submit cannot start while the welcome view is pending
          setBtn('done'); saveRemember();
          emit('success', { name: res.name });
          setTimeout(function () { showWelcome(res.name); }, 3000);   // let the celebration play
        } else {
          busy = false; setBtn(null); formErr.textContent = res.message; emit('fail', { reason: 'server' });
        }
      });
    });

    function saveRemember() {
      try {
        if (remember.checked) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ email: email.value.trim(), exp: Date.now() + 30 * DAY }));
        else localStorage.removeItem(REMEMBER_KEY);
      } catch (e) {}
    }
    function loadRemember() {
      try {
        var r = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null');
        if (r && r.exp > Date.now() && r.email) { email.value = r.email; }
        else if (r) localStorage.removeItem(REMEMBER_KEY);
      } catch (e) {}
    }
    function showWelcome(name) {
      $('welcomeTitle').textContent = 'Welcome, ' + name;
      loginView.hidden = true; welcomeView.hidden = false; $('welcomeTitle').focus({ preventScroll: true });
      emit('welcome', {});
    }
    $('logout').addEventListener('click', function () {
      welcomeView.hidden = true; loginView.hidden = false;
      pw.value = ''; pw.type = 'password'; eye.setAttribute('aria-pressed', 'false');
      touched.email = touched.password = false; setError('email', ''); setError('password', ''); formErr.textContent = '';
      busy = false; setBtn(null); emit('reset', {});
    });

    $('google').addEventListener('click', function () { emit('google', {}); });
    ['forgot', 'signup'].forEach(function (id) { $(id).addEventListener('click', function (e) { e.preventDefault(); emit(id, {}); }); });

    // hover/press feedback on the primary button feeds the characters
    submit.addEventListener('pointerenter', function () { emit('hover', { on: true }); });
    submit.addEventListener('pointerleave', function () { emit('hover', { on: false }); });

    loadRemember();
  }

  window.LoginForm = { init: init, authenticate: authenticate, EMAIL_RE: EMAIL_RE, MIN_PASSWORD: MIN_PASSWORD };
})();
