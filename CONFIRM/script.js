/* ============================================================
   EduManage — School Management System  |  script.js
   ============================================================ */
'use strict';

// ============================================================
// CLASS DEFINITIONS & PROMOTION MAP
// ============================================================
const ALL_CLASSES = [
  { name: 'Basic 1', level: 'basic', levelLabel: 'Primary School' },
  { name: 'Basic 2', level: 'basic', levelLabel: 'Primary School' },
  { name: 'Basic 3', level: 'basic', levelLabel: 'Primary School' },
  { name: 'Basic 4', level: 'basic', levelLabel: 'Primary School' },
  { name: 'Basic 5', level: 'basic', levelLabel: 'Primary School' },
  { name: 'Basic 6', level: 'basic', levelLabel: 'Primary School' },
  { name: 'JHS 1',   level: 'jhs',   levelLabel: 'Junior High School' },
  { name: 'JHS 2',   level: 'jhs',   levelLabel: 'Junior High School' },
  { name: 'JHS 3',   level: 'jhs',   levelLabel: 'Junior High School' },
  { name: 'SHS 1',   level: 'shs',   levelLabel: 'Senior High School' },
  { name: 'SHS 2',   level: 'shs',   levelLabel: 'Senior High School' },
  { name: 'SHS 3',   level: 'shs',   levelLabel: 'Senior High School' },
];

// Maps each class to its next class (null = final class / graduates)
const PROMOTION_MAP = {
  'Basic 1': 'Basic 2',
  'Basic 2': 'Basic 3',
  'Basic 3': 'Basic 4',
  'Basic 4': 'Basic 5',
  'Basic 5': 'Basic 6',
  'Basic 6': 'JHS 1',
  'JHS 1':   'JHS 2',
  'JHS 2':   'JHS 3',
  'JHS 3':   'SHS 1',
  'SHS 1':   'SHS 2',
  'SHS 2':   'SHS 3',
  'SHS 3':   null,        // SHS 3 graduates — no next class
};

// ============================================================
// STATE
// ============================================================
let students            = [];
let currentPaymentIndex = null;
let currentDetailClass  = null;
let currentLevelFilter  = 'all';

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  updateDashboard();
  renderStudentsTable();
  renderClassesGrid();
  updateDate();
  bindBalancePreview();
  bindClassBalancePreview();
});

function updateDate() {
  const el = document.getElementById('topbar-date');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString('en-GH', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}

// ============================================================
// NAVIGATION
// ============================================================
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const sec = document.getElementById(`section-${name}`);
  if (sec) sec.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.getAttribute('onclick') && item.getAttribute('onclick').includes(`'${name}'`)) item.classList.add('active');
  });
  const titles = { dashboard: 'Dashboard', students: 'Student Management', classes: 'Class Management' };
  const titleEl = document.getElementById('topbar-title');
  if (titleEl) titleEl.textContent = titles[name] || name;
  if (window.innerWidth <= 768) document.getElementById('sidebar').classList.remove('open');
  if (name === 'classes') renderClassesGrid();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ============================================================
// DATA PERSISTENCE
// ============================================================
function saveData() {
  try { localStorage.setItem('edumanage_students', JSON.stringify(students)); }
  catch (e) { showToast('Storage error. Data may not be saved.', 'error'); }
}

function loadData() {
  try {
    const raw = localStorage.getItem('edumanage_students');
    students = raw ? JSON.parse(raw) : [];
  } catch (e) { students = []; }
}

// ============================================================
// CALCULATE BALANCE
// ============================================================
function calculateBalance(totalFee, amountPaid) {
  return Math.max(0, parseFloat(totalFee) - parseFloat(amountPaid));
}

// ============================================================
// ADD STUDENT — Amount Paid is OPTIONAL (defaults to 0)
// ============================================================
function addStudent() {
  const name    = document.getElementById('inp-name').value.trim();
  const gender  = document.getElementById('inp-gender').value;
  const cls     = document.getElementById('inp-class').value;
  const feeRaw  = document.getElementById('inp-fee').value;
  const paidRaw = document.getElementById('inp-paid').value;

  if (!name)   { showToast('Please enter student full name.', 'error'); return; }
  if (!gender) { showToast('Please select gender.', 'error'); return; }
  if (!cls)    { showToast('Please select a class.', 'error'); return; }
  if (feeRaw === '' || isNaN(feeRaw) || parseFloat(feeRaw) < 0) { showToast('Please enter a valid total fee.', 'error'); return; }

  const totalFee   = parseFloat(parseFloat(feeRaw).toFixed(2));
  // Amount paid is optional — blank = 0
  const amountPaid = paidRaw.trim() === '' ? 0 : parseFloat(parseFloat(paidRaw).toFixed(2));

  if (isNaN(amountPaid) || amountPaid < 0) { showToast('Please enter a valid amount paid (or leave blank).', 'error'); return; }
  if (amountPaid > totalFee) { showToast('Amount paid cannot exceed total fee.', 'error'); return; }

  students.push({
    name, gender, class: cls, totalFee, amountPaid,
    balance: calculateBalance(totalFee, amountPaid),
    createdAt: new Date().toISOString(),
    lastPaymentDate: amountPaid > 0 ? new Date().toISOString() : null
  });
  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid(); clearForm();
  showToast(`${name} added to ${cls}!`, 'success');
}

