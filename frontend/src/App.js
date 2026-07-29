import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LandingPage from "@/pages/LandingPage";
import StaysPage from "@/pages/StaysPage";
import PropertyDetailPage from "@/pages/PropertyDetailPage";
import TravelPage from "@/pages/TravelPage";
import ConciergePage from "@/pages/ConciergePage";
import { LoginPage, RegisterPage } from "@/pages/AuthPages";
import BookingSuccessPage from "@/pages/BookingSuccessPage";
import MyBookingsPage from "@/pages/MyBookingsPage";
import AdminPage from "@/pages/AdminPage";
import { useEffect } from "react";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Shell() {
  return (
    <>
      <ScrollToTop />
      <Header />
      <main className="min-h-[60vh]">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/stays" element={<StaysPage />} />
          <Route path="/property/:id" element={<PropertyDetailPage />} />
          <Route path="/travel" element={<TravelPage />} />
          <Route path="/concierge" element={<ConciergePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/booking/success" element={<BookingSuccessPage />} />
          <Route path="/bookings" element={<MyBookingsPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Shell />
          <Toaster position="bottom-right" richColors />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}
