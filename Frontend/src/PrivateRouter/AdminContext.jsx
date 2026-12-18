import React, { createContext, useState, useCallback, useContext, useEffect, useRef } from "react";
import api from "../api";

export const AdminContext = createContext();

function shouldAutoOpenPrompt(data) {
    const daysRemaining = data?.subscription?.days_remaining;
    const expiringWithin4Days =
        !data?.subscription?.is_lifetime &&
        daysRemaining !== null &&
        daysRemaining !== undefined &&
        daysRemaining >= 0 &&
        daysRemaining <= 4;
    const isTrial = Boolean(
        data?.isTrialPlan ||
        String(data?.subscription?.plan_type || "").toLowerCase() === "trial",
    );
    return Boolean(
        data?.hasAgency &&
        (data?.shouldPromptRenewal || data?.requiresRenewal || data?.isExpiringSoon || expiringWithin4Days || isTrial),
    );
}

export const AdminProvider = ({ children }) => {
    // Cache states
    const [dashboardData, setDashboardCached] = useState(null);
    const [ordersCache, setOrdersCache] = useState({}); // { status: data }
    const [productsCache, setProductsCached] = useState({}); // { 'page-limit-search-status': data }
    const [stockCache, setStockCached] = useState({}); // { 'page-limit-search': data }
    const [videosCache, setVideosCache] = useState(null);
    const [reviewsCache, setReviewsCache] = useState({}); // { status-rating-search: data }
    const [reportsCache, setReportsCache] = useState(null);

    // Global loading states (optional, but good for first load)
    const [isInitialDashboardLoaded, setInitialDashboardLoaded] = useState(false);

    // ─── Agency Subscription State ───────────────────────────────
    const [subscriptionStatus, setSubscriptionStatus] = useState(null);
    const [subscriptionLoading, setSubscriptionLoading] = useState(true);
    const [renewalModalOpen, setRenewalModalOpen] = useState(false);
    const hasSkippedPromptRef = useRef(false);

    const fetchSubscriptionStatus = useCallback(async () => {
        const res = await api.get("/admin/subscription/status");
        return res.data || null;
    }, []);

    const refreshSubscriptionStatus = useCallback(async () => {
        setSubscriptionLoading(true);
        try {
            const data = await fetchSubscriptionStatus();
            setSubscriptionStatus(data);
            if (shouldAutoOpenPrompt(data) && !hasSkippedPromptRef.current) {
                setRenewalModalOpen(true);
            }
            return data;
        } catch (err) {
            console.error("Subscription status error:", err);
            return null;
        } finally {
            setSubscriptionLoading(false);
        }
    }, [fetchSubscriptionStatus]);

    useEffect(() => {
        let active = true;
        fetchSubscriptionStatus()
            .then((data) => {
                if (!active) return;
                setSubscriptionStatus(data);
                if (shouldAutoOpenPrompt(data) && !hasSkippedPromptRef.current) {
                    setRenewalModalOpen(true);
                }
            })
            .catch((err) => {
                console.error("Subscription status error:", err);
            })
            .finally(() => {
                if (active) setSubscriptionLoading(false);
            });
        return () => {
            active = false;
        };
    }, [fetchSubscriptionStatus]);

    const skipRenewalPrompt = useCallback(() => {
        hasSkippedPromptRef.current = true;
        setRenewalModalOpen(false);
    }, []);

    // ─── Dashboard ────────────────────────────────────────────────
    const getDashboardData = useCallback(async (forceRefresh = false) => {
        if (!forceRefresh && dashboardData) return dashboardData;
        try {
            const res = await api.get("/dashboard");
            setDashboardCached(res.data);
            setInitialDashboardLoaded(true);
            return res.data;
        } catch (err) {
            console.error("Dashboard cache error:", err);
            throw err;
        }
    }, [dashboardData]);

    // ─── Orders ──────────────────────────────────────────────────
    const getOrdersData = useCallback(async (status = "All", forceRefresh = false) => {
        if (!forceRefresh && ordersCache[status]) return ordersCache[status];
        try {
            const res = await api.get(`/orders?status=${status}`);
            setOrdersCache(prev => ({ ...prev, [status]: res.data || [] }));
            return res.data || [];
        } catch (err) {
            console.error("Orders cache error:", err);
            throw err;
        }
    }, [ordersCache]);

    // ─── Products ────────────────────────────────────────────────
    const getProductsData = useCallback(async (params, forceRefresh = false) => {
        const cacheKey = JSON.stringify(params);
        if (!forceRefresh && productsCache[cacheKey]) return productsCache[cacheKey];
        try {
            const res = await api.get("/products", { params });
            setProductsCached(prev => ({ ...prev, [cacheKey]: res.data }));
            return res.data;
        } catch (err) {
            console.error("Products cache error:", err);
            throw err;
        }
    }, [productsCache]);

    const invalidateCache = useCallback((key) => {
        if (key === 'orders') setOrdersCache({});
        if (key === 'dashboard') setDashboardCached(null);
        if (key === 'products') setProductsCached({});
        if (key === 'videos') setVideosCache(null);
        if (key === 'reviews') setReviewsCache({});
        if (key === 'reports') setReportsCache(null);
        if (key === 'all') {
            setDashboardCached(null);
            setOrdersCache({});
            setProductsCached({});
            setStockCached({});
            setVideosCache(null);
            setReviewsCache({});
            setReportsCache(null);
        }
    }, []);

    const applySubscriptionStatus = useCallback((nextStatus) => {
        hasSkippedPromptRef.current = false;
        if (nextStatus) {
            setSubscriptionStatus(nextStatus);
            if (!nextStatus.requiresRenewal && !nextStatus.isExpiringSoon) {
                setRenewalModalOpen(false);
            }
        } else {
            refreshSubscriptionStatus();
        }
        invalidateCache("all");
    }, [invalidateCache, refreshSubscriptionStatus]);

    return (
        <AdminContext.Provider value={{
            dashboardData,
            ordersCache,
            productsCache,
            stockCache,
            videosCache,
            reviewsCache,
            reportsCache,
            isInitialDashboardLoaded,
            subscriptionStatus,
            subscriptionLoading,
            renewalModalOpen,
            setRenewalModalOpen,
            skipRenewalPrompt,
            refreshSubscriptionStatus,
            applySubscriptionStatus,
            getDashboardData,
            getOrdersData,
            getProductsData,
            invalidateCache,
            setDashboardCached,
            setOrdersCache,
            setProductsCached,
            setStockCached,
            setVideosCache,
            setReviewsCache,
            setReportsCache
        }}>
            {children}
        </AdminContext.Provider>
    );
};

export const useAdmin = () => useContext(AdminContext);