// ============================================================
// ADD STUDENT TO CLASS — Amount Paid is OPTIONAL
// ============================================================
function addStudentToClass() {
  if (!currentDetailClass) return;
  const name    = document.getElementById('cls-inp-name').value.trim();
  const gender  = document.getElementById('cls-inp-gender').value;
  const feeRaw  = document.getElementById('cls-inp-fee').value;
  const paidRaw = document.getElementById('cls-inp-paid').value;

  if (!name)   { showToast('Please enter student full name.', 'error'); return; }
  if (!gender) { showToast('Please select gender.', 'error'); return; }
  if (feeRaw === '' || isNaN(feeRaw) || parseFloat(feeRaw) < 0) { showToast('Please enter a valid total fee.', 'error'); return; }

  const totalFee   = parseFloat(parseFloat(feeRaw).toFixed(2));
  const amountPaid = paidRaw.trim() === '' ? 0 : parseFloat(parseFloat(paidRaw).toFixed(2));

  if (isNaN(amountPaid) || amountPaid < 0) { showToast('Please enter a valid amount paid (or leave blank).', 'error'); return; }
  if (amountPaid > totalFee) { showToast('Amount paid cannot exceed total fee.', 'error'); return; }

  students.push({
    name, gender, class: currentDetailClass, totalFee, amountPaid,
    balance: calculateBalance(totalFee, amountPaid),
    createdAt: new Date().toISOString(),
    lastPaymentDate: amountPaid > 0 ? new Date().toISOString() : null
  });
  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
  renderClassDetail(currentDetailClass);
  clearClassForm();
  showToast(`${name} added to ${currentDetailClass}!`, 'success');
}

// ============================================================
// DELETE STUDENT
// ============================================================
function deleteStudent(index) {
  const s = students[index];
  if (!s) return;
  if (!confirm(`Delete "${s.name}" from the system? This cannot be undone.`)) return;
  students.splice(index, 1);
  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
  showToast('Student removed.', 'info');
}

function deleteStudentFromClass(index) {
  const s = students[index];
  if (!s) return;
  if (!confirm(`Remove "${s.name}" from ${s.class}? This permanently deletes the student.`)) return;
  students.splice(index, 1);
  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
  renderClassDetail(currentDetailClass);
  showToast('Student removed from class.', 'info');
}

// ============================================================
// UPDATE PAYMENT MODAL
// ============================================================
function updatePayment(index) {
  const s = students[index];
  if (!s) return;
  currentPaymentIndex = index;
  document.getElementById('modal-student-info').innerHTML = `
    <div class="s-name">${escapeHtml(s.name)}</div>
    <div class="modal-info-row"><span>Class</span><span>${escapeHtml(s.class)}</span></div>
    <div class="modal-info-row"><span>Total Fee</span><span>${fmt(s.totalFee)}</span></div>
    <div class="modal-info-row"><span>Already Paid</span><span>${fmt(s.amountPaid)}</span></div>
    <div class="modal-info-row"><span>Current Balance</span><span style="color:var(--orange)">${fmt(s.balance)}</span></div>`;
  document.getElementById('modal-payment-amount').value = '';
  document.getElementById('modal-summary').classList.remove('show');
  document.getElementById('payment-modal').classList.add('open');
  setTimeout(() => document.getElementById('modal-payment-amount').focus(), 100);

  document.getElementById('modal-payment-amount').oninput = () => {
    const val       = parseFloat(document.getElementById('modal-payment-amount').value);
    const summaryEl = document.getElementById('modal-summary');
    if (!isNaN(val) && val > 0) {
      const newPaid = s.amountPaid + val;
      const newBal  = calculateBalance(s.totalFee, newPaid);
      summaryEl.innerHTML = `
        <div class="preview-row"><span>New Total Paid</span><span class="new-val">${fmt(Math.min(newPaid, s.totalFee))}</span></div>
        <div class="preview-row"><span>New Balance</span><span class="new-val" style="color:var(--orange)">${fmt(newBal)}</span></div>`;
      summaryEl.classList.add('show');
    } else { summaryEl.classList.remove('show'); }
  };
}

function confirmPayment() {
  const idx = currentPaymentIndex;
  if (idx === null) return;
  const s = students[idx];
  if (!s) return;
  const amount = parseFloat(document.getElementById('modal-payment-amount').value);
  if (isNaN(amount) || amount <= 0) { showToast('Enter a valid payment amount.', 'error'); return; }
  const newPaid = s.amountPaid + amount;
  if (newPaid > s.totalFee) { showToast(`Payment exceeds remaining balance of ${fmt(s.balance)}.`, 'error'); return; }
  students[idx].amountPaid       = parseFloat(newPaid.toFixed(2));
  students[idx].balance          = calculateBalance(s.totalFee, students[idx].amountPaid);
  students[idx].lastPaymentDate  = new Date().toISOString();
  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
  if (currentDetailClass) renderClassDetail(currentDetailClass);
  closeModal('payment-modal');
  showToast(`Payment of ${fmt(amount)} recorded for ${s.name}.`, 'success');
}

