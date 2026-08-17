import { useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Navbar from "@/components/Navbar";
import Concierge from "@/components/Concierge";
import Home from "@/pages/Home";
import SearchResults from "@/pages/SearchResults";
import ListingDetail from "@/pages/ListingDetail";
import HostListing from "@/pages/HostListing";
import Dashboard from "@/pages/Dashboard";
import BookingLookup from "@/pages/BookingLookup";
import Blog from "@/pages/Blog";
import BlogPost from "@/pages/BlogPost";
import Refer from "@/pages/Refer";
import PaymentSuccess from "@/pages/PaymentSuccess";
import PaymentCancel from "@/pages/PaymentCancel";
import Footer from "@/components/Footer";

function App() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) localStorage.setItem("bnd_ref", ref);
  }, []);
  return (
    <div className="App">
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<SearchResults />} />
          <Route path="/stays/:id" element={<ListingDetail />} />
          <Route path="/host" element={<HostListing />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/lookup" element={<BookingLookup />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/refer" element={<Refer />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/payment/cancel" element={<PaymentCancel />} />
        </Routes>
        <Footer />
        <Concierge />
        <Toaster position="top-center" richColors />
      </BrowserRouter>
    </div>
  );
}

export default App;
