let localNumbers = [];
let unsyncedCount = 0;

const statusEl = document.getElementById('status');
const numberInput = document.getElementById('numberInput');
const addButton = document.getElementById('addButton');
const numbersContainer = document.getElementById('numbersContainer');
const syncButton = document.getElementById('syncButton');
const syncCount = document.getElementById('syncCount');

function updateStatus(online) {
    statusEl.textContent = online ? 'Online' : 'Offline';
    statusEl.className = online ? 'status online' : 'status offline';
    syncButton.style.display = online && unsyncedCount > 0 ? 'flex' : 'none';
}

function loadLocalNumbers() {
    const stored = localStorage.getItem('numbers');
    if (stored) {
        localNumbers = JSON.parse(stored);
        unsyncedCount = localNumbers.filter(n => !n.synced).length;
        updateSyncCount();
    }
}

function saveLocalNumbers() {
    localStorage.setItem('numbers', JSON.stringify(localNumbers));
    unsyncedCount = localNumbers.filter(n => !n.synced).length;
    updateSyncCount();
}

function updateSyncCount() {
    if (unsyncedCount > 0) {
        syncCount.textContent = `(${unsyncedCount} unsynced)`;
        syncButton.style.display = navigator.onLine ? 'flex' : 'none';
    } else {
        syncCount.textContent = '';
        syncButton.style.display = 'none';
    }
}

function displayNumbers() {
    numbersContainer.innerHTML = '';
    localNumbers.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    localNumbers.forEach(num => {
        const div = document.createElement('div');
        div.className = 'number-item';
        div.innerHTML = `
            <span class="number-value">${num.value}</span>
            <span class="number-meta">
                ${new Date(num.timestamp).toLocaleString()}
                ${!num.synced ? '<span class="unsynced">●</span>' : ''}
            </span>
        `;
        numbersContainer.appendChild(div);
    });
}

async function addNumber() {
    const value = parseFloat(numberInput.value);
    if (isNaN(value)) return;
    
    const newNumber = {
        id: Date.now().toString(),
        value: value,
        timestamp: new Date().toISOString(),
        synced: false
    };
    
    localNumbers.push(newNumber);
    saveLocalNumbers();
    displayNumbers();
    numberInput.value = '';
    
    if (navigator.onLine) {
        try {
            const response = await fetch('/api/numbers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newNumber)
            });
            
            if (response.ok) {
                newNumber.synced = true;
                saveLocalNumbers();
                displayNumbers();
            }
        } catch (error) {
            console.error('Failed to sync immediately:', error);
        }
    }
}

async function syncNumbers() {
    if (!navigator.onLine) return;
    
    syncButton.disabled = true;
    syncCount.textContent = 'Syncing...';
    
    try {
        const response = await fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ numbers: localNumbers })
        });
        
        if (response.ok) {
            localNumbers = await response.json();
            saveLocalNumbers();
            displayNumbers();
            syncCount.textContent = 'Synced!';
            setTimeout(() => {
                syncButton.style.display = 'none';
            }, 2000);
        }
    } catch (error) {
        console.error('Sync failed:', error);
        syncCount.textContent = 'Sync failed';
    } finally {
        syncButton.disabled = false;
    }
}

async function loadFromServer() {
    if (!navigator.onLine) return;
    
    try {
        const response = await fetch('/api/numbers');
        if (response.ok) {
            const serverNumbers = await response.json();
            
            const localMap = new Map(localNumbers.map(n => [n.id, n]));
            serverNumbers.forEach(serverNum => {
                if (!localMap.has(serverNum.id)) {
                    localNumbers.push(serverNum);
                }
            });
            
            saveLocalNumbers();
            displayNumbers();
        }
    } catch (error) {
        console.error('Failed to load from server:', error);
    }
}

addButton.addEventListener('click', addNumber);
numberInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addNumber();
});
syncButton.addEventListener('click', syncNumbers);

window.addEventListener('online', () => {
    updateStatus(true);
    if (unsyncedCount > 0) {
        syncNumbers();
    }
});

window.addEventListener('offline', () => {
    updateStatus(false);
});

loadLocalNumbers();
displayNumbers();
updateStatus(navigator.onLine);
loadFromServer();