// ============================================================
// PROMOTE CLASS
// ============================================================
function openPromoteModal() {
  if (!currentDetailClass) return;
  const nextClass = PROMOTION_MAP[currentDetailClass];
  const inClass   = students.filter(s => s.class === currentDetailClass);

  // Build modal content
  document.getElementById('promote-from-label').innerHTML = `
    <span class="cls-label">${currentDetailClass}</span>
    <span class="cls-sub">${inClass.length} student${inClass.length !== 1 ? 's' : ''}</span>`;

  const warnEl = document.getElementById('promote-warning');

  if (!nextClass) {
    // SHS 3 — graduation
    document.getElementById('promote-to-label').innerHTML = `
      <span class="cls-label">🎓 Graduate</span>
      <span class="cls-sub">Leave school</span>`;
    document.getElementById('promote-info').innerHTML =
      `<strong>${inClass.length} student${inClass.length !== 1 ? 's' : ''}</strong> in <strong>${currentDetailClass}</strong> will be marked as <strong>graduated</strong> and removed from the system.`;
    warnEl.innerHTML  = '⚠️ This is the final class. Graduating students will be permanently removed from the system. This cannot be undone.';
    warnEl.className  = 'promote-warning show error';
    // Hide fee options — not relevant for graduation
    document.querySelector('.promote-options').style.display = 'none';
  } else {
    document.getElementById('promote-to-label').innerHTML = `
      <span class="cls-label">${nextClass}</span>
      <span class="cls-sub">Next class</span>`;
    const existing = students.filter(s => s.class === nextClass).length;
    document.getElementById('promote-info').innerHTML =
      `<strong>${inClass.length} student${inClass.length !== 1 ? 's' : ''}</strong> from <strong>${currentDetailClass}</strong> will be moved to <strong>${nextClass}</strong>.
      ${existing > 0 ? `<br><br>⚠️ <strong>${nextClass}</strong> already has <strong>${existing} student${existing !== 1 ? 's' : ''}</strong>. They will remain and the promoted students will be added.` : ''}`;
    if (inClass.length === 0) {
      warnEl.innerHTML = '⚠️ This class has no students to promote.';
      warnEl.className = 'promote-warning show';
    } else {
      warnEl.className = 'promote-warning';
    }
    document.querySelector('.promote-options').style.display = 'block';
  }

  document.getElementById('promote-modal').classList.add('open');
}

function confirmPromotion() {
  if (!currentDetailClass) return;
  const nextClass = PROMOTION_MAP[currentDetailClass];
  const inClass   = students.filter(s => s.class === currentDetailClass);

  if (inClass.length === 0) {
    showToast('No students to promote in this class.', 'error');
    closeModal('promote-modal');
    return;
  }

  if (!nextClass) {
    // GRADUATION: remove all SHS 3 students
    const count = inClass.length;
    students = students.filter(s => s.class !== currentDetailClass);
    saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
    closeModal('promote-modal');
    closeClassDetail();
    showToast(`🎓 ${count} student${count !== 1 ? 's have' : ' has'} graduated and been removed from the system!`, 'promote');
    return;
  }

  // Determine fee option
  const feeOpt = document.querySelector('input[name="fee-option"]:checked')?.value || 'reset';

  // Move each student to next class
  students.forEach(s => {
    if (s.class !== currentDetailClass) return;
    s.class = nextClass;
    if (feeOpt === 'reset') {
      s.totalFee   = 0;
      s.amountPaid = 0;
      s.balance    = 0;
      s.lastPaymentDate = null;
    }
    s.promotedFrom = currentDetailClass;
    s.promotedAt   = new Date().toISOString();
  });

  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
  closeModal('promote-modal');

  // Navigate to the new class detail
  const count = inClass.length;
  const fromClass = currentDetailClass;
  currentDetailClass = nextClass;
  renderClassDetail(nextClass);
  document.getElementById('detail-class-name').textContent = nextClass;
  document.getElementById('form-class-label').textContent  = nextClass;

  showToast(
    `✅ ${count} student${count !== 1 ? 's' : ''} promoted from ${fromClass} → ${nextClass}!`,
    'promote'
  );
}

// ============================================================
// EDIT STUDENT MODAL
// ============================================================
let currentEditIndex = null;

function openEditModal(index) {
  const s = students[index];
  if (!s) return;
  currentEditIndex = index;

  document.getElementById('edit-name').value   = s.name;
  document.getElementById('edit-gender').value = s.gender;
  document.getElementById('edit-class').value  = s.class;
  document.getElementById('edit-fee').value    = s.totalFee;
  document.getElementById('edit-paid').value   = s.amountPaid;
  updateEditBalance();

  document.getElementById('edit-modal').classList.add('open');
  setTimeout(() => document.getElementById('edit-name').focus(), 100);
}

function updateEditBalance() {
  const fee  = parseFloat(document.getElementById('edit-fee').value)  || 0;
  const paid = parseFloat(document.getElementById('edit-paid').value) || 0;
  const el   = document.getElementById('edit-balance-val');
  if (el) el.textContent = fmt(Math.max(0, fee - paid));
}

