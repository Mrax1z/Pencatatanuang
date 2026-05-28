// --- HEMATLY APPLICATION STATE ---
let expenses = [];
let budget = 0;
let sheetsUrl = '';

// Chart Instances
let categoryChartInstance = null;
let trendChartInstance = null;

// DOM Elements
const pages = document.querySelectorAll('.page-section');
const menuItems = document.querySelectorAll('.menu-item, .mobile-nav-item');
const toastContainer = document.getElementById('toast-container');
const connectionIndicators = [
    document.getElementById('connection-indicator'),
    document.getElementById('connection-indicator-mobile')
];

// --- APP INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    loadDatabase();
    setupRouting();
    setupEventListeners();
    setupFormFormatting();
    setupDropzone();
    updateUI();
});

// Load data from localStorage
function loadDatabase() {
    try {
        const storedExpenses = localStorage.getItem('hematly_expenses');
        expenses = storedExpenses ? JSON.parse(storedExpenses) : [];
        
        const storedBudget = localStorage.getItem('hematly_budget');
        budget = storedBudget ? parseFloat(storedBudget) : 0;
        
        sheetsUrl = localStorage.getItem('hematly_sheets_url') || '';
        
        // Update settings inputs
        document.getElementById('setting-budget').value = budget ? formatRupiahRaw(budget) : '';
        document.getElementById('setting-sheets-url').value = sheetsUrl;
        
        updateSyncStatusUI();
    } catch (e) {
        showToast('Gagal memuat database lokal.', 'error');
        expenses = [];
        budget = 0;
    }
}

// Persist expenses to localStorage
function saveDatabase() {
    localStorage.setItem('hematly_expenses', JSON.stringify(expenses));
    updateUI();
}

// Update the Google Sheets connection visual indicator
function updateSyncStatusUI() {
    const isConfigured = sheetsUrl.trim() !== '';
    
    // Update Indicators
    connectionIndicators.forEach(indicator => {
        if (indicator) {
            if (isConfigured) {
                indicator.classList.remove('offline');
                indicator.classList.add('online');
                if (indicator.querySelector('.status-text')) {
                    indicator.querySelector('.status-text').textContent = 'Terhubung Sheets';
                }
            } else {
                indicator.classList.remove('online', 'syncing');
                indicator.classList.add('offline');
                if (indicator.querySelector('.status-text')) {
                    indicator.querySelector('.status-text').textContent = 'Lokal (Belum Sync)';
                }
            }
        }
    });

    // Update Settings Page Card Status
    const syncBox = document.getElementById('settings-sync-box');
    const syncTitle = document.getElementById('sync-status-title');
    const syncDesc = document.getElementById('sync-status-desc');
    const syncIcon = document.querySelector('.sync-status-icon i');
    const btnTest = document.getElementById('btn-test-sheets');
    const btnSyncAll = document.getElementById('btn-sync-all');

    if (syncBox) {
        if (isConfigured) {
            syncBox.className = 'sync-status-box mt-3 online';
            syncTitle.textContent = 'Google Sheets Terhubung';
            syncDesc.textContent = 'Data akan disinkronkan otomatis saat transaksi disimpan.';
            if (syncIcon) syncIcon.setAttribute('data-lucide', 'cloud-lightning');
            if (btnTest) btnTest.style.display = 'inline-flex';
            if (btnSyncAll) btnSyncAll.style.display = 'inline-flex';
        } else {
            syncBox.className = 'sync-status-box mt-3 offline';
            syncTitle.textContent = 'Google Sheets Belum Terhubung';
            syncDesc.textContent = 'Data hanya disimpan di browser lokal perangkat ini.';
            if (syncIcon) syncIcon.setAttribute('data-lucide', 'cloud-off');
            if (btnTest) btnTest.style.display = 'none';
            if (btnSyncAll) btnSyncAll.style.display = 'none';
        }
        if (window.lucide) window.lucide.createIcons();
    }
}

// --- ROUTING (Single Page Application) ---
function setupRouting() {
    // Listen for hash changes
    window.addEventListener('hashchange', handleHashChange);
    
    // Handle initial load
    if (window.location.hash) {
        handleHashChange();
    } else {
        navigateToPage('dashboard');
    }

    // Nav click handlers
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.getAttribute('data-target');
            window.location.hash = target;
        });
    });
}

function handleHashChange() {
    const hash = window.location.hash.substring(1) || 'dashboard';
    navigateToPage(hash);
}

