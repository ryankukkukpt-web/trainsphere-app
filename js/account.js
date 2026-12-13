// Register, log in and the account page. Talks to the TrainSphere server
// (Supabase) with the same public key the app ships with; the server's
// row-level security decides what each account may read and write.
(function () {
  'use strict';

  // The one place the server address lives. Change it here if the server moves.
  var SERVER_URL = 'https://api.trainsphere.net';
  var PUBLIC_KEY = 'sb_publishable_RRSi0OExnbGh0xCqS0OIbL_WqsXVCTg';
  var DOC_BUCKET = 'trainer-documents';
  var MAX_FILE_MB = 10;
  var FILE_TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  // The five documents the server asks of every trainer before approval.
  var DOCUMENTS = [
    { type: 'drivers_license', name: "Driver's licence or ID", what: 'Front of your licence, ID card or passport.' },
    { type: 'proof_of_address', name: 'Proof of address', what: 'A utility bill or bank letter from the last 3 months.' },
    { type: 'qualification', name: 'Qualification', what: 'Your personal training qualification.' },
    { type: 'certification', name: 'Certification', what: 'A current certificate, such as first aid or CPR.' },
    { type: 'diploma', name: 'Diploma', what: 'A diploma or degree in fitness, sport or health.' }
  ];

  var ROLES = { client: 'Client', trainer: 'Trainer', gym: 'Gym', studio: 'Studio', admin: 'Admin' };

  var page = document.body.getAttribute('data-page');
  if (!window.supabase || !window.supabase.createClient) {
    show(document.querySelector('[data-message]'), 'error',
      'This page could not load what it needs. Check your connection and refresh.');
    return;
  }
  var db = window.supabase.createClient(SERVER_URL, PUBLIC_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  if (page === 'register') initRegister();
  if (page === 'login') initLogin();
  if (page === 'account') initAccount();

  // ---------------------------------------------------------------- helpers

  function $(sel, root) { return (root || document).querySelector(sel); }

  function show(box, kind, text) {
    if (!box) return;
    box.className = 'notice ' + (kind || '');
    box.textContent = text;
    box.hidden = !text;
    if (text) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function busy(button, on, label) {
    if (!button) return;
    if (on) { button.dataset.label = button.textContent; button.textContent = label; button.disabled = true; }
    else { button.textContent = button.dataset.label || button.textContent; button.disabled = false; }
  }

  // Server and network errors in words people understand.
  function friendly(err) {
    var msg = (err && (err.message || err.error_description || err.msg)) || String(err || '');
    var m = msg.toLowerCase();
    if (m.indexOf('failed to fetch') >= 0 || m.indexOf('networkerror') >= 0 || m.indexOf('load failed') >= 0)
      return "Can't reach the TrainSphere server right now. Check your connection and try again in a few minutes.";
    if (m.indexOf('invalid login') >= 0) return "That email and password don't match an account.";
    if (m.indexOf('already registered') >= 0 || m.indexOf('already been registered') >= 0)
      return 'There is already an account with that email. Log in instead.';
    if (m.indexOf('email not confirmed') >= 0) return 'Confirm your email first: open the link we sent you.';
    if (m.indexOf('password') >= 0 && m.indexOf('characters') >= 0) return 'Use a password of at least 8 characters.';
    if (m.indexOf('rate limit') >= 0 || m.indexOf('too many') >= 0) return 'Too many tries. Wait a minute and try again.';
    if (m.indexOf('duplicate key') >= 0 || m.indexOf('trainer_documents_latest_type') >= 0)
      return 'You have already sent this document. It is waiting to be checked.';
    if (m.indexOf('payload too large') >= 0 || m.indexOf('maximum allowed size') >= 0)
      return 'That file is too big. Send one under ' + MAX_FILE_MB + ' MB.';
    return msg ? 'Something went wrong: ' + msg.replace(/^error:\s*/i, '') : 'Something went wrong. Try again.';
  }

  function value(form, name) {
    var el = form.querySelector('[name="' + name + '"]:checked') ||
      form.querySelector('[name="' + name + '"]:not([type=radio])');
    return el ? String(el.value || '').trim() : '';
  }

  function nextPage() {
    var next = new URLSearchParams(location.search).get('next');
    return next && /^[a-z]+\.html$/.test(next) ? next : 'account.html';
  }

  // ---------------------------------------------------------------- register

  function initRegister() {
    var form = $('#register-form');
    var box = $('[data-message]');
    var role = new URLSearchParams(location.search).get('as');
    if (role && form.elements.role) {
      var input = form.querySelector('input[name=role][value="' + role + '"]');
      if (input) input.checked = true;
    }

    db.auth.getSession().then(function (r) {
      if (r.data && r.data.session) $('[data-signed-in]').hidden = false;
    });
    window.TSPlaces.setup(form, { country: 'South Africa' }).catch(function () {
      show(box, 'error', 'The country list could not load. Check your connection and refresh.');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      show(box, '', '');
      var place = window.TSPlaces.values(form);
      var detailsProblem = window.TSPlaces.problem(value(form, 'phone'), place.country, place.city, value(form, 'address'));
      if (detailsProblem) return show(box, 'error', detailsProblem);
      if (!form.reportValidity()) return;
      var password = form.elements.password.value;
      if (password.length < 8) return show(box, 'error', 'Use a password of at least 8 characters.');
      if (password !== form.elements.password2.value) return show(box, 'error', "The two passwords don't match.");

      var button = form.querySelector('button[type=submit]');
      busy(button, true, 'Creating your account…');
      var chosen = value(form, 'role') || 'client';
      db.auth.signUp({
        email: value(form, 'email').toLowerCase(),
        password: password,
        options: {
          emailRedirectTo: new URL('account.html', location.href).href,
          data: {
            role: chosen,
            first_name: value(form, 'first_name'),
            last_name: value(form, 'last_name'),
            phone: value(form, 'phone'),
            country: place.country,
            city: place.city,
            address: value(form, 'address')
          }
        }
      }).then(function (r) {
        if (r.error) throw r.error;
        // An existing, confirmed email comes back as a user with no identities.
        if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0)
          throw new Error('User already registered');
        if (r.data.session) {
          // The address column comes with migration 026; before that this
          // fails quietly and the app asks for the address at first log in.
          return db.from('users').update({ address: value(form, 'address') }).eq('id', r.data.user.id)
            .then(function () {}, function () {})
            .then(function () { location.href = 'account.html?welcome=1'; });
        } else {
          form.hidden = true;
          show(box, 'ok', 'Nearly there. We sent a link to ' + value(form, 'email') +
            '. Open it to confirm your email, then log in.');
        }
      }).catch(function (err) {
        show(box, 'error', friendly(err));
      }).then(function () { busy(button, false); });
    });
  }

  // ---------------------------------------------------------------- log in

  function initLogin() {
    var form = $('#login-form');
    var box = $('[data-message]');
    db.auth.getSession().then(function (r) {
      if (r.data && r.data.session) location.replace(nextPage());
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      show(box, '', '');
      if (!form.reportValidity()) return;
      var button = form.querySelector('button[type=submit]');
      busy(button, true, 'Logging in…');
      db.auth.signInWithPassword({
        email: value(form, 'email').toLowerCase(),
        password: form.elements.password.value
      }).then(function (r) {
        if (r.error) throw r.error;
        location.href = nextPage();
      }).catch(function (err) {
        show(box, 'error', friendly(err));
        busy(button, false);
      });
    });
  }

  // ---------------------------------------------------------------- account

  function initAccount() {
    var box = $('[data-message]');
    db.auth.getSession().then(function (r) {
      var session = r.data && r.data.session;
      if (!session) { location.replace('login.html?next=account.html'); return; }
      return loadProfile(session.user).catch(function (err) {
        $('[data-loading]').hidden = true;
        show(box, 'error', friendly(err));
      });
    });

    $('[data-sign-out]').addEventListener('click', function () {
      db.auth.signOut().then(function () { location.href = 'login.html'; });
    });
  }

  function loadProfile(user) {
    return db.from('app_user_view').select('*').eq('id', user.id).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var p = r.data;
      if (!p) throw new Error('Your account was created but its profile is not ready yet. Refresh in a moment.');
      $('[data-loading]').hidden = true;
      $('[data-account]').hidden = false;

      var welcome = new URLSearchParams(location.search).get('welcome');
      $('[data-hello]').textContent = (welcome ? 'Welcome, ' : 'Hi, ') + (p.first_name || 'there') + '.';
      $('[data-role]').textContent = ROLES[p.role] || p.role;
      $('[data-email]').textContent = p.email || user.email;
      $('[data-since]').textContent = new Date(p.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      if (welcome) {
        show($('[data-message]'), 'ok', p.role === 'trainer'
          ? 'Your account is ready. Send your five documents below so we can approve you, then download the app and log in with the same email and password.'
          : 'Your account is ready. Download the app and log in with the same email and password.');
        history.replaceState(null, '', 'account.html');
      }

      fillProfileForm(p);
      if (p.role === 'trainer') return loadTrainer(user, p);
    });
  }

  function fillProfileForm(p) {
    var form = $('#profile-form');
    ['first_name', 'last_name', 'phone', 'address'].forEach(function (k) {
      if (form.elements[k]) form.elements[k].value = p[k] || '';
    });
    // Before migration 026 the server has no address column; the field is
    // then shown but not saved here (the app keeps it on the phone).
    var serverHasAddress = Object.prototype.hasOwnProperty.call(p, 'address');
    window.TSPlaces.setup(form, { country: p.country || 'South Africa', city: p.city || '' }).catch(function () {
      show($('[data-profile-message]'), 'error', 'The country list could not load. Check your connection and refresh.');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var box = $('[data-profile-message]');
      show(box, '', '');
      var place = window.TSPlaces.values(form);
      var detailsProblem = window.TSPlaces.problem(value(form, 'phone'), place.country, place.city, value(form, 'address'));
      if (detailsProblem) return show(box, 'error', detailsProblem);
      if (!form.reportValidity()) return;
      var button = form.querySelector('button[type=submit]');
      busy(button, true, 'Saving…');
      var change = {
        first_name: value(form, 'first_name'),
        last_name: value(form, 'last_name'),
        phone: value(form, 'phone'),
        country: place.country,
        city: place.city
      };
      if (serverHasAddress) change.address = value(form, 'address');
      var jobs = [db.from('users').update(change).eq('id', p.id)];
      var trainer = $('#trainer-form');
      if (p.role === 'trainer' && trainer) {
        jobs.push(db.from('trainer_profiles').update({
          display_name: [change.first_name, change.last_name].filter(Boolean).join(' '),
          bio: value(trainer, 'bio'),
          years_experience: parseInt(value(trainer, 'years_experience'), 10) || 0
        }).eq('user_id', p.id));
      }
      Promise.all(jobs).then(function (results) {
        results.forEach(function (r) { if (r.error) throw r.error; });
        $('[data-hello]').textContent = 'Hi, ' + (change.first_name || 'there') + '.';
        show(box, 'ok', 'Saved. The app shows the change the next time it syncs.');
      }).catch(function (err) {
        show(box, 'error', friendly(err));
      }).then(function () { busy(button, false); });
    });
  }

  // ---------------------------------------------------------------- trainer

  function loadTrainer(user, p) {
    document.querySelectorAll('[data-trainer]').forEach(function (el) { el.hidden = false; });
    var status = p.trainer_verification_status || 'pending';
    var badge = $('[data-verification]');
    badge.className = 'status ' + status;
    badge.textContent = { pending: 'Waiting for approval', approved: 'Approved', rejected: 'Not approved', suspended: 'Suspended' }[status] || status;

    return Promise.all([
      db.from('trainer_profiles').select('bio, years_experience').eq('user_id', user.id).maybeSingle(),
      db.from('trainer_documents').select('*').eq('trainer_id', user.id).order('uploaded_at', { ascending: false })
    ]).then(function (res) {
      if (res[0].data) {
        var t = $('#trainer-form');
        t.querySelector('[name=bio]').value = res[0].data.bio || '';
        t.querySelector('[name=years_experience]').value = res[0].data.years_experience || '';
      }
      if (res[1].error) throw res[1].error;
      renderDocuments(user, res[1].data || []);
    });
  }

  function renderDocuments(user, rows) {
    var list = $('[data-docs]');
    list.textContent = '';
    var sent = 0;
    DOCUMENTS.forEach(function (doc) {
      // Newest row of this type decides what is shown.
      var latest = rows.filter(function (r) { return r.document_type === doc.type; })[0];
      if (latest && latest.status !== 'rejected') sent++;
      list.appendChild(documentRow(user, doc, latest));
    });
    $('[data-docs-count]').textContent = sent + ' of ' + DOCUMENTS.length + ' sent';
  }

  function documentRow(user, doc, latest) {
    var li = document.createElement('li');
    var title = document.createElement('b');
    title.textContent = doc.name;
    var badge = document.createElement('span');
    var state = latest ? latest.status : 'missing';
    badge.className = 'status ' + (latest ? latest.status : '');
    badge.textContent = { missing: 'Not sent', pending: 'Being checked', approved: 'Approved', rejected: 'Send again' }[state];
    var what = document.createElement('span');
    what.className = 'what';
    what.textContent = doc.what;
    li.append(title, badge, what);

    if (latest) {
      var file = document.createElement('span');
      file.className = 'file';
      file.textContent = latest.original_filename + ' · ' +
        new Date(latest.uploaded_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
      var view = document.createElement('a');
      view.href = '#';
      view.textContent = 'View';
      view.addEventListener('click', function (e) {
        e.preventDefault();
        db.storage.from(DOC_BUCKET).createSignedUrl(latest.storage_path, 120).then(function (r) {
          if (r.error) throw r.error;
          window.open(r.data.signedUrl, '_blank', 'noopener');
        }).catch(function (err) { alert(friendly(err)); });
      });
      file.appendChild(view);
      li.appendChild(file);
      if (latest.status === 'rejected' && latest.rejection_reason) {
        var reason = document.createElement('span');
        reason.className = 'reason';
        reason.textContent = 'Why: ' + latest.rejection_reason;
        li.appendChild(reason);
      }
    }

    // A document that is being checked or approved cannot be replaced.
    if (!latest || latest.status === 'rejected') {
      var pick = document.createElement('div');
      pick.className = 'pick';
      var label = document.createElement('label');
      label.className = 'btn' + (latest ? '' : ' ghost');
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = Object.keys(FILE_TYPES).join(',') + ',.pdf,.jpg,.jpeg,.png,.webp';
      label.append(input, document.createTextNode(latest ? 'Send a new one' : 'Choose file'));
      var note = document.createElement('span');
      note.className = 'hint';
      note.textContent = 'PDF, JPG, PNG or WebP, up to ' + MAX_FILE_MB + ' MB.';
      pick.append(label, note);
      li.appendChild(pick);
      input.addEventListener('change', function () {
        if (input.files && input.files[0]) upload(user, doc, input.files[0], li, note);
        input.value = '';
      });
    }
    return li;
  }

  function upload(user, doc, file, li, note) {
    var ext = FILE_TYPES[file.type];
    if (!ext) { note.textContent = 'That file type is not accepted. Send a PDF, JPG, PNG or WebP.'; note.style.color = '#ffb3a8'; return; }
    if (file.size > MAX_FILE_MB * 1024 * 1024) { note.textContent = 'That file is ' + (file.size / 1048576).toFixed(1) + ' MB. Send one under ' + MAX_FILE_MB + ' MB.'; note.style.color = '#ffb3a8'; return; }

    var bar = document.createElement('div');
    bar.className = 'progress';
    bar.innerHTML = '<i></i>';
    li.querySelector('.pick').replaceWith(bar);
    requestAnimationFrame(function () { bar.firstChild.style.width = '70%'; });

    // Each upload gets its own name: the server keeps every file it is sent.
    var path = user.id + '/' + doc.type + '_' + Date.now() + '.' + ext;
    db.storage.from(DOC_BUCKET).upload(path, file, { contentType: file.type, upsert: false }).then(function (r) {
      if (r.error) throw r.error;
      return db.from('trainer_documents').insert({
        trainer_id: user.id,
        document_type: doc.type,
        storage_path: path,
        original_filename: file.name.slice(0, 200)
      });
    }).then(function (r) {
      if (r.error) throw r.error;
      bar.firstChild.style.width = '100%';
      return db.from('trainer_documents').select('*').eq('trainer_id', user.id).order('uploaded_at', { ascending: false });
    }).then(function (r) {
      if (r.error) throw r.error;
      renderDocuments(user, r.data || []);
    }).catch(function (err) {
      var msg = document.createElement('span');
      msg.className = 'reason';
      msg.textContent = friendly(err);
      bar.replaceWith(msg);
    });
  }
})();
