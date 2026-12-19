// 5000 -> "Rs. 5,000"   |   1250.5 -> "Rs. 1,250.50"   |   -300 -> "-Rs. 300"
export function formatPKR(value) {
  const amount = Number(value) || 0;
  const abs = Math.abs(amount);
  const text = Number.isInteger(abs)
    ? abs.toLocaleString('en-US')
    : abs.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return `${amount < 0 ? '-' : ''}Rs. ${text}`;
}

// "2026-12-19" -> "19-12-2026"
export function formatDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-');
  return `${day}-${month}-${year}`;
}

// Today's date in the user's local time as "YYYY-MM-DD" (for the date picker)
export function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}