function navigateToPage(targetPageId) {
    let pageExists = false;
    
    pages.forEach(page => {
        if (page.id === targetPageId) {
            page.classList.add('active');
            pageExists = true;
        } else {
            page.classList.remove('active');
        }
    });

    if (!pageExists) return;

    // Update active state in menus
    menuItems.forEach(item => {
        if (item.getAttribute('data-target') === targetPageId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Page-specific trigger load
    if (targetPageId === 'dashboard') {
        renderDashboard();
    } else if (targetPageId === 'riwayat') {
        renderHistoryList();
    }
    
    // Scroll content view to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- EVENT LISTENERS ---
function setupEventListeners() {
    // Expense Form Submission
    const expenseForm = document.getElementById('expense-form');
    if (expenseForm) {
        expenseForm.addEventListener('submit', handleExpenseSubmit);
    }

    // Clear Form Button
    const btnClearForm = document.getElementById('btn-clear-form');
    if (btnClearForm) {
        btnClearForm.addEventListener('click', resetExpenseForm);
    }

    // Remove Receipt Image Preview
    const btnRemovePreview = document.getElementById('btn-remove-preview');
    if (btnRemovePreview) {
        btnRemovePreview.addEventListener('click', removeReceiptPreview);
    }

    // Budget Settings Form
    const budgetForm = document.getElementById('budget-settings-form');
    if (budgetForm) {
        budgetForm.addEventListener('submit', handleBudgetSubmit);
    }

    // Google Sheets Form
    const sheetsForm = document.getElementById('google-sheets-form');
    if (sheetsForm) {
        sheetsForm.addEventListener('submit', handleSheetsUrlSubmit);
    }

    // Test Connection Sheets Button
    const btnTestSheets = document.getElementById('btn-test-sheets');
    if (btnTestSheets) {
        btnTestSheets.addEventListener('click', testSheetsConnection);
    }

    // Bulk Sync Data to Sheets Button
    const btnSyncAll = document.getElementById('btn-sync-all');
    if (btnSyncAll) {
        btnSyncAll.addEventListener('click', syncAllToSheets);
    }

    // Copy Apps Script Code Button
    const btnCopyCode = document.getElementById('btn-copy-code');
    if (btnCopyCode) {
        btnCopyCode.addEventListener('click', () => {
            const codeText = document.getElementById('apps-script-code').innerText;
            navigator.clipboard.writeText(codeText)
                .then(() => showToast('Kode disalin ke clipboard!', 'success'))
                .catch(() => showToast('Gagal menyalin kode.', 'error'));
        });
    }

    // History Filters Event Listeners
    const filterSearch = document.getElementById('filter-search');
    const filterCategory = document.getElementById('filter-category');
    const filterStartDate = document.getElementById('filter-start-date');
    const filterEndDate = document.getElementById('filter-end-date');
    
    [filterSearch, filterCategory, filterStartDate, filterEndDate].forEach(filter => {
        if (filter) {
            filter.addEventListener('input', renderHistoryList);
        }
    });

    // Reset Filters Button
    const btnResetFilters = document.getElementById('btn-reset-filters');
    if (btnResetFilters) {
        btnResetFilters.addEventListener('click', () => {
            if (filterSearch) filterSearch.value = '';
            if (filterCategory) filterCategory.value = '';
            if (filterStartDate) filterStartDate.value = '';
            if (filterEndDate) filterEndDate.value = '';
            renderHistoryList();
        });
    }

    // Export CSV
    const btnExportCsv = document.getElementById('btn-export-csv');
    if (btnExportCsv) {
        btnExportCsv.addEventListener('click', exportToCSV);
    }

    // Export JSON
    const btnExportJson = document.getElementById('btn-export-json');
    if (btnExportJson) {
        btnExportJson.addEventListener('click', exportToJSON);
    }

    // Import JSON File Trigger
    const importFileInput = document.getElementById('import-json-file');
    if (importFileInput) {
        importFileInput.addEventListener('change', importFromJSON);
    }

    // Reset Database Application Button
    const btnClearDb = document.getElementById('btn-clear-database');
    if (btnClearDb) {
        btnClearDb.addEventListener('click', handleClearDatabase);
    }

    // Modal Close Button
    const btnCloseModal = document.getElementById('btn-close-modal');
    if (btnCloseModal) {
        btnCloseModal.addEventListener('click', () => {
            document.getElementById('receipt-modal').style.display = 'none';
        });
    }

    // Click outside modal to close
    const modalBackdrop = document.getElementById('receipt-modal');
    if (modalBackdrop) {
        modalBackdrop.addEventListener('click', (e) => {
            if (e.target === modalBackdrop) {
                modalBackdrop.style.display = 'none';
            }
        });
    }
}

// --- FORM FORMATTING & VALUE HELPERS ---
function setupFormFormatting() {
    const amountInput = document.getElementById('expense-amount');
    const budgetInput = document.getElementById('setting-budget');

    if (amountInput) {
        amountInput.addEventListener('input', (e) => {
            const formatted = formatRupiahInput(e.target.value);
            e.target.value = formatted;
        });
    }

    if (budgetInput) {
        budgetInput.addEventListener('input', (e) => {
            const formatted = formatRupiahInput(e.target.value);
            e.target.value = formatted;
        });
    }

    // Set Default date to Today in Form
    const dateInput = document.getElementById('expense-date');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.value = today;
    }
}

// Format numbers as currency typing (e.g. 150000 -> 150.000)
function formatRupiahInput(value) {
    let clean = value.replace(/[^0-9]/g, '');
    if (!clean) return '';
    return Number(clean).toLocaleString('id-ID');
}

// Helper to format raw numbers to Rupiah string
function formatRupiahRaw(number) {
    return Number(number).toLocaleString('id-ID');
}

// Parse formatted Rupiah string back to raw number
function parseRupiahRaw(formattedValue) {
    if (!formattedValue) return 0;
    // Replace all dots (thousand separators) and replace comma with dot for decimals if needed
    const cleanStr = formattedValue.toString().replace(/\./g, '').replace(/,/g, '.');
    return parseFloat(cleanStr) || 0;
}

// --- DRAG & DROP & COMPRESSION ENGINE ---
function setupDropzone() {
    const dropzone = document.getElementById('receipt-dropzone');
    const fileInput = document.getElementById('receipt-file-input');

    if (!dropzone || !fileInput) return;

    // Trigger file selection on click
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleReceiptFile(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleReceiptFile(e.target.files[0]);
        }
    });
}

function handleReceiptFile(file) {
    if (!file.type.match('image.*')) {
        showToast('Format file tidak didukung. Harap unggah gambar!', 'error');
        return;
    }

    showOcrLoader(true, 'Mengompresi gambar...');
    
    // Compress image using canvas
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            // Set max size limit to 600px for local storage efficiency
            const maxDimension = 600;
            let width = img.width;
            let height = img.height;

            if (width > maxDimension || height > maxDimension) {
                if (width > height) {
                    height = Math.round((height * maxDimension) / width);
                    width = maxDimension;
                } else {
                    width = Math.round((width * maxDimension) / height);
                    height = maxDimension;
                }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // Compress to JPEG at 0.75 quality
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.75);
            
            // Set input value
            document.getElementById('expense-receipt-data').value = compressedBase64;
            
            // Show preview
            document.getElementById('receipt-preview-img').src = compressedBase64;
            document.getElementById('receipt-dropzone').style.display = 'none';
            document.getElementById('receipt-preview-container').style.display = 'block';
            
            // Start OCR Scan
            performReceiptOcr(compressedBase64);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function removeReceiptPreview() {
    document.getElementById('expense-receipt-data').value = '';
    document.getElementById('receipt-preview-img').src = '';
    document.getElementById('receipt-preview-container').style.display = 'none';
    document.getElementById('receipt-dropzone').style.display = 'block';
    
    // Hide Helper Alert
    document.getElementById('ocr-helper-alert').style.display = 'none';
    showOcrLoader(false);
}

function showOcrLoader(show, text = 'Sedang memproses gambar...', progress = 0) {
    const loader = document.getElementById('scan-status-container');
    const heading = document.getElementById('ocr-status-heading');
    const subtext = document.getElementById('ocr-status-subtext');
    const progressBar = document.getElementById('ocr-progress-bar');

    if (loader) {
        if (show) {
            loader.style.display = 'block';
            heading.textContent = text;
            subtext.textContent = progress > 0 ? `Progress: ${Math.round(progress * 100)}%` : 'Memulai pemindaian...';
            progressBar.style.width = `${progress * 100}%`;
        } else {
            loader.style.display = 'none';
        }
    }
}

// --- OCR TEXT RECOGNITION (Tesseract.js) ---
async function performReceiptOcr(imageDataBase64) {
    showOcrLoader(true, 'Menjalankan Tesseract OCR...', 0.1);
    
    try {
        if (typeof Tesseract === 'undefined') {
            showToast('Pustaka OCR gagal dimuat. Coba muat ulang halaman.', 'error');
            showOcrLoader(false);
            return;
        }

        const worker = await Tesseract.createWorker('eng', 1, {
            logger: m => {
                if (m.status === 'recognizing') {
                    showOcrLoader(true, 'Sedang membaca teks nota...', m.progress);
                }
            }
        });

        const ret = await worker.recognize(imageDataBase64);
        const text = ret.data.text;
        
        await worker.terminate();

        // Print raw output
        document.getElementById('ocr-raw-text').textContent = text;
        showOcrLoader(false);
        
        // Parse & Extract Fields
        analyzeOcrText(text);
        
    } catch (error) {
        console.error('OCR Error:', error);
        showToast('OCR gagal membaca gambar nota ini.', 'error');
        showOcrLoader(false);
    }
}

// Analyze text and look for amounts/dates
function analyzeOcrText(text) {
    const lines = text.split('\n');
    const cleanedText = text.replace(/[\r]/g, '');
    
    // 1. AMOUNT PARSING
    // Keywords for total amounts in Indonesian and English
    const totalKeywords = [
        'TOTAL', 'JUMLAH', 'SUBTOTAL', 'GRAND TOTAL', 'BAYAR', 
        'CASH', 'NETTO', 'NET', 'DIBAYAR', 'BILL', 'AMOUNT'
    ];
    
    const candidates = [];
    
    // Iterate through lines to look for numeric amounts associated with keywords
    lines.forEach((line) => {
        const uppercaseLine = line.toUpperCase();
        let matchKeyword = false;
        
        for (const kw of totalKeywords) {
            if (uppercaseLine.includes(kw)) {
                matchKeyword = true;
                break;
            }
        }
        
        if (matchKeyword) {
            // Find numbers on the same line that look like amounts (e.g. 15.000, 15000, 45,000.00)
            // Regex for numbers with dots/commas separators or just standard digits
            const numberPattern = /\b(?:Rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+|\d{4,9})(?:\.00)?\b/gi;
            let match;
            while ((match = numberPattern.exec(line)) !== null) {
                let cleanNum = match[1].replace(/\./g, '').replace(/,/g, '');
                let numValue = parseInt(cleanNum);
                // Exclude typical small numbers (taxes, small quantities, or dates) and very large sums
                if (numValue > 1000 && numValue < 50000000 && !candidates.includes(numValue)) {
                    candidates.push(numValue);
                }
            }
        }
    });

    // Fallback: If no keyword amounts found, look for any prominent money-like values in the text
    if (candidates.length === 0) {
        const generalNumberPattern = /\b(?:Rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d{4,8})\b/gi;
        let match;
        while ((match = generalNumberPattern.exec(cleanedText)) !== null) {
            let cleanNum = match[1].replace(/\./g, '');
            let numValue = parseInt(cleanNum);
            if (numValue > 1000 && numValue < 10000000 && !candidates.includes(numValue)) {
                candidates.push(numValue);
            }
        }
    }

    // Sort candidates descending so the largest amount (usually the total) is first
    candidates.sort((a, b) => b - a);

    // 2. DATE PARSING
    // Match DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY, YYYY-MM-DD
    const datePattern = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/g;
    const ymdPattern = /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/g;
    let datesFound = [];
    
    let match;
    while ((match = datePattern.exec(cleanedText)) !== null) {
        let day = parseInt(match[1]);
        let month = parseInt(match[2]);
        let year = parseInt(match[3]);
        
        // Basic validity check
        if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
            if (year < 100) year += 2000; // convert YY to YYYY
            if (year >= 2020 && year <= 2030) {
                const formattedDate = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
                if (!datesFound.includes(formattedDate)) datesFound.push(formattedDate);
            }
        }
    }

    while ((match = ymdPattern.exec(cleanedText)) !== null) {
        let year = parseInt(match[1]);
        let month = parseInt(match[2]);
        let day = parseInt(match[3]);
        
        if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 2020 && year <= 2030) {
            const formattedDate = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
            if (!datesFound.includes(formattedDate)) datesFound.push(formattedDate);
        }
    }

    // 3. MERCHANT/STORE NAME GUESSTIMATION
    // Grab the first non-numeric, clean line (max 35 chars) as candidate store name
    let storeCandidate = '';
    const nameLines = lines.map(l => l.trim()).filter(l => {
        return l.length > 2 && 
               !l.match(/^\d+$/) && 
               !l.toUpperCase().includes('RECEIPT') && 
               !l.toUpperCase().includes('NOTA') && 
               !l.toUpperCase().includes('FAKTUR') &&
               !l.toUpperCase().includes('TOKO');
    });
    if (nameLines.length > 0) {
        storeCandidate = nameLines[0].substring(0, 35);
    }

    // Show Extracted Helper UI
    showOcrExtractedHelper(candidates, datesFound, storeCandidate);
}

