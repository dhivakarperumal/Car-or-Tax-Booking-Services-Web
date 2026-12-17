import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "./PrivateRouter/AuthContext.jsx";
import { StoreProvider } from "./PrivateRouter/StoreContext.jsx";
import PrivateRoute from "./PrivateRouter/PrivateRouter.jsx";
import { AdminProvider } from "./PrivateRouter/AdminContext.jsx";
import { Toaster } from "react-hot-toast";
import Loader from "./Components/CommenComponents/Loader.jsx";

// Lazy Load Main Components
const Home = React.lazy(() => import("./Components/Home/Home.jsx"));
const BookingPage = React.lazy(() => import("./Components/Booking/BookingPage.jsx"));
const MyBookingsPage = React.lazy(() => import("./Components/Booking/MyBookingsPage.jsx"));
const VehiclesDetails = React.lazy(() => import("./Components/Vehicles/VehiclesDetails.jsx"));
const CarsAndRides = React.lazy(() => import("./Components/Vehicles/CarsAndRides.jsx"));
const RentalOffers = React.lazy(() => import("./Components/Vehicles/RentalOffers.jsx"));
const DriversPage = React.lazy(() => import("./Components/Drivers/DriversPage.jsx"));
const CustomerReviews = React.lazy(() => import("./Components/Reviews/CustomerReviews.jsx"));
const ContactUs = React.lazy(() => import("./Components/Contact/ContactUs.jsx"));
const AboutUs = React.lazy(() => import("./Components/About/AboutUs.jsx"));
const AccountPage = React.lazy(() => import("./Components/Account/AccountPage.jsx"));
const TermsAndConditions = React.lazy(() => import("./Components/CommenComponents/TermsAndCondition.jsx"));

const Login = React.lazy(() => import("./Components/Auth/Login.jsx"));
const Register = React.lazy(() => import("./Components/Auth/Register.jsx"));

// Lazy Load Admin Components
const AdminPanel = React.lazy(() => import("./Admin/AdminPanel.jsx"));
const Dashboard = React.lazy(() => import("./Admin/Dashboard.jsx"));
const AddVehicle = React.lazy(() => import("./Admin/Products/AddVehicle.jsx"));
const AllVehicles = React.lazy(() => import("./Admin/Products/AllVehicles.jsx"));
const AdminVehicleDetails = React.lazy(() => import("./Admin/Products/VehicleDetails.jsx"));
const Category = React.lazy(() => import("./Admin/Categories/Category.jsx"));
const Orders = React.lazy(() => import("./Admin/Orders/Orders.jsx"));
const OrderDetail = React.lazy(() => import("./Admin/Orders/OrderDetail.jsx"));
const Billing = React.lazy(() => import("./Admin/Billings/Billing.jsx"));
const BannerManagement = React.lazy(() => import("./Admin/Banners/BannerManagement.jsx"));
const VideoManagement = React.lazy(() => import("./Admin/Banners/VideoManagement.jsx"));
const Reviews = React.lazy(() => import("./Admin/Reviews/Reviews.jsx"));
const DriversAdmin = React.lazy(() => import("./Admin/Drivers/DriversAdmin.jsx"));
const DriverDetails = React.lazy(() => import("./Admin/Drivers/DriverDetails.jsx"));
const AddDriver = React.lazy(() => import("./Admin/Drivers/AddDriver.jsx"));
const DriverAssigned = React.lazy(() => import("./Admin/Drivers/DriverAssigned.jsx"));
const Expenses = React.lazy(() => import("./Admin/Expenses/Expenses.jsx"));
const FundManagement = React.lazy(() => import("./Admin/Funds/FundManagement.jsx"));
const Reports = React.lazy(() => import("./Admin/Reports/Reports.jsx"));
const Profile = React.lazy(() => import("./Admin/Settings/Profile.jsx"));
const Settings = React.lazy(() => import("./Admin/Settings/Settings.jsx"));
const CodeSettings = React.lazy(() => import("./Admin/Settings/CodeSettings.jsx"));
const ReceiptSettings = React.lazy(() => import("./Admin/Settings/ReceiptSettings.jsx"));
const GstSettings = React.lazy(() => import("./Admin/Settings/GstSettings.jsx"));
const Coupons = React.lazy(() => import("./Admin/Settings/Coupons.jsx"));
const TagOffers = React.lazy(() => import("./Admin/Settings/TagOffers.jsx"));
const Users = React.lazy(() => import("./Admin/Customers/Users.jsx"));

// Lazy Load Super Admin Components
const SuperAdminPanel = React.lazy(() => import("./SuperAdmin/SuperAdminPanel.jsx"));
const SuperDashboard = React.lazy(() => import("./SuperAdmin/SuperDashboard.jsx"));
const AllSubscriptionPlan = React.lazy(() => import("./SuperAdmin/SubscriptionPlans/AllSubscriptionPlan.jsx"));
const AllGoldsShop = React.lazy(() => import("./SuperAdmin/GoldShopmanegement/AllGoldsShop.jsx"));
const GoldShopDetails = React.lazy(() => import("./SuperAdmin/GoldShopmanegement/GoldShopDetails.jsx"));
const SuperPayments = React.lazy(() => import("./SuperAdmin/Paymentmanegement/Payment.jsx"));
const TrialPayments = React.lazy(() => import("./SuperAdmin/Paymentmanegement/TrailPayment.jsx"));
const ExpiredPayments = React.lazy(() => import("./SuperAdmin/Paymentmanegement/Expriedpayment.jsx"));
const TodayExpiredPayments = React.lazy(() => import("./SuperAdmin/Paymentmanegement/TodayExperied.jsx"));
const SuperRevenueReports = React.lazy(() => import("./SuperAdmin/SuperReport/RevenueReports.jsx"));
const SuperUsersManagement = React.lazy(() => import("./SuperAdmin/Usermanagements/UsersManagements.jsx"));
const SuperUserDetails = React.lazy(() => import("./SuperAdmin/Usermanagements/Usermanagementdetails.jsx"));
const SuperProfile = React.lazy(() => import("./SuperAdmin/SuperSettings/SuperProfile.jsx"));

