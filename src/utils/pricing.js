// Single source of truth for price calculation. Never trust totals sent from the client.
function calculateTotals(lines, deliveryFee = 0) {
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const fee = lines.length ? deliveryFee : 0;
  return { subtotal, deliveryFee: fee, total: subtotal + fee };
}

module.exports = { calculateTotals };