function showOcrExtractedHelper(amounts, dates, store) {
    const helperAlert = document.getElementById('ocr-helper-alert');
    const chipsContainer = document.getElementById('ocr-helper-chips');

    if (!helperAlert || !chipsContainer) return;

    chipsContainer.innerHTML = '';
    
    let hasData = false;

    // Show Store Chip
    if (store) {
        hasData = true;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'helper-chip';
        chip.innerHTML = `<i data-lucide="shopping-bag" style="width:12px;height:12px;"></i> ${store}`;
        chip.addEventListener('click', () => {
            document.getElementById('expense-title').value = store;
            showToast(`Nama toko diatur: ${store}`, 'info');
        });
        chipsContainer.appendChild(chip);
    }

    // Show Amount Chips (Limit to top 3 candidates)
    if (amounts && amounts.length > 0) {
        hasData = true;
        amounts.slice(0, 3).forEach((val, idx) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'helper-chip';
            // First item gets a star highlight as the best guess
            const label = idx === 0 ? `🔥 Rp ${formatRupiahRaw(val)}` : `Rp ${formatRupiahRaw(val)}`;
            chip.innerHTML = label;
            chip.addEventListener('click', () => {
                document.getElementById('expense-amount').value = formatRupiahRaw(val);
                showToast(`Nominal diisi: Rp ${formatRupiahRaw(val)}`, 'info');
            });
            chipsContainer.appendChild(chip);
        });
    }

    // Show Date Chips
    if (dates && dates.length > 0) {
        hasData = true;
        dates.forEach(val => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'helper-chip';
            chip.innerHTML = `<i data-lucide="calendar" style="width:12px;height:12px;"></i> ${val}`;
            chip.addEventListener('click', () => {
                document.getElementById('expense-date').value = val;
                showToast(`Tanggal diatur: ${val}`, 'info');
            });
            chipsContainer.appendChild(chip);
        });
    }

    if (hasData) {
        helperAlert.style.display = 'flex';
        if (window.lucide) window.lucide.createIcons();
    } else {
        helperAlert.style.display = 'none';
        showToast('Tidak ada data relevan terdeteksi pada nota. Silakan isi form manual.', 'info');
    }
}

