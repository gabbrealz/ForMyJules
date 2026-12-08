import { RouterProvider } from "react-router-dom"
import { router } from "#routes/AppRoutes"
import { AuthProvider } from "#features/auth"
import { ThemeProvider } from "#components/theme-provider"

export default function Layout() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
    </AuthProvider>
  )
}
