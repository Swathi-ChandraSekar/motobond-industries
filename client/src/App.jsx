import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import WebsiteLayout from './layouts/WebsiteLayout'
import EmployeeLayout from './layouts/EmployeeLayout'
import AdminLayout from './layouts/AdminLayout'
import HomePage from './pages/website/HomePage'
import EmployeeHome from './pages/employee/EmployeeHome'
import EmployeeInventory from './pages/employee/EmployeeInventory'
import EmployeeStockIn from './pages/employee/EmployeeStockIn'
import EmployeeCutting from './pages/employee/EmployeeCutting'
import EmployeeHistory from './pages/employee/EmployeeHistory'
import AdminHome from './pages/admin/AdminHome'
import AdminProducts from './pages/admin/AdminProducts'
import AdminVendors from './pages/admin/AdminVendors'
import AdminInventory from './pages/admin/AdminInventory'
import AdminLowStock from './pages/admin/AdminLowStock'
import NotFound from './pages/NotFound'
import AppToaster from './components/common/AppToaster'
import RouteMeta from './website/components/RouteMeta'

export default function App() {
  return (
    <BrowserRouter>
      <AppToaster />
      <RouteMeta />
      <Routes>
        <Route element={<WebsiteLayout />}>
          <Route path="/" element={<HomePage />} />
        </Route>

        {/* No login: both portals are directly accessible (PRD requirement). */}
        <Route element={<EmployeeLayout />}>
          <Route path="/employee" element={<EmployeeHome />} />
          <Route path="/employee/inventory" element={<EmployeeInventory />} />
          <Route path="/employee/stock-in" element={<EmployeeStockIn />} />
          <Route path="/employee/cutting" element={<EmployeeCutting />} />
          <Route path="/employee/history" element={<EmployeeHistory />} />
        </Route>

        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminHome />} />
          <Route path="/admin/products" element={<AdminProducts />} />
          <Route path="/admin/vendors" element={<AdminVendors />} />
          <Route path="/admin/low-stock" element={<AdminLowStock />} />
          <Route path="/admin/inventory" element={<AdminInventory />} />
          {/* Admin reuses the Employee stock-in and history pages. Tape cutting is Employee-only. */}
          <Route path="/admin/stock-in" element={<EmployeeStockIn />} />
          <Route path="/admin/history" element={<EmployeeHistory allowExport />} />
        </Route>

        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
