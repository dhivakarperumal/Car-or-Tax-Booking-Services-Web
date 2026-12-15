import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  BarChart3,
  CalendarClock,
  FileSpreadsheet,
  Fuel,
  Layers,
  LayoutDashboard,
  Plus,
  Receipt,
  RefreshCw,
  Store,
  UsersRound,
  Wrench,
  X,
} from "lucide-react";
import api from "../../api";
import ExpenseDashboardTab from "./ExpenseDashboardTab";
import ExpenseFormModal from "./ExpenseFormModal";
import ExpenseTableTab from "./ExpenseTableTab";
import {
  DriverPaymentsTab,
  ExpenseCategoriesTab,
  ExpenseReportsTab,
  FuelManagementTab,
  MaintenanceTab,
  RecurringExpensesTab,
  VendorsTab,
} from "./ExpenseOperationsTabs";

const TABS = [
  { id: "dashboard", label: "Dashboard & Charts", icon: LayoutDashboard },
  { id: "expenses", label: "All Expenses", icon: Receipt },
  { id: "fuel", label: "Fuel Logs", icon: Fuel },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
  { id: "driver-payments", label: "Driver Payroll", icon: UsersRound },
  { id: "vendors", label: "Vendors", icon: Store },
  { id: "categories", label: "Categories", icon: Layers },
  { id: "recurring", label: "Recurring", icon: CalendarClock },
  { id: "reports", label: "Reports", icon: BarChart3 },
];

function Expenses() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const [filters, setFilters] = useState({
    search: "",
    from: "",
    to: "",
    categoryId: "",
    vehicleId: "",
    driverId: "",
    paymentStatus: "",
    approvalStatus: "",
    sortBy: "expense_date",
    sortDir: "DESC",
    page: 1,
    limit: 15,
  });

  const loadAllExpenseData = useCallback(
    async (activeFilters) => {
      setLoading(true);
      try {
        const [dashRes, expRes, catRes, vehRes, drvRes, vndRes] = await Promise.allSettled([
          api.get("/expenses/dashboard"),
          api.get("/expenses", {
            params: {
              ...activeFilters,
              search: activeFilters.search.trim() || undefined,
              from: activeFilters.from || undefined,
              to: activeFilters.to || undefined,
              categoryId: activeFilters.categoryId || undefined,
              vehicleId: activeFilters.vehicleId || undefined,
              driverId: activeFilters.driverId || undefined,
              paymentStatus: activeFilters.paymentStatus || undefined,
              approvalStatus: activeFilters.approvalStatus || undefined,
            },
          }),
          api.get("/expenses/categories"),
          api.get("/vehicles"),
          api.get("/drivers"),
          api.get("/expenses/vendors"),
        ]);

        if (dashRes.status === "fulfilled") setDashboard(dashRes.value.data);
        if (expRes.status === "fulfilled") {
          setItems(expRes.value.data?.items || []);
          setPagination(expRes.value.data?.pagination || { page: 1, totalPages: 1, total: 0 });
        }
        if (catRes.status === "fulfilled") setCategories(Array.isArray(catRes.value.data) ? catRes.value.data : []);
        if (vehRes.status === "fulfilled") setVehicles(Array.isArray(vehRes.value.data) ? vehRes.value.data : []);
        if (drvRes.status === "fulfilled") setDrivers(Array.isArray(drvRes.value.data) ? drvRes.value.data : []);
        if (vndRes.status === "fulfilled") setVendors(Array.isArray(vndRes.value.data) ? vndRes.value.data : []);
      } catch (error) {
        console.error("Expense module load error:", error);
        toast.error("Could not load expense management data.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void loadAllExpenseData(filters);
    }, filters.search ? 250 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filters, loadAllExpenseData]);

  const reloadNow = () => void loadAllExpenseData(filters);

  return (
    <div className="min-h-screen space-y-6 bg-[#F8FAF9] pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#004D40]/15 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            <FileSpreadsheet size={13} aria-hidden="true" />
            Fleet Financial Operations
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Expense Management System
          </h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Track fuel refills, vehicle maintenance, driver payroll, vendor settlements, approvals, and recurring expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <Layers size={15} />
            Add Category
          </button>
          <button
            type="button"
            onClick={reloadNow}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-5 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Plus size={16} />
            Add New Expense
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xs">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                isActive
                  ? "bg-[#004D40] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#004D40]"
              }`}
            >
              <Icon size={15} className={isActive ? "text-[#F5C45E]" : ""} aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Module View */}
      {activeTab === "dashboard" && (
        <ExpenseDashboardTab dashboard={dashboard} onSwitchTab={setActiveTab} />
      )}

      {activeTab === "expenses" && (
        <ExpenseTableTab
          items={items}
          pagination={pagination}
          filters={filters}
          setFilters={setFilters}
          categories={categories}
          vehicles={vehicles}
          drivers={drivers}
          loading={loading}
          onReload={reloadNow}
        />
      )}

      {activeTab === "fuel" && (
        <FuelManagementTab vehicles={vehicles} drivers={drivers} onChanged={reloadNow} />
      )}

      {activeTab === "maintenance" && (
        <MaintenanceTab vehicles={vehicles} onChanged={reloadNow} />
      )}

      {activeTab === "driver-payments" && (
        <DriverPaymentsTab drivers={drivers} onChanged={reloadNow} />
      )}

      {activeTab === "vendors" && (
        <VendorsTab vendors={vendors} onReload={reloadNow} />
      )}

      {activeTab === "categories" && (
        <ExpenseCategoriesTab categories={categories} onReload={reloadNow} />
      )}

      {activeTab === "recurring" && (
        <RecurringExpensesTab categories={categories} vendors={vendors} onChanged={reloadNow} />
      )}

      {activeTab === "reports" && <ExpenseReportsTab />}

      <ExpenseFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={reloadNow}
        categories={categories}
        vehicles={vehicles}
        drivers={drivers}
        vendors={vendors}
      />

      {categoryModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
          onMouseDown={(event) => event.target === event.currentTarget && setCategoryModalOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-category-dialog-title"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[#F8FAF9] p-4 shadow-2xl sm:p-6"
          >
            <header className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 id="expense-category-dialog-title" className="text-lg font-extrabold text-[#004D40]">Add expense category</h2>
                <p className="mt-1 text-xs text-slate-500">Create a category and optional subcategory.</p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                aria-label="Close add category dialog"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-slate-900"
              >
                <X size={20} />
              </button>
            </header>
            <ExpenseCategoriesTab
              categories={categories}
              onReload={reloadNow}
              onClose={() => setCategoryModalOpen(false)}
              showCategoryList={false}
            />
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}

export default Expenses;
