"use client";

import React from 'react'
import SideNav from '../_components/SideNav'
import NavBar from '../_components/NavBar'
import { Button } from '@/components/ui/button'
import { Menu } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { NotificationProvider } from '../_components/NotificationContext'
import { ErrorBoundary } from '../_components/ErrorBoundary'
import ProtectedRoute from '../_components/ProtectedRoute'
import { NavigationGuardProvider } from '../_components/NavigationGuard'

const MainLayout = ({children} : {children: React.ReactNode}) => {
  const pathname = usePathname()
  const contentRef = useRef<HTMLDivElement>(null)
  // The shared layout persists between routes, including its inner scroll container.
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    setSidebarOpen(false)
  }, [pathname])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <NotificationProvider>
      <NavigationGuardProvider>
      <div className="flex h-dvh min-h-0 w-full">
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`
          fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] bg-cyan-900
          transform transition-[width,transform] duration-300 ease-in-out
          lg:relative lg:translate-x-0
          shrink-0 overflow-hidden
          ${sidebarCollapsed ? 'lg:w-18' : 'lg:w-60 lg:max-w-none'}
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `} aria-label="Application sidebar">
          <SideNav collapsed={sidebarCollapsed}/>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <NavBar
            menuButton={
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarOpen(true)}
                  className="text-cyan-950 hover:bg-cyan-100 lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-6 w-6" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
                  className="hidden text-cyan-950 hover:bg-cyan-100 lg:inline-flex"
                  aria-label={sidebarCollapsed ? "Expand navigation menu" : "Collapse navigation menu"}
                  aria-expanded={!sidebarCollapsed}
                >
                  <Menu className="h-6 w-6" />
                </Button>
              </>
            }
          />
          <div ref={contentRef} className="min-h-0 min-w-0 flex-1 overflow-auto" id="page-scroll-container">
          <div className="app-page min-w-0 max-w-full">
          <ErrorBoundary>
            <ProtectedRoute>
              {children}
            </ProtectedRoute>
          </ErrorBoundary>
          </div>
          </div>
        </div>
      </div>
      </NavigationGuardProvider>
    </NotificationProvider>
  )
}

export default MainLayout