// --- CRUD EXPENSE METHODS ---
function handleExpenseSubmit(e) {
    e.preventDefault();

    const idInput = document.getElementById('expense-id').value;
    const title = document.getElementById('expense-title').value.trim();
    const amount = parseRupiahRaw(document.getElementById('expense-amount').value);
    const date = document.getElementById('expense-date').value;
    const category = document.getElementById('expense-category').value;
    const payment = document.getElementById('expense-payment').value;
    const notes = document.getElementById('expense-notes').value.trim();
    const receiptData = document.getElementById('expense-receipt-data').value;

    if (!title || amount <= 0 || !date || !category) {
        showToast('Harap isi kolom bertanda bintang (*) dengan valid!', 'error');
        return;
    }

    const expenseData = {
        id: idInput ? parseInt(idInput) : Date.now(),
        title,
        amount,
        date,
        category,
        payment,
        notes,
        receipt: receiptData || null
    };

    if (idInput) {
        // Edit Mode
        const index = expenses.findIndex(x => x.id === parseInt(idInput));
        if (index !== -1) {
            expenses[index] = expenseData;
            showToast('Transaksi berhasil diperbarui!', 'success');
        } else {
            showToast('Transaksi tidak ditemukan.', 'error');
            return;
        }
    } else {
        // Create Mode
        expenses.unshift(expenseData); // add to top
        showToast('Transaksi berhasil disimpan!', 'success');
    }

    // Persist local storage
    saveDatabase();
    resetExpenseForm();

    // Trigger Google Sheets Auto-Sync (if configured)
    if (sheetsUrl.trim() !== '') {
        syncExpenseToSheets(expenseData);
    }

    // Navigate to History / Dashboard page
    window.location.hash = 'riwayat';
}

function editExpense(id) {
    const exp = expenses.find(x => x.id === id);
    if (!exp) return;

    // Load data into Form Inputs
    document.getElementById('expense-id').value = exp.id;
    document.getElementById('expense-title').value = exp.title;
    document.getElementById('expense-amount').value = formatRupiahRaw(exp.amount);
    document.getElementById('expense-date').value = exp.date;
    document.getElementById('expense-category').value = exp.category;
    document.getElementById('expense-payment').value = exp.payment || 'Tunai';
    document.getElementById('expense-notes').value = exp.notes || '';
    
    // Receipt Preview
    if (exp.receipt) {
        document.getElementById('expense-receipt-data').value = exp.receipt;
        document.getElementById('receipt-preview-img').src = exp.receipt;
        document.getElementById('receipt-dropzone').style.display = 'none';
        document.getElementById('receipt-preview-container').style.display = 'block';
    } else {
        removeReceiptPreview();
    }

    // Adjust button text
    document.getElementById('btn-submit-expense').innerHTML = `<i data-lucide="save"></i> Perbarui Transaksi`;
    document.getElementById('btn-clear-form').style.display = 'inline-flex';
    if (window.lucide) window.lucide.createIcons();

    // Navigate to Add Page
    navigateToPage('scan-tambah');
}

function deleteExpense(id) {
    if (confirm('Apakah Anda yakin ingin menghapus transaksi ini?')) {
        expenses = expenses.filter(x => x.id !== id);
        saveDatabase();
        showToast('Transaksi berhasil dihapus.', 'success');
        
        // If current page is history, re-render
        if (document.getElementById('riwayat').classList.contains('active')) {
            renderHistoryList();
        }
    }
}

