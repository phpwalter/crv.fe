// The "Help curate a show" form: fills in the show the visitor came from and sends the form to the API.
(() => {
  const form = document.getElementById('apply');
  const msg = form.querySelector('[role="alert"]');
  const done = document.getElementById('sent');
  const button = form.querySelector('button');

  const from = new URLSearchParams(location.search).get('show');
  const option = from && [...document.querySelectorAll('#show-titles option')].find((o) => o.dataset.slug === from);
  if (option) {
    form.shows.value = option.value;
    done.querySelector('a').href = `/shows/${from}/`;
    done.querySelector('a').textContent = 'Back to the show';
  }

  const say = (text, field) => { msg.textContent = text; msg.hidden = false; field?.focus(); };
  const PROBLEMS = { shows: 'Please name at least one show.', name: 'Please give your name.', email: 'Please give a valid email address.', adult: 'Please confirm that you are 18 or older.' };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.hidden = true;
    form.querySelectorAll('[aria-invalid]').forEach((field) => { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); });
    for (const name of Object.keys(PROBLEMS)) {
      const field = form[name];
      if (field.value.trim() && field.checkValidity()) continue;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', msg.id);
      return say(PROBLEMS[name], field);
    }
    const data = new FormData(form);
    const body = { ...Object.fromEntries(data), helps_with: data.getAll('helps_with') };
    button.disabled = true;
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) {
        const error = res.status < 500 && (await res.json()).error;
        return say(error ? error.message : 'Sorry, that did not go through. Please try again later.');
      }
      done.querySelector('b').textContent = body.shows;
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch {
      say('Sorry, that did not go through. Please try again later.');
    } finally {
      button.disabled = false;
    }
  });
})();
