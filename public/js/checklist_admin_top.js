
// ==========================================
// SWEETALERT2 HELPERS (ADDED AUTOMATICALLY)
// ==========================================
window.toastSuccess = function(msg) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: msg, showConfirmButton: false, timer: 3000, timerProgressBar: true });
  } else { alert(msg); }
};
window.toastError = function(msg) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({ toast: true, position: 'top-end', icon: 'error', title: msg, showConfirmButton: false, timer: 4000, timerProgressBar: true });
  } else { alert(msg); }
};
window.showAlert = function(msg, isError = false) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({ icon: isError ? 'error' : 'warning', title: isError ? 'Erro' : 'Atenção', text: msg });
  } else { alert(msg); }
};


function animateCounter(id, endVal, isPercent = false) {
  const obj = document.getElementById(id);
  if (!obj) return;
  const duration = 1500;
