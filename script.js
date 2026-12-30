const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.site-nav');
if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!isOpen));
    navigation.classList.toggle('is-open', !isOpen);
  });
  navigation.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', 'false');
    navigation.classList.remove('is-open');
  }));
}
const form = document.querySelector('#rsvp-form');
const attendance = document.querySelector('#attendance');
const carSelect = form?.elements.namedItem('car');
const transferField = document.querySelector('#transfer-field');
const arrivalInput = form?.elements.namedItem('arrival');
const departureInput = form?.elements.namedItem('departure');
const nightCount = document.querySelector('#stay-night-count');
const statusBox = document.querySelector('#rsvp-status');
const submitButton = document.querySelector('#submit-rsvp');
const endpoint = 'https://script.google.com/macros/s/AKfycbw9SmY_Z7znR13eAjJE1Sr5bjDCQT-APSyyt_0N02lSkazBOYyau2ArjSV164hx3ZX4/exec';

function updateConditionalFields() {
  const attending = attendance.value === 'yes';
  document.querySelectorAll('.attending-only').forEach((field) => {
    field.hidden = !attending;
    field.querySelectorAll('input, select, textarea').forEach((control) => {
      control.disabled = !attending;
      control.required = attending && ['adults', 'arrival', 'departure', 'car'].includes(control.name);
    });
  });
  const showTransfer = attending && carSelect?.value === 'No';
  transferField.hidden = !showTransfer;
  const transfer = transferField.querySelector('select');
  transfer.disabled = !showTransfer;
  transfer.required = showTransfer;
  if (!showTransfer) transfer.value = '';
}
function updateNightCount() {
  if (!nightCount || !arrivalInput?.value || !departureInput?.value) {
    if (nightCount) nightCount.textContent = 'Minimum stay is two nights. Select your dates to see your number of nights.';
    return;
  }
  const count = nightsBetween(arrivalInput.value, departureInput.value);
  nightCount.textContent = count > 0
    ? `${count} night${count === 1 ? '' : 's'} selected · €${count * 90} per adult`
    : 'Choose a departure date after your arrival date.';
}
attendance?.addEventListener('change', updateConditionalFields);
carSelect?.addEventListener('change', updateConditionalFields);
arrivalInput?.addEventListener('change', updateNightCount);
departureInput?.addEventListener('change', updateNightCount);
updateConditionalFields();

function nightsBetween(arrival, departure) {
  const a = new Date(`${arrival}T00:00:00Z`);
  const d = new Date(`${departure}T00:00:00Z`);
  return Math.round((d - a) / 86400000);
}
form?.addEventListener('submit', (event) => {
  event.preventDefault();
  statusBox.hidden = true;
  if (!form.reportValidity()) return;
  const attending = attendance.value === 'yes';
  const data = new FormData(form);
  if (attending) {
    const nights = nightsBetween(data.get('arrival'), data.get('departure'));
    if (!Number.isFinite(nights) || nights < 2 || nights > 7 || data.get('departure') <= data.get('arrival')) {
      statusBox.textContent = 'Please choose arrival and departure dates within 17–24 April, with a minimum stay of two nights.';
      statusBox.hidden = false;
      return;
    }
  }
  const adults = attending ? String(data.get('adults') || '').trim() : '';
  const children = attending ? String(data.get('children') || '').trim() : '';
  const other = attending ? [
    String(data.get('other') || '').trim(),
    `Car hire: ${data.get('car') || 'Not specified'}`,
    `Transfer required: ${data.get('car') === 'No' ? (data.get('transfer') || 'Not specified') : 'Not applicable'}`
  ].filter(Boolean).join('\n') : '';
  const payload = {
    reference: '',
    names: attending ? [String(data.get('contactName') || '').trim(), adults, children].filter(Boolean).join(' | ') : String(data.get('contactName') || '').trim(),
    email: String(data.get('email') || '').trim(),
    wednesday: attending ? 'Attending' : 'Not attending',
    thursday: attending ? 'Attending' : 'Not attending',
    friday: attending ? 'Attending' : 'Not attending',
    adults, children, childrenAges: '',
    arrival: attending ? String(data.get('arrival') || '') : '',
    departure: attending ? String(data.get('departure') || '') : '',
    airport: '', arrivalTime: '', flights: '',
    dietary: attending ? String(data.get('dietary') || '') : '',
    allergies: '', other
  };
  const submission = document.createElement('form');
  submission.method = 'POST';
  submission.action = endpoint;
  submission.target = 'rsvp-submit-frame';
  submission.hidden = true;
  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  hidden.name = 'payload';
  hidden.value = JSON.stringify(payload);
  submission.appendChild(hidden);
  document.body.appendChild(submission);
  submitButton.disabled = true;
  submitButton.textContent = 'Submitting…';
  statusBox.textContent = 'Sending your RSVP…';
  statusBox.hidden = false;
  const receiveRsvp = (messageEvent) => {
    if (!['https://script.google.com', 'https://script.googleusercontent.com'].includes(messageEvent.origin)) return;
    if (!messageEvent.data || typeof messageEvent.data !== 'object' || !('success' in messageEvent.data)) return;
    window.removeEventListener('message', receiveRsvp);
    submitButton.disabled = false;
    submitButton.textContent = 'Submit RSVP';
    statusBox.textContent = messageEvent.data.success
      ? "Thank you! We've received your RSVP. A confirmation email is on its way."
      : (messageEvent.data.message || "Sorry, we couldn't submit your RSVP. Please try again.");
  };
  window.addEventListener('message', receiveRsvp);
  submission.submit();
  submission.remove();
});
