const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

export const formatNumber = (n) => (n == null ? '-' : num.format(n))
export const formatMetres = (n) => (n == null ? '-' : `${num.format(n)} m`)
export const formatCurrency = (n) => (n == null ? '-' : money.format(n))
export const formatDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-'