function confirmEdit() {
  const idx = currentEditIndex;
  if (idx === null) return;

  const name    = document.getElementById('edit-name').value.trim();
  const gender  = document.getElementById('edit-gender').value;
  const cls     = document.getElementById('edit-class').value;
  const feeRaw  = document.getElementById('edit-fee').value;
  const paidRaw = document.getElementById('edit-paid').value;

  if (!name)   { showToast('Please enter student full name.', 'error'); return; }
  if (!gender) { showToast('Please select gender.', 'error'); return; }
  if (!cls)    { showToast('Please select a class.', 'error'); return; }
  if (feeRaw === '' || isNaN(feeRaw) || parseFloat(feeRaw) < 0) { showToast('Please enter a valid total fee.', 'error'); return; }

  const totalFee   = parseFloat(parseFloat(feeRaw).toFixed(2));
  const amountPaid = paidRaw.trim() === '' ? 0 : parseFloat(parseFloat(paidRaw).toFixed(2));

  if (isNaN(amountPaid) || amountPaid < 0) { showToast('Please enter a valid amount paid.', 'error'); return; }
  if (amountPaid > totalFee) { showToast('Amount paid cannot exceed total fee.', 'error'); return; }

  students[idx] = {
    ...students[idx],
    name,
    gender,
    class: cls,
    totalFee,
    amountPaid,
    balance: calculateBalance(totalFee, amountPaid),
    lastPaymentDate: amountPaid > 0 ? (students[idx].lastPaymentDate || new Date().toISOString()) : null,
  };

  saveData(); updateDashboard(); renderStudentsTable(); renderClassesGrid();
  if (currentDetailClass) renderClassDetail(currentDetailClass);
  closeModal('edit-modal');
  showToast(`✏️ ${name}'s details updated successfully!`, 'success');
}

// ============================================================
// CLOSE ANY MODAL
// ============================================================
function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
  if (id === 'payment-modal') currentPaymentIndex = null;
  if (id === 'edit-modal') currentEditIndex = null;
}

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
    currentPaymentIndex = null;
  }
});