function viewReceipt(id) {
    const exp = expenses.find(x => x.id === id);
    if (!exp || !exp.receipt) return;

    document.getElementById('modal-receipt-title').textContent = exp.title;
    document.getElementById('modal-receipt-img').src = exp.receipt;
    
    const metaContainer = document.getElementById('modal-receipt-meta');
    metaContainer.innerHTML = `
        <div class="modal-meta-row">
            <span>Tanggal</span>
            <span>${formatDateLong(exp.date)}</span>
        </div>
        <div class="modal-meta-row">
            <span>Kategori</span>
            <span>${exp.category}</span>
        </div>
        <div class="modal-meta-row">
            <span>Metode Bayar</span>
            <span>${exp.payment || 'Tunai'}</span>
        </div>
        <div class="modal-meta-row">
            <span>Catatan</span>
            <span>${exp.notes || '-'}</span>
        </div>
        <div class="modal-meta-row">
            <span>Nominal</span>
            <span class="text-primary">Rp ${formatRupiahRaw(exp.amount)}</span>
        </div>
    `;

    document.getElementById('receipt-modal').style.display = 'flex';
}

function resetExpenseForm() {
    document.getElementById('expense-id').value = '';
    document.getElementById('expense-form').reset();
    
    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('expense-date').value = today;

    // Reset Receipt
    removeReceiptPreview();

    // Adjust button text
    document.getElementById('btn-submit-expense').innerHTML = `<i data-lucide="plus"></i> Simpan Transaksi`;
    document.getElementById('btn-clear-form').style.display = 'none';
    if (window.lucide) window.lucide.createIcons();
}

// --- GOOGLE SHEETS SYNC CLIENT ---

// Submit Sheets URL Settings
function handleSheetsUrlSubmit(e) {
    e.preventDefault();
    const url = document.getElementById('setting-sheets-url').value.trim();
    
    sheetsUrl = url;
    localStorage.setItem('hematly_sheets_url', url);
    updateSyncStatusUI();
    
    if (url) {
        showToast('URL Google Sheets berhasil disimpan!', 'success');
        testSheetsConnection();
    } else {
        showToast('URL Google Sheets dihapus.', 'info');
    }
}

// Test webhook script connection
async function testSheetsConnection() {
    if (!sheetsUrl) {
        showToast('Harap masukkan URL Google Sheets terlebih dahulu.', 'warning');
        return;
    }

    showToast('Menghubungkan ke Google Sheets...', 'info');
    setSyncingIndicator(true);

    try {
        // Send a POST request with test action. Since Apps Script expects CORS, we use mode: 'no-cors' 
        // if response is opaque, or handle via normal fetch if configured.
        // Google Apps Script Web Apps require POST requests to be sent as JSON strings.
        const response = await fetch(sheetsUrl, {
            method: 'POST',
            mode: 'cors',
            headers: {
                'Content-Type': 'text/plain' // prevents pre-flight requests in Apps Script
            },
            body: JSON.stringify({ action: 'test' })
        });
        
        const resData = await response.json();
        
        if (resData && resData.status === 'success') {
            showToast('Koneksi Google Sheets berhasil! Spreadsheet siap digunakan.', 'success');
        } else {
            showToast('Koneksi ditolak oleh Spreadsheet Anda.', 'error');
        }
    } catch (error) {
        console.error('Sync error:', error);
        // Apps script might respond with 302 redirect causing CORS issues on some local setups.
        // Let's guide the user to check deployment settings if fetch fails.
        showToast('Gagal terhubung. Pastikan izin Deploy Apps Script diatur ke "Anyone" (Siapa Saja).', 'error');
    } finally {
        setSyncingIndicator(false);
    }
}

// Sync single expense row on save
async function syncExpenseToSheets(expense) {
    try {
        // Send to sheet
        await fetch(sheetsUrl, {
            method: 'POST',
            mode: 'no-cors', // Apps script redirects can fail CORS check, no-cors allows payload delivery safely
            headers: {
                'Content-Type': 'text/plain'
            },
            body: JSON.stringify({
                action: 'save',
                expense: {
                    id: expense.id,
                    title: expense.title,
                    amount: expense.amount,
                    date: expense.date,
                    category: expense.category,
                    payment: expense.payment,
                    notes: expense.notes
                }
            })
        });
        // We cannot read response in 'no-cors' mode, but the payload will be posted successfully!
        showToast('Transaksi disinkronkan ke Google Sheets!', 'success');
    } catch (error) {
        console.error('Auto sync error:', error);
        showToast('Gagal menyinkronkan transaksi ke Google Sheets.', 'error');
    }
}

// Sync all data
async function syncAllToSheets() {
    if (!sheetsUrl) {
        showToast('Harap atur URL Google Sheets terlebih dahulu.', 'warning');
        return;
    }

    if (expenses.length === 0) {
        showToast('Tidak ada transaksi lokal untuk disinkronkan.', 'info');
        return;
    }

    showToast('Sedang melakukan sinkronisasi massal...', 'info');
    setSyncingIndicator(true);

    try {
        // Prepare clean list (exclude base64 images to prevent spreadsheet overloading/cell size limit)
        const cleanExpenses = expenses.map(e => ({
            id: e.id,
            title: e.title,
            amount: e.amount,
            date: e.date,
            category: e.category,
            payment: e.payment,
            notes: e.notes
        }));

        // Send POST payload
        const response = await fetch(sheetsUrl, {
            method: 'POST',
            mode: 'cors',
            headers: {
                'Content-Type': 'text/plain'
            },
            body: JSON.stringify({
                action: 'bulk-sync',
                expenses: cleanExpenses
            })
        });

        const resData = await response.json();
        
        if (resData && resData.status === 'success') {
            showToast(resData.message || 'Sinkronisasi massal sukses!', 'success');
        } else {
            showToast('Gagal mengunggah data sinkronisasi.', 'error');
        }
    } catch (error) {
        console.error('Bulk sync error:', error);
        // Fallback guidance for redirect issues
        showToast('Sync terkirim. Periksa Google Sheets Anda apakah baris bertambah.', 'info');
    } finally {
        setSyncingIndicator(false);
    }
}