const ErrorPage = React.lazy(() => import("./Admin/Pages/ErrorPage.jsx"));

const router = createHashRouter([
  {
    path: "/",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/booking", element: <BookingPage /> },
      { path: "/my-bookings", element: <MyBookingsPage /> },
      { path: "/ordersmain", element: <MyBookingsPage /> },
      { path: "/account", element: <AccountPage /> },
      { path: "/vehicles/:id", element: <VehiclesDetails /> },
      { path: "/shop", element: <CarsAndRides /> },
      { path: "/cars", element: <CarsAndRides /> },
      { path: "/vehicles", element: <CarsAndRides /> },
      { path: "/category", element: <CarsAndRides /> },
      { path: "/category/:category", element: <CarsAndRides /> },
      { path: "/category/*", element: <CarsAndRides /> },
      { path: "/rental-offers", element: <RentalOffers /> },
      { path: "/drivers", element: <DriversPage /> },
      { path: "/offers", element: <RentalOffers /> },
      { path: "/combo", element: <RentalOffers /> },
      { path: "/reviews", element: <CustomerReviews fullPage /> },
      { path: "/about", element: <AboutUs /> },
      { path: "/aboutus", element: <AboutUs /> },
      { path: "/contactus", element: <ContactUs /> },
      { path: "/contact", element: <ContactUs /> },
      { path: "/terms", element: <TermsAndConditions /> },

    ],
  },
  { path: "/login", element: <Login /> },
  { path: "/register", element: <Register /> },
  {
    path: "/admin",
    element: (
      <PrivateRoute allowedRoles={["admin"]}>
        <AdminProvider>
          <AdminPanel />
        </AdminProvider>
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "orders/new", element: <Orders key="new" statusFilter="New" /> },
      { path: "orders/all", element: <Orders key="all" statusFilter="All" /> },
      { path: "orders/delivery", element: <Orders key="delivery" statusFilter="Delivery" /> },
      { path: "orders/cancelled", element: <Orders key="cancelled" statusFilter="Cancelled" /> },
      { path: "orders/billing", element: <Billing /> },
      { path: "orders/:id", element: <OrderDetail /> },
      { path: "products/all", element: <AllVehicles /> },
      { path: "products/view/:id", element: <AdminVehicleDetails /> },
      { path: "products/add/:id?", element: <AddVehicle /> },
      { path: "products/category", element: <Category /> },
      { path: "banners", element: <BannerManagement /> },
      { path: "videos", element: <VideoManagement /> },
      { path: "reviews", element: <Reviews /> },
      { path: "drivers", element: <DriversAdmin /> },
      { path: "drivers/view/:id", element: <DriverDetails /> },
      { path: "drivers/assigned", element: <DriverAssigned /> },
      { path: "drivers/add/:id?", element: <AddDriver /> },
      { path: "expenses", element: <Expenses /> },
      { path: "funds", element: <FundManagement /> },
      { path: "reports", element: <Reports /> },
      { path: "settings", element: <Settings /> },
      { path: "settings/receipt", element: <ReceiptSettings /> },
      { path: "settings/gst", element: <GstSettings /> },
      { path: "settings/codes", element: <CodeSettings /> },
      { path: "settings/code-generation", element: <CodeSettings /> },
      { path: "coupons", element: <Coupons /> },
      { path: "tagoffers", element: <TagOffers /> },
      { path: "profile", element: <Profile /> },
      { path: "settings/profile", element: <Profile /> },
      { path: "users/all", element: <Users key="all" initialTab="All" /> },
      { path: "users/new", element: <Users key="new" initialTab="Active" /> },
    ],
  },
  {
    path: "/superadmin",
    element: (
      <PrivateRoute allowedRoles={["superadmin"]}>
        <SuperAdminPanel />
      </PrivateRoute>
    ),
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <SuperDashboard /> },
      { path: "subscription-plans", element: <AllSubscriptionPlan /> },
      { path: "agencies", element: <AllGoldsShop /> },
      { path: "agencies/:id", element: <GoldShopDetails /> },
      { path: "goldshop", element: <AllGoldsShop /> },
      { path: "goldshop/:id", element: <GoldShopDetails /> },
      { path: "payments", element: <SuperPayments /> },
      { path: "payments/trial-agencies", element: <TrialPayments /> },
      { path: "payments/trial-shops", element: <TrialPayments /> },
      { path: "payments/expired-agencies", element: <ExpiredPayments /> },
      { path: "payments/expired-shops", element: <ExpiredPayments /> },
      { path: "payments/today-expired", element: <TodayExpiredPayments /> },
      { path: "revenue-reports", element: <SuperRevenueReports /> },
      { path: "users", element: <SuperUsersManagement /> },
      { path: "users/:id", element: <SuperUserDetails /> },
      { path: "profile", element: <SuperProfile /> },
      { path: "code-settings", element: <CodeSettings backTo="/superadmin/profile?tab=security" scope="superadmin" /> },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
    <AuthProvider>
      <StoreProvider>
        <Toaster position="top-left" reverseOrder={false} />
        <React.Suspense fallback={<Loader />}>
          <RouterProvider router={router} />
        </React.Suspense>
      </StoreProvider>
    </AuthProvider>
  </GoogleOAuthProvider>
);
