import {
  LayoutDashboard, Boxes, PackagePlus, Scissors, History,
  Package, Truck, AlertTriangle,
} from 'lucide-react'

// Employee Portal sections from the PRD (section B).
export const employeeNav = [
  { to: '/employee', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/employee/inventory', label: 'Inventory', icon: Boxes },
  { to: '/employee/stock-in', label: 'Add Stock', icon: PackagePlus },
  { to: '/employee/cutting', label: 'Tape Cutting', icon: Scissors },
  { to: '/employee/history', label: 'Stock History', icon: History },
]

// Admin Portal: all inventory functions plus management (PRD section C).
export const adminNav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/vendors', label: 'Vendors', icon: Truck },
  { to: '/admin/low-stock', label: 'Low Stock', icon: AlertTriangle },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/stock-in', label: 'Add Stock', icon: PackagePlus },
  { to: '/admin/history', label: 'Stock History', icon: History },
]
