// Style Pick - Popup Script

const toggleBtn = document.getElementById('toggleBtn');
const statusEl = document.getElementById('status');
const vueModeInputs = Array.from(document.querySelectorAll('input[name="vueMode"]'));

let isActive = false;
let vueMode = 'vue2';

async function getCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function updateUI() {
  const tab = await getCurrentTab();
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getStatus' });
    isActive = response?.isActive || false;
  } catch (e) {
    isActive = false;
  }

  if (isActive) {
    toggleBtn.textContent = 'Stop Picking';
    toggleBtn.classList.add('active');
    statusEl.textContent = 'Active - Click any element';
    statusEl.className = 'status active';
  } else {
    toggleBtn.textContent = 'Start Picking';
    toggleBtn.classList.remove('active');
    statusEl.textContent = 'Inactive';
    statusEl.className = 'status inactive';
  }
}

function setVueModeUI(mode) {
  vueModeInputs.forEach((input) => {
    input.checked = input.value === mode;
  });
}

async function loadVueMode() {
  const data = await chrome.storage.sync.get('vueMode');
  vueMode = data.vueMode || 'vue2';
  setVueModeUI(vueMode);
}

async function saveVueMode(mode) {
  vueMode = mode;
  await chrome.storage.sync.set({ vueMode });
  const tab = await getCurrentTab();
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'setVueMode', vueMode });
  } catch (e) {
    // Ignore if content script is not available yet.
  }
}

vueModeInputs.forEach((input) => {
  input.addEventListener('change', (e) => {
    if (e.target && e.target.checked) {
      saveVueMode(e.target.value);
    }
  });
});

toggleBtn.addEventListener('click', async () => {
  const tab = await getCurrentTab();

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'toggle' });
    isActive = response?.isActive || false;
    updateUI();
  } catch (e) {
    statusEl.textContent = 'Error: Reload the page';
    statusEl.className = 'status inactive';
  }
});

updateUI();
loadVueMode();