// ============================================================
// PRINT RECEIPT
// ============================================================
function printReceipt(index) {
  const s = students[index];
  if (!s) return;
  const now       = new Date();
  const dateStr   = now.toLocaleDateString('en-GH', { year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr   = now.toLocaleTimeString('en-GH', { hour: '2-digit', minute: '2-digit' });
  const receiptNo = `EDU-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}-${Math.floor(Math.random()*9000+1000)}`;
  const isPaid    = s.balance === 0;
  const noPay     = s.amountPaid === 0 && s.totalFee > 0;

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/>
  <title>Receipt — ${s.name}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:'Plus Jakarta Sans',sans-serif;background:#F0F4FF;display:flex;justify-content:center;padding:40px 20px;min-height:100vh}
    .receipt{background:white;width:100%;max-width:480px;border-radius:20px;overflow:hidden;box-shadow:0 20px 60px rgba(33,150,243,.15)}
    .rh{background:linear-gradient(135deg,#1A1F36,#2D3561);padding:32px 36px 28px;position:relative;overflow:hidden}
    .rh::before{content:'';position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:rgba(33,150,243,.15)}
    .rh::after{content:'';position:absolute;right:20px;bottom:-50px;width:120px;height:120px;border-radius:50%;background:rgba(233,30,99,.12)}
    .sl{display:flex;align-items:center;gap:12px;margin-bottom:16px;position:relative;z-index:1}
    .lh{width:44px;height:44px;background:linear-gradient(135deg,#2196F3,#E91E63);border-radius:12px;display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:1.1rem}
    .sn{color:white;font-weight:800;font-size:1.1rem}.ss{color:rgba(255,255,255,.5);font-size:.78rem}
    .rt{position:relative;z-index:1}.rt h1{color:white;font-size:1.6rem;font-weight:800}
    .rno{color:rgba(255,255,255,.5);font-size:.78rem;margin-top:4px}
    .sbadge{display:inline-flex;padding:5px 14px;border-radius:20px;font-size:.8rem;font-weight:700;margin-top:12px}
    .sbadge.paid{background:rgba(0,191,165,.2);color:#00BFA5;border:1px solid rgba(0,191,165,.3)}
    .sbadge.pend{background:rgba(255,109,0,.15);color:#FF6D00;border:1px solid rgba(255,109,0,.3)}
    .sbadge.nopay{background:rgba(233,30,99,.15);color:#E91E63;border:1px solid rgba(233,30,99,.3)}
    .rb{padding:32px 36px}
    .si{background:linear-gradient(135deg,#E3F2FD,#FCE4EC);border-radius:14px;padding:20px;margin-bottom:28px}
    .si h3{font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;color:#6B7280;font-weight:600;margin-bottom:8px}
    .si .snr{font-size:1.2rem;font-weight:800;color:#1A1F36;margin-bottom:6px}
    .sm{display:flex;gap:12px;flex-wrap:wrap}
    .mt{background:white;color:#6B7280;padding:3px 10px;border-radius:8px;font-size:.78rem;font-weight:600}
    table.ft{width:100%;border-collapse:collapse;margin-bottom:20px}
    table.ft tr{border-bottom:1px solid #F3F4F6}table.ft tr:last-child{border-bottom:none}
    table.ft td{padding:12px 0;font-size:.9rem}table.ft td:first-child{color:#6B7280;font-weight:500}
    table.ft td:last-child{text-align:right;font-weight:700;color:#1A1F36}
    table.ft .pr td:last-child{color:#00BFA5}
    .ftot{background:linear-gradient(135deg,#1A1F36,#2D3561);border-radius:12px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;margin-bottom:28px}
    .ftot span:first-child{color:rgba(255,255,255,.6);font-size:.82rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em}
    .ftot span:last-child{color:white;font-size:1.4rem;font-weight:800}
    .ftot span.zero{color:#00BFA5}.ftot span.owing{color:#FF6D00}
    .div{display:flex;align-items:center;gap:12px;margin-bottom:20px}
    .dl{flex:1;height:1px;background:#F3F4F6}.dt{font-size:.75rem;color:#D1D5DB;font-weight:500}
    .rf{text-align:center;padding:20px 36px 28px;border-top:1px solid #F3F4F6}
    .fn{color:#9CA3AF;font-size:.8rem;margin-bottom:4px}.fd{color:#6B7280;font-size:.82rem;font-weight:600}
    .pb{display:block;width:100%;padding:14px;background:linear-gradient(135deg,#2196F3,#1976D2);color:white;border:none;border-radius:12px;font-family:inherit;font-size:.95rem;font-weight:700;cursor:pointer;margin-top:24px}
    @media print{body{background:white;padding:0}.receipt{box-shadow:none;border-radius:0;max-width:100%}.pb{display:none}}
  </style></head><body>
  <div class="receipt">
    <div class="rh">
      <div class="sl"><div class="lh">E</div><div><div class="sn">EduManage Academy</div><div class="ss">School Management System</div></div></div>
      <div class="rt">
        <h1>Payment Receipt</h1>
        <div class="rno">Receipt No: ${receiptNo}</div>
        <div class="sbadge ${noPay ? 'nopay' : isPaid ? 'paid' : 'pend'}">${noPay ? '⚠️ No Payment Yet' : isPaid ? '✓ Fully Paid' : '⏳ Balance Pending'}</div>
      </div>
    </div>
    <div class="rb">
      <div class="si">
        <h3>Student Information</h3>
        <div class="snr">${escapeHtml(s.name)}</div>
        <div class="sm">
          <span class="mt">📚 ${escapeHtml(s.class)}</span>
          <span class="mt">${s.gender === 'Male' ? '👦' : '👧'} ${s.gender}</span>
        </div>
      </div>
      <table class="ft">
        <tr><td>Total School Fee</td><td>${fmt(s.totalFee)}</td></tr>
        <tr class="pr"><td>Total Amount Paid</td><td>${fmt(s.amountPaid)}</td></tr>
        <tr><td>Date</td><td>${dateStr}</td></tr>
        <tr><td>Time</td><td>${timeStr}</td></tr>
      </table>
      <div class="ftot">
        <span>Balance Owing</span>
        <span class="${s.balance === 0 ? 'zero' : 'owing'}">${fmt(s.balance)}</span>
      </div>
      <div class="div"><div class="dl"></div><div class="dt">OFFICIAL RECEIPT</div><div class="dl"></div></div>
      <button class="pb" onclick="window.print()">🖨️ Print Receipt</button>
    </div>
    <div class="rf">
      <div class="fn">Thank you — EduManage Academy</div>
      <div class="fd">Issued: ${dateStr} at ${timeStr}</div>
    </div>
  </div>
  <script>window.onload = () => { window.print(); };<\/script>
  </body></html>`;

  const win = window.open('', '_blank', 'width=600,height=750,scrollbars=yes');
  if (win) { win.document.write(html); win.document.close(); }
  else showToast('Popup blocked. Please allow popups for this site.', 'error');
}

// ============================================================
// DASHBOARD
// ============================================================
function updateDashboard() {
  const total    = students.length;
  const males    = students.filter(s => s.gender === 'Male').length;
  const females  = students.filter(s => s.gender === 'Female').length;
  const classes  = new Set(students.map(s => s.class.trim().toLowerCase())).size;
  const paid     = students.reduce((sum, s) => sum + s.amountPaid, 0);
  const balance  = students.reduce((sum, s) => sum + s.balance, 0);

  animateStat('stat-total',   total);
  animateStat('stat-male',    males);
  animateStat('stat-female',  females);
  animateStat('stat-classes', classes);
  document.getElementById('stat-paid').textContent    = fmt(paid);
  document.getElementById('stat-balance').textContent = fmt(balance);

  renderClassBreakdown();
  renderRecentStudents();
}

function animateStat(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const current = parseInt(el.textContent) || 0;
  if (current === target) return;
  const step = target > current ? 1 : -1;
  let val = current;
  const interval = setInterval(() => {
    val += step; el.textContent = val;
    if (val === target) clearInterval(interval);
  }, 30);
}

function renderClassBreakdown() {
  const el = document.getElementById('class-list');
  if (!el) return;
  const counts = {};
  students.forEach(s => { const k = s.class.trim(); counts[k] = (counts[k] || 0) + 1; });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (!entries.length) { el.innerHTML = '<div class="empty-state-small">No classes yet</div>'; return; }
  el.innerHTML = entries.map(([cls, count]) =>
    `<div class="class-item" onclick="goToClassDetail('${escapeHtml(cls)}')">
      <span class="class-item-name">${cls}</span>
      <span class="class-item-count">${count} student${count !== 1 ? 's' : ''}</span>
    </div>`
  ).join('');
}

function renderRecentStudents() {
  const el = document.getElementById('recent-list');
  if (!el) return;
  const recent = [...students].reverse().slice(0, 5);
  if (!recent.length) { el.innerHTML = '<div class="empty-state-small">No students yet</div>'; return; }
  el.innerHTML = recent.map(s => {
    const ini = s.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    return `<div class="recent-item">
      <div class="recent-avatar ${s.gender === 'Male' ? 'male' : 'female'}">${ini}</div>
      <div class="recent-info">
        <div class="recent-name">${escapeHtml(s.name)}</div>
        <div class="recent-class">${escapeHtml(s.class)}</div>
      </div>
      <div class="recent-balance">${fmt(s.balance)}</div>
    </div>`;
  }).join('');
}

// ============================================================
// STUDENTS TABLE
// ============================================================
function renderStudentsTable(list) {
  const data  = list || students;
  const tbody = document.getElementById('students-tbody');
  if (!tbody) return;
  const countEl = document.getElementById('table-count');
  if (countEl) countEl.textContent = `${data.length} student${data.length !== 1 ? 's' : ''}`;

  if (!data.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="8"><div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      <p>No students found.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = data.map((s, i) => {
    const ri   = students.indexOf(s);
    const bc   = s.balance === 0 ? 'zero' : s.balance > s.totalFee * 0.5 ? 'high' : 'pending';
    const ini  = s.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const paidDisplay = s.amountPaid === 0 && s.totalFee > 0
      ? `<span class="unpaid-badge">⚠ Not Paid</span>`
      : `<span class="paid-amount">${fmt(s.amountPaid)}</span>`;
    return `<tr>
      <td class="row-number">${i + 1}</td>
      <td><div style="display:flex;align-items:center;gap:10px">
        <div style="width:34px;height:34px;border-radius:10px;background:${s.gender==='Male'?'var(--blue-pale)':'var(--pink-pale)'};color:${s.gender==='Male'?'var(--blue)':'var(--pink)'};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.75rem;flex-shrink:0">${ini}</div>
        <span class="student-name">${escapeHtml(s.name)}</span></div></td>
      <td><span class="gender-badge ${s.gender==='Male'?'male':'female'}">${s.gender==='Male'?'♂':'♀'} ${s.gender}</span></td>
      <td><span class="class-badge">${escapeHtml(s.class)}</span></td>
      <td class="fee-amount">${fmt(s.totalFee)}</td>
      <td>${paidDisplay}</td>
      <td><span class="balance-amount ${bc}">${fmt(s.balance)}</span></td>
      <td><div class="actions-cell">
        <button class=\"btn-action btn-edit\" onclick=\"openEditModal(${ri})\"><svg width=\"13\" height=\"13\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"><path d=\"M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z\"/></svg>Edit</button>
        <button class="btn-action btn-update" onclick="updatePayment(${ri})"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>Pay</button>
        <button class="btn-action btn-print"  onclick="printReceipt(${ri})"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>Receipt</button>
        <button class="btn-action btn-delete"  onclick="deleteStudent(${ri})"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>Delete</button>
      </div></td>
    </tr>`;
  }).join('');
  updateClassFilter();
}

function filterStudents() {
  const search  = document.getElementById('search-input').value.trim().toLowerCase();
  const fClass  = document.getElementById('filter-class').value.toLowerCase();
  const fGender = document.getElementById('filter-gender').value;
  const filtered = students.filter(s => {
    const ms = !search  || s.name.toLowerCase().includes(search) || s.class.toLowerCase().includes(search);
    const mc = !fClass  || s.class.toLowerCase() === fClass;
    const mg = !fGender || s.gender === fGender;
    return ms && mc && mg;
  });
  renderStudentsTable(filtered);
}

function updateClassFilter() {
  const sel = document.getElementById('filter-class');
  if (!sel) return;
  const current = sel.value;
  const classes = [...new Set(students.map(s => s.class.trim()))].sort();
  sel.innerHTML = '<option value="">All Classes</option>' +
    classes.map(c => `<option value="${c.toLowerCase()}" ${current === c.toLowerCase() ? 'selected' : ''}>${c}</option>`).join('');
}

// ============================================================
// CLASSES GRID
// ============================================================
function renderClassesGrid() {
  const grid = document.getElementById('classes-grid');
  if (!grid) return;

  const filtered = currentLevelFilter === 'all'
    ? ALL_CLASSES
    : ALL_CLASSES.filter(c => c.level === currentLevelFilter);

  grid.innerHTML = filtered.map(cls => {
    const inClass   = students.filter(s => s.class === cls.name);
    const count     = inClass.length;
    const males     = inClass.filter(s => s.gender === 'Male').length;
    const females   = inClass.filter(s => s.gender === 'Female').length;
    const paid      = inClass.reduce((sum, s) => sum + s.amountPaid, 0);
    const balance   = inClass.reduce((sum, s) => sum + s.balance, 0);
    const ccClass   = cls.level === 'basic' ? 'cc-basic' : cls.level === 'jhs' ? 'cc-jhs' : 'cc-shs';
    const nextClass = PROMOTION_MAP[cls.name];
    const promoteLabel = nextClass ? `→ ${nextClass}` : '🎓 Graduate';
    const promoteTitle = nextClass ? `Promote all students to ${nextClass}` : 'Graduate all students (SHS 3)';

    return `
      <div class="class-card ${ccClass}" onclick="openClassDetail('${escapeHtml(cls.name)}')">
        <div class="class-card-header">
          <div class="class-card-title">${cls.name}</div>
          <div class="class-card-level">${cls.levelLabel}</div>
        </div>
        <div class="class-card-body">
          <div class="class-card-stat"><span class="ccs-label">Total Students</span><span class="ccs-value">${count}</span></div>
          <div class="class-card-stat"><span class="ccs-label">Fees Collected</span><span class="ccs-value green">${fmt(paid)}</span></div>
          <div class="class-card-stat"><span class="ccs-label">Outstanding</span><span class="ccs-value orange">${fmt(balance)}</span></div>
        </div>
        <div class="class-card-footer">
          <div class="class-card-genders">
            <span class="cgender-tag m">♂ ${males}</span>
            <span class="cgender-tag f">♀ ${females}</span>
          </div>
          <div class="class-footer-btns">
            <button class="class-promote-btn" title="${promoteTitle}"
              onclick="event.stopPropagation(); quickPromote('${escapeHtml(cls.name)}')"
              ${count === 0 ? 'disabled' : ''}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/></svg>
              ${promoteLabel}
            </button>
            <button class="class-view-btn" onclick="event.stopPropagation();openClassDetail('${escapeHtml(cls.name)}')">
              View <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        </div>
      </div>`;
  }).join('');
}

// Quick promote from card (opens the same modal but pre-navigates to class)
function quickPromote(className) {
  openClassDetail(className);
  setTimeout(() => openPromoteModal(), 60);
}

function filterClassLevel(level, btn) {
  currentLevelFilter = level;
  document.querySelectorAll('.level-tab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderClassesGrid();
}

// ============================================================
// CLASS DETAIL VIEW
// ============================================================
function openClassDetail(className) {
  currentDetailClass = className;
  document.getElementById('classes-overview').style.display = 'none';
  document.getElementById('class-detail').style.display     = 'block';
  renderClassDetail(className);
  document.getElementById('cls-search').value        = '';
  document.getElementById('cls-filter-gender').value = '';

  // Update promote button visibility
  const nextClass  = PROMOTION_MAP[className];
  const promoteBtn = document.getElementById('promote-btn');
  if (promoteBtn) {
    promoteBtn.textContent = '';
    promoteBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/></svg>
      ${nextClass ? `Promote to ${nextClass}` : '🎓 Graduate Class'}`;
  }
}

function closeClassDetail() {
  currentDetailClass = null;
  document.getElementById('class-detail').style.display     = 'none';
  document.getElementById('classes-overview').style.display = 'block';
  renderClassesGrid();
}

function renderClassDetail(className) {
  const classInfo = ALL_CLASSES.find(c => c.name === className);
  if (!classInfo) return;
  const level    = classInfo.level;
  const badgeTxt = level === 'basic' ? 'Primary' : level === 'jhs' ? 'JHS' : 'SHS';

  document.getElementById('detail-class-name').textContent = className;
  document.getElementById('form-class-label').textContent  = className;
  document.getElementById('detail-badge').textContent      = badgeTxt;
  document.getElementById('detail-badge').className        = `detail-badge ${level}`;

  const inClass = students.filter(s => s.class === className);
  const males   = inClass.filter(s => s.gender === 'Male').length;
  const females = inClass.filter(s => s.gender === 'Female').length;
  const paid    = inClass.reduce((sum, s) => sum + s.amountPaid, 0);
  const balance = inClass.reduce((sum, s) => sum + s.balance, 0);
  const unpaid  = inClass.filter(s => s.amountPaid === 0 && s.totalFee > 0).length;

  document.getElementById('detail-stats-row').innerHTML = `
    <div class="detail-stat"><div class="detail-stat-val">${inClass.length}</div><div class="detail-stat-lbl">Total Students</div></div>
    <div class="detail-stat"><div class="detail-stat-val">${males}</div><div class="detail-stat-lbl">Male</div></div>
    <div class="detail-stat pink"><div class="detail-stat-val">${females}</div><div class="detail-stat-lbl">Female</div></div>
    <div class="detail-stat green"><div class="detail-stat-val" style="font-size:1rem">${fmt(paid)}</div><div class="detail-stat-lbl">Fees Collected</div></div>
    <div class="detail-stat orange"><div class="detail-stat-val" style="font-size:1rem">${fmt(balance)}</div><div class="detail-stat-lbl">Outstanding</div></div>
    ${unpaid > 0 ? `<div class="detail-stat" style="border-left-color:#E91E63"><div class="detail-stat-val" style="color:#E91E63">${unpaid}</div><div class="detail-stat-lbl">Not Yet Paid</div></div>` : ''}`;

  renderClassStudentsTable(inClass);
}

function renderClassStudentsTable(data) {
  const tbody   = document.getElementById('class-students-tbody');
  const countEl = document.getElementById('class-table-count');
  if (!tbody) return;
  if (countEl) countEl.textContent = `${data.length} student${data.length !== 1 ? 's' : ''}`;

  if (!data.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7"><div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
      <p>No students in this class yet. Add one above!</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.map((s, i) => {
    const ri  = students.indexOf(s);
    const bc  = s.balance === 0 ? 'zero' : s.balance > s.totalFee * 0.5 ? 'high' : 'pending';
    const ini = s.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const paidDisplay = s.amountPaid === 0 && s.totalFee > 0
      ? `<span class="unpaid-badge">⚠ Not Paid</span>`
      : `<span class="paid-amount">${fmt(s.amountPaid)}</span>`;
    return `<tr>
      <td class="row-number">${i + 1}</td>
      <td><div style="display:flex;align-items:center;gap:10px">
        <div style="width:34px;height:34px;border-radius:10px;background:${s.gender==='Male'?'var(--blue-pale)':'var(--pink-pale)'};color:${s.gender==='Male'?'var(--blue)':'var(--pink)'};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.75rem;flex-shrink:0">${ini}</div>
        <span class="student-name">${escapeHtml(s.name)}</span></div></td>
      <td><span class="gender-badge ${s.gender==='Male'?'male':'female'}">${s.gender==='Male'?'♂':'♀'} ${s.gender}</span></td>
      <td class="fee-amount">${fmt(s.totalFee)}</td>
      <td>${paidDisplay}</td>
      <td><span class="balance-amount ${bc}">${fmt(s.balance)}</span></td>
      <td><div class="actions-cell">
        <button class=\"btn-action btn-edit\" onclick=\"openEditModal(${ri})\"><svg width=\"13\" height=\"13\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"><path d=\"M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z\"/></svg>Edit</button>
        <button class="btn-action btn-update" onclick="updatePayment(${ri})"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>Pay</button>
        <button class="btn-action btn-print"  onclick="printReceipt(${ri})"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>Receipt</button>
        <button class="btn-action btn-delete"  onclick="deleteStudentFromClass(${ri})"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>Remove</button>
      </div></td>
    </tr>`;
  }).join('');
}

function filterClassDetail() {
  if (!currentDetailClass) return;
  const search  = document.getElementById('cls-search').value.trim().toLowerCase();
  const fGender = document.getElementById('cls-filter-gender').value;
  const inClass = students.filter(s => s.class === currentDetailClass);
  const filtered = inClass.filter(s => {
    const ms = !search  || s.name.toLowerCase().includes(search);
    const mg = !fGender || s.gender === fGender;
    return ms && mg;
  });
  renderClassStudentsTable(filtered);
}

function goToClassDetail(className) {
  showSection('classes');
  setTimeout(() => openClassDetail(className), 50);
}

// ============================================================
// FORM UTILITIES
// ============================================================
function bindBalancePreview() {
  ['inp-fee','inp-paid'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateBalancePreview);
  });
}
function updateBalancePreview() {
  const fee  = parseFloat(document.getElementById('inp-fee').value)  || 0;
  const paid = parseFloat(document.getElementById('inp-paid').value) || 0;
  const el   = document.getElementById('balance-preview');
  if (el) el.textContent = fmt(Math.max(0, fee - paid));
}

function bindClassBalancePreview() {
  ['cls-inp-fee','cls-inp-paid'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateClassBalancePreview);
  });
}
function updateClassBalancePreview() {
  const fee  = parseFloat(document.getElementById('cls-inp-fee').value)  || 0;
  const paid = parseFloat(document.getElementById('cls-inp-paid').value) || 0;
  const el   = document.getElementById('cls-balance-preview');
  if (el) el.textContent = fmt(Math.max(0, fee - paid));
}

function clearForm() {
  ['inp-name','inp-fee','inp-paid'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['inp-gender','inp-class'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  const b = document.getElementById('balance-preview'); if (b) b.textContent = 'GHC 0.00';
}

function clearClassForm() {
  ['cls-inp-name','cls-inp-fee','cls-inp-paid'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  const g = document.getElementById('cls-inp-gender'); if (g) g.value = '';
  const b = document.getElementById('cls-balance-preview'); if (b) b.textContent = 'GHC 0.00';
}

// ============================================================
// HELPERS
// ============================================================
function fmt(amount) {
  return 'GHC ' + parseFloat(amount).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function escapeHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ============================================================
// TOAST
// ============================================================
let toastTimer = null;
function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  if (toastTimer) clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className   = `toast ${type} show`;
  toastTimer = setTimeout(() => toast.classList.remove('show'), 4000);
}