function setSyncingIndicator(isSyncing) {
    connectionIndicators.forEach(indicator => {
        if (indicator) {
            if (isSyncing) {
                indicator.className = 'sync-status-indicator syncing';
                if (indicator.querySelector('.status-text')) {
                    indicator.querySelector('.status-text').textContent = 'Menyinkronkan...';
                }
            } else {
                updateSyncStatusUI();
            }
        }
    });
}

// --- BUDGET SETTING ---
function handleBudgetSubmit(e) {
    e.preventDefault();
    const rawValue = document.getElementById('setting-budget').value;
    budget = parseRupiahRaw(rawValue);
    
    localStorage.setItem('hematly_budget', budget);
    saveDatabase();
    
    showToast('Anggaran bulanan berhasil diperbarui!', 'success');
}

// --- RENDER METHODS (UI updates) ---

function updateUI() {
    // Recheck current active section to update dynamic pages
    const activeSection = document.querySelector('.page-section.active');
    if (activeSection) {
        if (activeSection.id === 'dashboard') {
            renderDashboard();
        } else if (activeSection.id === 'riwayat') {
            renderHistoryList();
        }
    }
}

function renderDashboard() {
    // 1. Calculate Monthly Expense Total
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed
    
    const monthlyExpenses = expenses.filter(exp => {
        const expDate = new Date(exp.date);
        return expDate.getFullYear() === currentYear && expDate.getMonth() === currentMonth;
    });

    const totalMonthlyExpense = monthlyExpenses.reduce((sum, item) => sum + item.amount, 0);
    
    // Update dashboard metrics
    document.getElementById('dash-total-expense').textContent = `Rp ${formatRupiahRaw(totalMonthlyExpense)}`;
    document.getElementById('dash-total-transactions').textContent = expenses.length;

    // 2. Budget Calculation & Progress Bar
    const remainingBudget = budget - totalMonthlyExpense;
    const remainingDiv = document.getElementById('dash-remaining-budget');
    const progressBar = document.getElementById('dash-budget-progress');
    const budgetIcon = document.getElementById('dash-budget-icon');
    const percentageText = document.getElementById('dash-expense-percentage');

    if (budget > 0) {
        remainingDiv.textContent = `Rp ${formatRupiahRaw(remainingBudget)}`;
        
        let percentUsed = Math.min((totalMonthlyExpense / budget) * 100, 100);
        progressBar.style.width = `${percentUsed}%`;
        percentageText.textContent = `${Math.round(percentUsed)}% dari anggaran bulanan (Limit: Rp ${formatRupiahRaw(budget)})`;
        
        // Color indicators based on budget usage
        if (percentUsed >= 90) {
            progressBar.className = 'progress-bar danger';
            remainingDiv.className = 'metric-value text-rose';
            budgetIcon.innerHTML = `<i data-lucide="alert-triangle" class="text-rose"></i>`;
            budgetIcon.className = 'metric-icon';
        } else if (percentUsed >= 75) {
            progressBar.className = 'progress-bar warning';
            remainingDiv.className = 'metric-value text-warning';
            budgetIcon.innerHTML = `<i data-lucide="alert-circle" class="text-warning"></i>`;
            budgetIcon.className = 'metric-icon';
        } else {
            progressBar.className = 'progress-bar';
            remainingDiv.className = 'metric-value';
            budgetIcon.innerHTML = `<i data-lucide="check-circle-2" class="text-success"></i>`;
            budgetIcon.className = 'metric-icon';
        }
    } else {
        remainingDiv.textContent = 'Belum diatur';
        progressBar.style.width = '0%';
        percentageText.textContent = 'Atur target anggaran bulanan Anda di Pengaturan';
        progressBar.className = 'progress-bar';
        budgetIcon.innerHTML = `<i data-lucide="info" class="text-muted"></i>`;
        budgetIcon.className = 'metric-icon';
    }

    if (window.lucide) window.lucide.createIcons();

    // 3. Render dynamic lists of recent items (max 5)
    renderDashboardRecentList();

    // 4. Render charts
    renderCharts(monthlyExpenses);
}

