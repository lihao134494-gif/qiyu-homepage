import { useEffect } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { ThemeProvider } from "@/context/ThemeContext";
import { LightboxProvider } from "@/components/Lightbox";
import { SiteLayout } from "@/components/SiteLayout";
import { HomePage } from "@/pages/HomePage";
import { GalleryPage } from "@/pages/GalleryPage";
import { WorkDetailPage } from "@/pages/WorkDetailPage";
import { ManagePage } from "@/pages/ManagePage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<HomePage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/works/:slug" element={<WorkDetailPage />} />
        <Route path="/manage" element={<ManagePage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </AnimatePresence>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LightboxProvider>
        <HashRouter>
          <ScrollToTop />
          <SiteLayout>
            <AnimatedRoutes />
          </SiteLayout>
        </HashRouter>
      </LightboxProvider>
    </ThemeProvider>
  );
}
