const $ = (s, el = document) => el.querySelector(s)

export function setupForm(site) {
  const form = $('#form'), tabs = [$('#tab-msg'), $('#tab-call')], status = $('#status'), submit = $('[type=submit]', form)
  let calling = false

  // Contact lines appear only once they are filled in (src/config.js)
  const direct = $('#direct')
  const line = (href, text) => { const a = document.createElement('a'); a.href = href; a.textContent = text; direct.append(a) }
  if (site.phone) line(`tel:${site.phone.replace(/[^+\d]/g, '')}`, site.phone)
  if (site.email) line(`mailto:${site.email}`, site.email)

  // The next working days, starting tomorrow
  const days = []
  for (const d = new Date(); days.length < site.callDays;) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) days.push(new Date(d)) }
  const chip = (name, value, text) => {
    const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span')
    Object.assign(i, { type: 'radio', name, value }); s.textContent = text; l.append(i, s); return l
  }
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  $('#days').append(...days.map(d => chip('day', key(d), d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))))
  $('#times').append(...site.callTimes.map(t => chip('time', t, t)))
  $('#days input').checked = $('#times input').checked = true

  function tab(on) {
    calling = on
    form.classList.toggle('calling', on)
    $('#slots').hidden = !on
    tabs.forEach((t, i) => { const sel = !!i === on; t.setAttribute('aria-selected', sel); t.tabIndex = sel ? 0 : -1 })
    $('#panel').setAttribute('aria-labelledby', on ? 'tab-call' : 'tab-msg')
    submit.textContent = on ? 'Request this time' : 'Send message'
    say('')
  }
  function say(text, kind = '') { status.textContent = text; status.className = `status ${kind}` }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => tab(!!i))
    t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { tab(!calling); tabs[+calling].focus() } })
  })

  const rules = {
    name: v => (v ? '' : 'Please add your name.'),
    email: v => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : v ? 'Check the email address.' : 'Please add your email.'),
    phone: v => (calling && !v ? 'We need a number to call.' : v && v.replace(/\D/g, '').length < 7 ? 'Check the phone number.' : ''),
  }
  function check(name) {
    const input = form.elements[name], error = rules[name](input.value.trim())
    const note = input.parentElement.querySelector('em')
    note.textContent = error; note.id = `err-${name}`
    input.setAttribute('aria-invalid', !!error)
    error ? input.setAttribute('aria-describedby', note.id) : input.removeAttribute('aria-describedby')
    return !error
  }
  for (const name of Object.keys(rules)) form.elements[name].addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') check(name) })

  form.addEventListener('submit', async e => {
    e.preventDefault()
    const bad = Object.keys(rules).filter(n => !check(n))
    if (bad.length) { say(''); form.elements[['name', 'phone', 'email'].find(n => bad.includes(n))].focus(); return }
    const data = Object.fromEntries(new FormData(form))
    if (calling) { delete data.need; delete data.message } else { delete data.day; delete data.time }
    data.type = calling ? 'call request' : 'message'
    if (!site.formEndpoint) { say('This form is not connected yet, so nothing was sent. Add your form address in src/config.js.', 'bad'); return }
    submit.disabled = true; say('Sending…')
    try {
      const res = await fetch(site.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
      if (!res.ok) throw new Error(res.status)
      form.reset(); $('#days input').checked = $('#times input').checked = true
      say(data.type === 'message' ? 'Sent. We will reply within one working day.' : 'Request sent. We will confirm the time by email.', 'good')
    } catch {
      say('That did not send. Please check your connection and try again.', 'bad')
    } finally { submit.disabled = false }
  })

  return { tab, need: v => { tab(false); form.elements.need.value = v } }
}
