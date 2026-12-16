import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  Download,
  IndianRupee,
  Landmark,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import api from "../../api";

const ACCOUNT_TYPES = [
  "Operating Bank",
  "Cash Drawer",
  "UPI / Gateway",
  "Reserve Fund",
  "Escrow / Deposit",
];

const TRANSACTION_CATEGORIES = {
  Credit: [
    "Booking Settlement",
    "Capital Injection",
    "Security Deposit",
    "Partner Contribution",
    "Interest / Cashback",
    "Other",
  ],
  Debit: [
    "Driver Payout",
    "Fuel & Fleet",
    "Maintenance",
    "Deposit Refund",
    "Loan / EMI",
    "Owner Withdrawal",
    "Office & Utilities",
    "Other",
  ],
  Transfer: ["Account Transfer", "Cash Deposit to Bank", "Float Replenishment"],
};

const PAYMENT_METHODS = ["Bank Transfer", "UPI", "Cash", "Card", "Online Gateway", "Cheque"];

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getAccountIcon = (type) => {
  switch (type) {
    case "Operating Bank":
      return Landmark;
    case "Cash Drawer":
      return Wallet;
    case "Escrow / Deposit":
      return ShieldCheck;
    default:
      return Building2;
  }
};

const getTxBadgeClass = (type) => {
  switch (type) {
    case "Credit":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "Debit":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "Transfer":
      return "border-amber-200 bg-amber-50 text-amber-800";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
};

const FundManagement = () => {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [filters, setFilters] = useState({
    search: "",
    type: "All",
    accountId: "",
    status: "All",
    from: "",
    to: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txForm, setTxForm] = useState({
    transaction_type: "Credit",
    category: "Booking Settlement",
    amount: "",
    account_id: "",
    to_account_id: "",
    party_name: "",
    reference_no: "",
    payment_method: "Bank Transfer",
    transaction_date: "",
    status: "Completed",
    notes: "",
  });

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [accountForm, setAccountForm] = useState({
    account_name: "",
    account_type: "Operating Bank",
    bank_name: "",
    account_number: "",
    opening_balance: "0",
    status: "Active",
    notes: "",
  });

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    let active = true;

    api
      .get("/funds/overview")
      .then(({ data }) => {
        if (!active) return;
        setOverview(data);
      })
      .catch((error) => {
        console.error("Failed to load fund management data:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Failed to load fund management data.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTick]);

  const reloadOverview = useCallback(async () => {
    try {
      const { data } = await api.get("/funds/overview");
      setOverview(data);
    } catch (error) {
      console.error("Failed to refresh fund overview:", error);
    }
  }, []);

  const summary = useMemo(() => overview?.summary || {}, [overview]);
  const accounts = useMemo(
    () => (Array.isArray(overview?.accounts) ? overview.accounts : []),
    [overview],
  );
  const transactions = useMemo(
    () => (Array.isArray(overview?.transactions) ? overview.transactions : []),
    [overview],
  );

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.status === "Active"),
    [accounts],
  );

  const filteredTransactions = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    const accountFilter = Number(filters.accountId || 0);

    return transactions.filter((tx) => {
      if (filters.type !== "All" && tx.transaction_type !== filters.type) return false;
      if (filters.status !== "All" && tx.status !== filters.status) return false;
      if (accountFilter > 0 && tx.account_id !== accountFilter && tx.to_account_id !== accountFilter) {
        return false;
      }
      if (filters.from && tx.transaction_date && tx.transaction_date < filters.from) return false;
      if (filters.to && tx.transaction_date && tx.transaction_date > filters.to) return false;
      if (!query) return true;
      return [
        tx.transaction_code,
        tx.category,
        tx.party_name,
        tx.reference_no,
        tx.account_name,
        tx.to_account_name,
        tx.notes,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });
  }, [filters, transactions]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );

  const openTransactionModal = (presetType = "Credit", presetAccountId = "") => {
    const defaultSourceId = presetAccountId || String(activeAccounts[0]?.id || accounts[0]?.id || "");
    const otherAccount = activeAccounts.find((acc) => String(acc.id) !== defaultSourceId);

    setTxForm({
      transaction_type: presetType,
      category: TRANSACTION_CATEGORIES[presetType]?.[0] || "Other",
      amount: "",
      account_id: defaultSourceId,
      to_account_id: presetType === "Transfer" && otherAccount ? String(otherAccount.id) : "",
      party_name: "",
      reference_no: "",
      payment_method: presetType === "Transfer" ? "Bank Transfer" : "Bank Transfer",
      transaction_date: todayIso,
      status: "Completed",
      notes: "",
    });
    setTxModalOpen(true);
  };

  const openAddAccountModal = () => {
    setEditingAccountId(null);
    setAccountForm({
      account_name: "",
      account_type: "Operating Bank",
      bank_name: "",
      account_number: "",
      opening_balance: "0",
      status: "Active",
      notes: "",
    });
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (account) => {
    setEditingAccountId(account.id);
    setAccountForm({
      account_name: account.account_name || "",
      account_type: account.account_type || "Operating Bank",
      bank_name: account.bank_name || "",
      account_number: account.account_number || "",
      opening_balance: String(account.opening_balance ?? 0),
      status: account.status || "Active",
      notes: account.notes || "",
    });
    setAccountModalOpen(true);
  };

  const handleTxSubmit = async (event) => {
    event.preventDefault();
    const numericAmount = Number(txForm.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid amount greater than zero.");
      return;
    }
    if (!txForm.account_id) {
      toast.error("Select a fund account.");
      return;
    }
    if (
      txForm.transaction_type === "Transfer" &&
      (!txForm.to_account_id || txForm.to_account_id === txForm.account_id)
    ) {
      toast.error("Select a different destination account for transfer.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/funds/transactions", {
        ...txForm,
        amount: numericAmount,
        account_id: Number(txForm.account_id),
        to_account_id: txForm.to_account_id ? Number(txForm.to_account_id) : null,
      });
      toast.success(`${txForm.transaction_type} transaction recorded.`);
      setTxModalOpen(false);
      await reloadOverview();
    } catch (error) {
      console.error("Failed to record fund transaction:", error);
      toast.error(error.response?.data?.message || "Could not record transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccountSubmit = async (event) => {
    event.preventDefault();
    if (!accountForm.account_name.trim()) {
      toast.error("Account name is required.");
      return;
    }

    setSubmitting(true);
    try {
      if (editingAccountId) {
        await api.put(`/funds/accounts/${editingAccountId}`, accountForm);
        toast.success("Fund account updated.");
      } else {
        await api.post("/funds/accounts", {
          ...accountForm,
          opening_balance: Number(accountForm.opening_balance || 0),
        });
        toast.success("Fund account created.");
      }
      setAccountModalOpen(false);
      await reloadOverview();
    } catch (error) {
      console.error("Failed to save fund account:", error);
      toast.error(error.response?.data?.message || "Could not save fund account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAccount = async (account) => {
    if (!window.confirm(`Delete fund account "${account.account_name}"?`)) return;
    try {
      await api.delete(`/funds/accounts/${account.id}`);
      toast.success("Fund account deleted.");
      await reloadOverview();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete account.");
    }
  };

  const handleDeleteTransaction = async (tx) => {
    if (!window.confirm(`Reverse and delete transaction ${tx.transaction_code}?`)) return;
    try {
      await api.delete(`/funds/transactions/${tx.id}`);
      toast.success("Transaction reversed and deleted.");
      await reloadOverview();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not reverse transaction.");
    }
  };

  const handleExportCsv = () => {
    const lines = [
      ["Code", "Date", "Type", "Category", "Account", "To Account", "Party", "Reference", "Method", "Status", "Amount"],
      ...filteredTransactions.map((tx) => [
        tx.transaction_code,
        tx.transaction_date,
        tx.transaction_type,
        tx.category,
        tx.account_name || "",
        tx.to_account_name || "",
        tx.party_name || "",
        tx.reference_no || "",
        tx.payment_method,
        tx.status,
        tx.amount,
      ]),
    ];

    const csv = lines
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `drivenow-fund-ledger-${todayIso}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Fund ledger exported.");
  };

  const kpiCards = useMemo(
    () => [
      {
        label: "Total Available Funds",
        value: formatMoney(summary.totalFundsBalance),
        note: `${summary.activeAccountsCount || 0} active account${(summary.activeAccountsCount || 0) === 1 ? "" : "s"}`,
        icon: Wallet,
        accent: "from-[#002F28] to-[#004D40]",
      },
      {
        label: "Booking Collections (Paid)",
        value: formatMoney(summary.collectedBookingRevenue),
        note: `${formatMoney(summary.pendingBookingRevenue)} pending pickup`,
        icon: IndianRupee,
        accent: "from-[#0F766E] to-[#1AA728]",
      },
      {
        label: "Security Deposits Held",
        value: formatMoney(summary.heldSecurityDeposits),
        note: `${formatMoney(summary.paidExpenses)} expenses paid`,
        icon: ShieldCheck,
        accent: "from-[#D4A017] to-amber-600",
      },
      {
        label: "Net Ledger Flow",
        value: formatMoney(summary.netLedgerFlow),
        note: `+${formatMoney(summary.totalCredits)} / -${formatMoney(summary.totalDebits)}`,
        icon: ArrowLeftRight,
        accent: (summary.netLedgerFlow || 0) >= 0 ? "from-slate-700 to-slate-900" : "from-rose-500 to-red-600",
      },
    ],
    [summary],
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-36">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading Treasury & Fund Accounts...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm xl:flex-row xl:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Treasury & Cashflow
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Fund Management</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Manage operating bank accounts, cash desks, deposits, inter-account transfers, and payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRefreshTick((prev) => prev + 1);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <Download size={14} />
            Export CSV
          </button>

          <button
            type="button"
            onClick={openAddAccountModal}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
          >
            <Landmark size={14} />
            Add Account
          </button>

          <button
            type="button"
            onClick={() => openTransactionModal("Transfer")}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F5C45E]/40 bg-[#002F28]/60 px-3.5 py-2.5 text-xs font-bold text-[#F5C45E] transition hover:bg-[#002F28]"
          >
            <ArrowLeftRight size={14} />
            Transfer
          </button>

          <button
            type="button"
            onClick={() => openTransactionModal("Credit")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Plus size={14} />
            Record Transaction
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${stat.accent} text-white shadow-md`}
              >
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                <h2 className="my-0.5 truncate text-2xl font-black leading-none text-slate-800">
                  {stat.value}
                </h2>
                <p className="text-[11px] text-slate-400">{stat.note}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Fund Accounts / Wallets */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-800">Fund Accounts & Wallets</h2>
            <p className="text-xs text-slate-500">
              Live balances across bank, cash desk, online gateway, and deposit reserves
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <Link to="/admin/orders/billing" className="text-[#004D40] hover:underline">
              Booking Payments →
            </Link>
            <Link to="/admin/expenses" className="text-[#004D40] hover:underline">
              Expenses →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {accounts.map((acc) => {
            const Icon = getAccountIcon(acc.account_type);
            return (
              <article
                key={acc.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md ${
                  acc.status === "Active" ? "border-[#E2E8E5]" : "border-slate-200 opacity-75"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8FAF9] text-[#004D40] ring-1 ring-[#E2E8E5]">
                        <Icon size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-slate-800">
                          {acc.account_name}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-400">
                          {acc.account_type}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        acc.status === "Active"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {acc.status}
                    </span>
                  </div>

                  <p className="mt-4 text-2xl font-black text-slate-800">
                    {formatMoney(acc.current_balance)}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {[acc.bank_name, acc.account_number].filter(Boolean).join(" · ") || "Internal wallet"}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openTransactionModal("Credit", String(acc.id))}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <ArrowDownLeft size={12} /> Credit
                    </button>
                    <button
                      type="button"
                      onClick={() => openTransactionModal("Debit", String(acc.id))}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <ArrowUpRight size={12} /> Debit
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditAccountModal(acc)}
                      aria-label={`Edit ${acc.account_name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#004D40]"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAccount(acc)}
                      aria-label={`Delete ${acc.account_name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search code, party, category, ref..."
              value={filters.search}
              onChange={(event) => {
                setFilters((prev) => ({ ...prev, search: event.target.value }));
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-8 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, search: "" }));
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={filters.type}
            onChange={(event) => {
              setFilters((prev) => ({ ...prev, type: event.target.value }));
              setCurrentPage(1);
            }}
            aria-label="Filter by transaction type"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="All">All Types</option>
            <option value="Credit">Credits (Inflow)</option>
            <option value="Debit">Debits (Outflow)</option>
            <option value="Transfer">Transfers</option>
          </select>

          <select
            value={filters.accountId}
            onChange={(event) => {
              setFilters((prev) => ({ ...prev, accountId: event.target.value }));
              setCurrentPage(1);
            }}
            aria-label="Filter by fund account"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.account_name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.from}
            onChange={(event) => {
              setFilters((prev) => ({ ...prev, from: event.target.value }));
              setCurrentPage(1);
            }}
            aria-label="From date"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#004D40]"
          />
          <input
            type="date"
            value={filters.to}
            onChange={(event) => {
              setFilters((prev) => ({ ...prev, to: event.target.value }));
              setCurrentPage(1);
            }}
            aria-label="To date"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#004D40]"
          />
        </div>
      </div>

      {/* Fund Ledger Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Code & Date
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Type
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Category & Party
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Account
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Method & Ref
                </th>
                <th className="px-4 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Amount
                </th>
                <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-sm text-slate-400">
                    No fund transactions recorded yet. Use &ldquo;Record Transaction&rdquo; or &ldquo;Transfer&rdquo; above to log cashflow.
                  </td>
                </tr>
              ) : (
                paginatedTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8FAF9]">
                    <td className="whitespace-nowrap px-5 py-4 align-top">
                      <p className="font-mono text-xs font-extrabold text-[#004D40]">
                        {tx.transaction_code}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDate(tx.transaction_date)}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 align-top">
                      <span
                        className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${getTxBadgeClass(
                          tx.transaction_type,
                        )}`}
                      >
                        {tx.transaction_type}
                      </span>
                      {tx.status === "Pending" && (
                        <p className="mt-1 text-[11px] font-semibold text-amber-600">Pending</p>
                      )}
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="font-bold text-slate-800">{tx.category}</p>
                      {tx.party_name && (
                        <p className="mt-0.5 text-xs text-slate-500">{tx.party_name}</p>
                      )}
                      {tx.notes && (
                        <p className="mt-0.5 max-w-xs truncate text-[11px] text-slate-400">
                          {tx.notes}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 align-top text-xs font-semibold text-slate-700">
                      <p>{tx.account_name || "—"}</p>
                      {tx.transaction_type === "Transfer" && tx.to_account_name && (
                        <p className="mt-0.5 text-[#0F766E]">→ {tx.to_account_name}</p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-600">
                      <p className="font-semibold">{tx.payment_method}</p>
                      {tx.reference_no && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {tx.reference_no}
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-right align-top">
                      <span
                        className={`text-sm font-black ${
                          tx.transaction_type === "Credit"
                            ? "text-emerald-700"
                            : tx.transaction_type === "Debit"
                              ? "text-rose-700"
                              : "text-amber-700"
                        }`}
                      >
                        {tx.transaction_type === "Credit"
                          ? "+"
                          : tx.transaction_type === "Debit"
                            ? "-"
                            : ""}
                        {formatMoney(tx.amount)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                      <button
                        type="button"
                        onClick={() => void handleDeleteTransaction(tx)}
                        title="Reverse & delete transaction"
                        aria-label={`Reverse transaction ${tx.transaction_code}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
                      >
                        <Trash2 size={13} />
                        Reverse
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white px-5 py-3.5 text-xs">
          <p className="font-semibold text-slate-500">
            Showing {(safePage - 1) * itemsPerPage + 1}–
            {Math.min(safePage * itemsPerPage, filteredTransactions.length)} of{" "}
            {filteredTransactions.length} entries
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button
                type="button"
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`min-w-8 rounded-lg border px-2.5 py-1.5 font-bold transition ${
                  safePage === page
                    ? "border-[#004D40] bg-[#004D40] text-white"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Record Transaction Modal */}
      {txModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-800">Record Fund Transaction</h2>
                  <p className="text-xs text-slate-500">
                    Log inflows, disbursements, or inter-account transfers
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  aria-label="Close transaction modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleTxSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
                  {["Credit", "Debit", "Transfer"].map((type) => (
                    <button
                      type="button"
                      key={type}
                      onClick={() =>
                        setTxForm((prev) => ({
                          ...prev,
                          transaction_type: type,
                          category: TRANSACTION_CATEGORIES[type]?.[0] || "Other",
                        }))
                      }
                      className={`rounded-lg py-2 text-xs font-extrabold transition ${
                        txForm.transaction_type === type
                          ? "bg-[#004D40] text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      {txForm.transaction_type === "Transfer" ? "From Account" : "Fund Account"}
                    </label>
                    <select
                      value={txForm.account_id}
                      onChange={(event) =>
                        setTxForm((prev) => ({ ...prev, account_id: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.account_name} ({formatMoney(acc.current_balance)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {txForm.transaction_type === "Transfer" ? (
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600">
                        To Account
                      </label>
                      <select
                        value={txForm.to_account_id}
                        onChange={(event) =>
                          setTxForm((prev) => ({ ...prev, to_account_id: event.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                      >
                        <option value="">Select destination...</option>
                        {accounts
                          .filter((acc) => String(acc.id) !== String(txForm.account_id))
                          .map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.account_name} ({formatMoney(acc.current_balance)})
                            </option>
                          ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600">Category</label>
                      <select
                        value={txForm.category}
                        onChange={(event) =>
                          setTxForm((prev) => ({ ...prev, category: event.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                      >
                        {(TRANSACTION_CATEGORIES[txForm.transaction_type] || ["Other"]).map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={txForm.amount}
                      onChange={(event) =>
                        setTxForm((prev) => ({ ...prev, amount: event.target.value }))
                      }
                      placeholder="0.00"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Date</label>
                    <input
                      type="date"
                      required
                      value={txForm.transaction_date}
                      onChange={(event) =>
                        setTxForm((prev) => ({ ...prev, transaction_date: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Payment Method
                    </label>
                    <select
                      value={txForm.payment_method}
                      onChange={(event) =>
                        setTxForm((prev) => ({ ...prev, payment_method: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      {PAYMENT_METHODS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Reference / UTR No.
                    </label>
                    <input
                      type="text"
                      value={txForm.reference_no}
                      onChange={(event) =>
                        setTxForm((prev) => ({ ...prev, reference_no: event.target.value }))
                      }
                      placeholder="Optional UTR / receipt #"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Party / Counterparty
                  </label>
                  <input
                    type="text"
                    value={txForm.party_name}
                    onChange={(event) =>
                      setTxForm((prev) => ({ ...prev, party_name: event.target.value }))
                    }
                    placeholder="Driver, vendor, bank, or rider name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Notes</label>
                  <textarea
                    rows={2}
                    value={txForm.notes}
                    onChange={(event) =>
                      setTxForm((prev) => ({ ...prev, notes: event.target.value }))
                    }
                    placeholder="Optional notes..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setTxModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : `Save ${txForm.transaction_type}`}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Add / Edit Fund Account Modal */}
      {accountModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-800">
                  {editingAccountId ? "Edit Fund Account" : "Add Fund Account"}
                </h2>
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  aria-label="Close account modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleAccountSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Account Name
                  </label>
                  <input
                    type="text"
                    required
                    value={accountForm.account_name}
                    onChange={(event) =>
                      setAccountForm((prev) => ({ ...prev, account_name: event.target.value }))
                    }
                    placeholder="e.g. Axis Fleet Reserve"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Type</label>
                    <select
                      value={accountForm.account_type}
                      onChange={(event) =>
                        setAccountForm((prev) => ({ ...prev, account_type: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      {ACCOUNT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Status</label>
                    <select
                      value={accountForm.status}
                      onChange={(event) =>
                        setAccountForm((prev) => ({ ...prev, status: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Bank / Provider
                    </label>
                    <input
                      type="text"
                      value={accountForm.bank_name}
                      onChange={(event) =>
                        setAccountForm((prev) => ({ ...prev, bank_name: event.target.value }))
                      }
                      placeholder="HDFC / Razorpay"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Account / Ref No.
                    </label>
                    <input
                      type="text"
                      value={accountForm.account_number}
                      onChange={(event) =>
                        setAccountForm((prev) => ({ ...prev, account_number: event.target.value }))
                      }
                      placeholder="XXXX-1234"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                {!editingAccountId && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Opening Balance (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={accountForm.opening_balance}
                      onChange={(event) =>
                        setAccountForm((prev) => ({ ...prev, opening_balance: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Notes</label>
                  <textarea
                    rows={2}
                    value={accountForm.notes}
                    onChange={(event) =>
                      setAccountForm((prev) => ({ ...prev, notes: event.target.value }))
                    }
                    placeholder="Optional notes on account usage..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setAccountModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : editingAccountId ? "Update Account" : "Create Account"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default FundManagement;