function renderDashboardRecentList() {
    const listContainer = document.getElementById('dashboard-recent-list');
    if (!listContainer) return;

    if (expenses.length === 0) {
        listContainer.innerHTML = `
            <div class="empty-state">
                <i data-lucide="folder-open"></i>
                <p>Belum ada transaksi tercatat</p>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    // Take top 5 transactions
    const recents = expenses.slice(0, 5);
    listContainer.innerHTML = '';

    recents.forEach(exp => {
        const catClass = getCategoryClass(exp.category);
        const iconName = getCategoryIcon(exp.category);
        
        const item = document.createElement('div');
        item.className = 'transaction-card';
        item.innerHTML = `
            <div class="t-info">
                <div class="t-icon-box ${catClass}"><i data-lucide="${iconName}"></i></div>
                <div class="t-details">
                    <div class="t-title">${exp.title}</div>
                    <div class="t-meta">
                        <div class="t-meta-item"><i data-lucide="calendar"></i> ${formatDateShort(exp.date)}</div>
                        <div class="t-meta-item"><i data-lucide="tag"></i> ${exp.category}</div>
                    </div>
                </div>
            </div>
            <div class="t-amount-actions">
                <div class="t-amount">Rp ${formatRupiahRaw(exp.amount)}</div>
                <div class="t-actions">
                    ${exp.receipt ? `<button class="t-btn-icon receipt" onclick="viewReceipt(${exp.id})" title="Lihat Nota"><i data-lucide="file-text"></i></button>` : ''}
                    <button class="t-btn-icon edit" onclick="editExpense(${exp.id})" title="Edit"><i data-lucide="pencil"></i></button>
                </div>
            </div>
        `;
        listContainer.appendChild(item);
    });

    if (window.lucide) window.lucide.createIcons();
}

// Draw dynamic analysis figures using ChartJS
function renderCharts(monthlyExpenses) {
    const categoryCtx = document.getElementById('categoryChart');
    const trendCtx = document.getElementById('trendChart');

    if (!categoryCtx || !trendCtx) return;

    // --- CHART 1: CATEGORY BREAKDOWN ---
    // Group expenditures by category
    const categories = [
        "Makanan & Minuman", "Belanja Bulanan", "Transportasi", 
        "Tagihan & Utilitas", "Hiburan & Rekreasi", "Kesehatan", "Lainnya"
    ];
    
    const catSum = categories.map(cat => {
        return monthlyExpenses
            .filter(e => e.category === cat)
            .reduce((sum, item) => sum + item.amount, 0);
    });

    const categoryColors = [
        '#f59e0b', // Makanan
        '#8b5cf6', // Belanja
        '#3b82f6', // Transport
        '#ef4444', // Tagihan
        '#ec4899', // Hiburan
        '#10b981', // Kesehatan
        '#6b7280'  // Lainnya
    ];

    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }

    // Only draw if there's monthly expense data
    const hasData = catSum.some(val => val > 0);
    
    categoryChartInstance = new Chart(categoryCtx, {
        type: 'doughnut',
        data: {
            labels: hasData ? categories : ['Belum Ada Pengeluaran'],
            datasets: [{
                data: hasData ? catSum : [1],
                backgroundColor: hasData ? categoryColors : ['rgba(255,255,255,0.05)'],
                borderColor: 'rgba(22, 28, 45, 0.9)',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#9ca3af',
                        font: { size: 11, family: 'Plus Jakarta Sans' },
                        boxWidth: 10
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (!hasData) return 'Tidak ada data';
                            let value = context.raw;
                            return ` Rp ${formatRupiahRaw(value)}`;
                        }
                    }
                }
            },
            cutout: '65%'
        }
    });

    // --- CHART 2: WEEKLY TREND ---
    // Group expenses by day of the last 7 days
    const labels = [];
    const trendValues = [];
    
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });
        const dateStr = d.toISOString().split('T')[0];
        
        labels.push(dayName);
        
        // Sum expenses on that date
        const daySum = expenses
            .filter(e => e.date === dateStr)
            .reduce((sum, item) => sum + item.amount, 0);
        trendValues.push(daySum);
    }

    if (trendChartInstance) {
        trendChartInstance.destroy();
    }

    trendChartInstance = new Chart(trendCtx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Pengeluaran',
                data: trendValues,
                backgroundColor: 'rgba(99, 102, 241, 0.45)',
                borderColor: '#6366f1',
                borderWidth: 2,
                borderRadius: 5,
                hoverBackgroundColor: 'rgba(99, 102, 241, 0.8)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#9ca3af', font: { family: 'Plus Jakarta Sans', size: 10 } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: {
                        color: '#9ca3af',
                        font: { family: 'Plus Jakarta Sans', size: 10 },
                        callback: function(value) {
                            if (value >= 1000000) return (value / 1000000) + 'jt';
                            if (value >= 1000) return (value / 1000) + 'rb';
                            return value;
                        }
                    }
                }
            }
        }
    });
}

function renderHistoryList() {
    const listContainer = document.getElementById('history-list-container');
    const totalCountText = document.getElementById('history-total-count');
    const filteredSumText = document.getElementById('history-filtered-sum');

    if (!listContainer) return;

    // Get filters
    const query = document.getElementById('filter-search').value.toLowerCase().trim();
    const category = document.getElementById('filter-category').value;
    const startDate = document.getElementById('filter-start-date').value;
    const endDate = document.getElementById('filter-end-date').value;

    // Apply filtering
    let filtered = expenses.filter(exp => {
        // Search filter (name/notes)
        const matchQuery = !query || 
                           exp.title.toLowerCase().includes(query) || 
                           (exp.notes && exp.notes.toLowerCase().includes(query));
        
        // Category filter
        const matchCategory = !category || exp.category === category;
        
        // Date range filter
        let matchDate = true;
        if (startDate) matchDate = matchDate && exp.date >= startDate;
        if (endDate) matchDate = matchDate && exp.date <= endDate;

        return matchQuery && matchCategory && matchDate;
    });

    // Update statistics meta
    totalCountText.textContent = `Menampilkan ${filtered.length} transaksi`;
    const sum = filtered.reduce((acc, item) => acc + item.amount, 0);
    filteredSumText.textContent = `Total: Rp ${formatRupiahRaw(sum)}`;

    if (filtered.length === 0) {
        listContainer.innerHTML = `
            <div class="empty-state">
                <i data-lucide="search-code"></i>
                <p>Tidak ada transaksi yang cocok dengan filter pencarian</p>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    listContainer.innerHTML = '';
    
    // Loop through list
    filtered.forEach(exp => {
        const catClass = getCategoryClass(exp.category);
        const iconName = getCategoryIcon(exp.category);
        
        const card = document.createElement('div');
        card.className = 'transaction-card';
        card.innerHTML = `
            <div class="t-info">
                <div class="t-icon-box ${catClass}"><i data-lucide="${iconName}"></i></div>
                <div class="t-details">
                    <div class="t-title">${exp.title}</div>
                    <div class="t-meta">
                        <div class="t-meta-item"><i data-lucide="calendar"></i> ${formatDateLong(exp.date)}</div>
                        <div class="t-meta-item"><i data-lucide="tag"></i> ${exp.category}</div>
                        <div class="t-meta-item"><i data-lucide="credit-card"></i> ${exp.payment || 'Tunai'}</div>
                    </div>
                </div>
            </div>
            <div class="t-amount-actions">
                <div class="t-amount">Rp ${formatRupiahRaw(exp.amount)}</div>
                <div class="t-actions">
                    ${exp.receipt ? `<button class="t-btn-icon receipt" onclick="viewReceipt(${exp.id})" title="Lihat Nota"><i data-lucide="file-text"></i></button>` : ''}
                    <button class="t-btn-icon edit" onclick="editExpense(${exp.id})" title="Edit"><i data-lucide="pencil"></i></button>
                    <button class="t-btn-icon delete" onclick="deleteExpense(${exp.id})" title="Hapus"><i data-lucide="trash-2"></i></button>
                </div>
            </div>
        `;
        listContainer.appendChild(card);
    });

    if (window.lucide) window.lucide.createIcons();
}

// --- UTILITIES / FORMATTERS ---

// Class names matching styles
function getCategoryClass(category) {
    switch (category) {
        case 'Makanan & Minuman': return 'cat-makanan';
        case 'Belanja Bulanan': return 'cat-belanja';
        case 'Transportasi': return 'cat-transportasi';
        case 'Tagihan & Utilitas': return 'cat-tagihan';
        case 'Hiburan & Rekreasi': return 'cat-hiburan';
        case 'Kesehatan': return 'cat-kesehatan';
        default: return 'cat-lainnya';
    }
}

// Lucide Icon mappings
function getCategoryIcon(category) {
    switch (category) {
        case 'Makanan & Minuman': return 'utensils';
        case 'Belanja Bulanan': return 'shopping-cart';
        case 'Transportasi': return 'car';
        case 'Tagihan & Utilitas': return 'zap';
        case 'Hiburan & Rekreasi': return 'gamepad-2';
        case 'Kesehatan': return 'heart-pulse';
        default: return 'help-circle';
    }
}

// Date formatter helpers
function formatDateShort(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit' });
}

function formatDateLong(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Toast Notifier
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'info';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'alert-triangle';

    toast.innerHTML = `
        <i data-lucide="${icon}"></i>
        <span>${message}</span>
    `;

    toastContainer.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    // Auto remove toast after 3.5s
    setTimeout(() => {
        toast.style.animation = 'fade-in 0.3s reverse forwards';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3500);
}

// --- DATABASE UTILITIES (EXPORT, IMPORT, RESET) ---

// Export to CSV format (Excel compatible)
function exportToCSV() {
    if (expenses.length === 0) {
        showToast('Tidak ada data transaksi untuk diekspor.', 'warning');
        return;
    }

    let csvContent = "\uFEFF"; // Byte Order Mark for Excel Indonesian setting to parse accents/delimiters
    csvContent += "ID Transaksi,Tanggal,Kategori,Nama Pengeluaran,Nominal,Metode Pembayaran,Catatan\r\n";

    expenses.forEach(exp => {
        // Wrap strings in quotes and double internal quotes to conform with RFC 4180
        const title = `"${exp.title.replace(/"/g, '""')}"`;
        const notes = `"${(exp.notes || '').replace(/"/g, '""')}"`;
        const category = `"${exp.category}"`;
        const payment = `"${exp.payment || 'Tunai'}"`;
        
        csvContent += `${exp.id},${exp.date},${category},${title},${exp.amount},${payment},${notes}\r\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    
    const now = new Date().toISOString().split('T')[0];
    link.setAttribute("download", `hematly-export-${now}.csv`);
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('File CSV berhasil diunduh!', 'success');
}

// Backup JSON file
function exportToJSON() {
    if (expenses.length === 0) {
        showToast('Tidak ada data untuk diekspor.', 'warning');
        return;
    }

    const backup = {
        app: "Hematly",
        version: "1.0",
        expenses: expenses,
        budget: budget
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    
    const now = new Date().toISOString().split('T')[0];
    link.setAttribute("download", `hematly-backup-${now}.json`);
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Cadangan JSON berhasil diunduh!', 'success');
}

// Restore JSON file
function importFromJSON(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const data = JSON.parse(evt.target.result);
            if (data.app !== "Hematly" || !Array.isArray(data.expenses)) {
                showToast('Format file cadangan tidak valid!', 'error');
                return;
            }

            if (confirm(`Apakah Anda ingin mengimpor ${data.expenses.length} transaksi? Data lokal yang ada akan digabungkan.`)) {
                
                // Merge without duplicates using transaction ID
                const currentIds = expenses.map(x => x.id);
                let addedCount = 0;
                
                data.expenses.forEach(newExp => {
                    if (!currentIds.includes(newExp.id)) {
                        expenses.push(newExp);
                        addedCount++;
                    }
                });

                // Sort again by date descending
                expenses.sort((a, b) => new Date(b.date) - new Date(a.date));

                if (data.budget && !budget) {
                    budget = parseFloat(data.budget);
                    localStorage.setItem('hematly_budget', budget);
                    document.getElementById('setting-budget').value = formatRupiahRaw(budget);
                }

                saveDatabase();
                showToast(`Berhasil memulihkan ${addedCount} transaksi baru!`, 'success');
                
                // Reset file picker
                e.target.value = '';
            }
        } catch (err) {
            showToast('Gagal membaca file JSON.', 'error');
        }
    };
    reader.readAsText(file);
}

// Reset Database completely
function handleClearDatabase() {
    if (confirm('PERINGATAN! Apakah Anda yakin ingin menghapus SELURUH data transaksi dan konfigurasi budget di aplikasi ini? Tindakan ini permanen.')) {
        if (confirm('Sekali lagi, konfirmasi penghapusan data. Semua data Anda akan hilang.')) {
            expenses = [];
            budget = 0;
            sheetsUrl = '';
            
            localStorage.removeItem('hematly_expenses');
            localStorage.removeItem('hematly_budget');
            localStorage.removeItem('hematly_sheets_url');
            
            document.getElementById('setting-budget').value = '';
            document.getElementById('setting-sheets-url').value = '';
            
            resetExpenseForm();
            updateSyncStatusUI();
            saveDatabase();
            
            showToast('Seluruh data aplikasi telah dihapus.', 'success');
            window.location.hash = 'dashboard';
        }
    }
}
