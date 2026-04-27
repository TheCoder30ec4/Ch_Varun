import { Suspense, lazy } from 'react'
const LiquidGradient = lazy(() => import('./components/ui/flow-gradient-hero-section'))
import SiteLayout from './components/ui/demo'
import HomePage from './pages/HomePage'
import ChatPage from './pages/ChatPage'
import AboutPage from './pages/AboutPage'
import BlogsPage from './pages/BlogsPage'
import WorksPage from './pages/WorksPage'
import ContactPage from './pages/ContactPage'

function App() {
  return (
    <>
      {/* Persistent animated gradient background — lazy-loaded to reduce initial bundle */}
      <Suspense fallback={null}>
        <LiquidGradient asBackground />
      </Suspense>

      {/* All page content sits on top of the gradient */}
      <div className="app-content-over-gradient">
        <SiteLayout>
          <section className="page-panel" data-page-id="home">
            <HomePage />
          </section>
          <section className="page-panel" data-page-id="chat">
            <ChatPage />
          </section>
          <section className="page-panel" data-page-id="about">
            <AboutPage />
          </section>
          <section className="page-panel" data-page-id="blogs">
            <BlogsPage />
          </section>
          <section className="page-panel" data-page-id="works">
            <WorksPage />
          </section>
          <section className="page-panel" data-page-id="contact">
            <ContactPage />
          </section>
        </SiteLayout>
      </div>
    </>
  )
}

export default App
