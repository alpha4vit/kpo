import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { ThemeProvider } from './contexts/ThemeContext.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import ClientPage from './pages/ClientPage.jsx'
import OperatorPage from './pages/OperatorPage.jsx'
import DispatcherPage from './pages/DispatcherPage.jsx'
import DisplayBoardPage from './pages/DisplayBoardPage.jsx'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="app-backdrop" aria-hidden="true" />
          <ScrollToTop />
          <main className="min-h-screen">
            <Routes>
              <Route path="/" element={<ClientPage />} />
              <Route path="/client" element={<ClientPage />} />
              <Route path="/display" element={<DisplayBoardPage />} />
              <Route
                path="/operator"
                element={
                  <ProtectedRoute role="operator">
                    <OperatorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <DispatcherPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/dispatcher" element={<Navigate to="/admin" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
