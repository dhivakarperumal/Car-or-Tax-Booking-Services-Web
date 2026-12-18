import { useState, useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import SubscriptionRenewalModal from "./SubscriptionRenewalModal";
import { useAdmin } from "../PrivateRouter/AdminContext";
import { useAuth } from "../PrivateRouter/AuthContext";

const AdminLayout = () => {
    const navigate = useNavigate();
    const { logout } = useAuth();
    const {
        subscriptionStatus,
        subscriptionLoading,
        renewalModalOpen,
        setRenewalModalOpen,
        refreshSubscriptionStatus,
        applySubscriptionStatus,
    } = useAdmin();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isLargeScreen, setIsLargeScreen] = useState(
        window.innerWidth >= 1024
    );

    useEffect(() => {
        const handleResize = () => {
            const isLg = window.innerWidth >= 1024;
            setIsLargeScreen(isLg);
            if (isLg) setSidebarOpen(false);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    return (
        <div className="admin-root flex min-h-screen bg-gray-50 text-slate-900">

            {/* Sidebar */}
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            />

            {/* Main Content */}
            <div
                className={`
          flex flex-col flex-1 min-w-0 min-h-screen
          transition-all duration-300 ease-in-out
          ${isLargeScreen ? (sidebarCollapsed ? "lg:ml-20" : "lg:ml-80") : ""}
        `}
            >
                {/* Header */}
                <Header onMenuClick={() => setSidebarOpen(true)} />

                {/* Page Content */}
                <main className="flex-1 p-4 sm:p-5 lg:p-6 overflow-y-auto">
                    <div className="glass-container">
                        <Outlet />
                    </div>
                </main>

                {/* Footer */}
                <footer className="glass-footer mt-10 border-t border-slate-200 bg-white/80 px-4 py-4 text-center text-xs font-medium text-slate-500">
                    © {new Date().getFullYear()} Car &amp; Taxi Booking. All rights reserved.
                </footer>

            </div>

            <SubscriptionRenewalModal
                isOpen={renewalModalOpen || Boolean(subscriptionStatus?.hasAgency && subscriptionStatus?.requiresRenewal)}
                subscriptionInfo={subscriptionStatus}
                loading={subscriptionLoading && !subscriptionStatus}
                onClose={() => setRenewalModalOpen(false)}
                onSuccess={applySubscriptionStatus}
                onRetryStatus={refreshSubscriptionStatus}
                onLogout={() => {
                    logout();
                    navigate("/login", { replace: true });
                }}
            />
        </div>
    );
};

export default AdminLayout;
