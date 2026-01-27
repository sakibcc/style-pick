// Style Pick - Popup Script

const toggleBtn = document.getElementById('toggleBtn');
const statusEl = document.getElementById('status');

let isActive = false;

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
