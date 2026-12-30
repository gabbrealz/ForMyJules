import { useLocation, useNavigate } from "react-router-dom"

import { usePageTitle } from "#hooks/use-page-title"
import { Backdrop } from "#components/backdrop"
import { Button } from "#components/ui/button"

export default function NotFound() {
  usePageTitle("Page not found")

  const navigate = useNavigate()
  const { pathname, key } = useLocation()
  // "default" means this is the first page of the visit, so there's nothing to go back to.
  const canGoBack = key !== "default"

  return (
    <Backdrop>
      <main className="relative flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-10 text-center text-cream">
        <div className="w-full max-w-72 -rotate-3 rounded-lg bg-milk p-2.5 text-brown shadow-2xl motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in motion-safe:zoom-in-95">
          <p className="rounded-sm bg-peach-200 py-6 font-heading text-8xl leading-none font-extrabold tracking-tight">
            404
          </p>
        </div>

        <div className="max-w-md">
          <h1 className="font-heading text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
            This page wandered off
          </h1>
          <p className="mt-3 text-pretty text-cream/85">
            There's nothing at{" "}
            <span className="font-medium break-all text-cream">{pathname}</span>. Check the
            address, or head back home.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Button
            size="lg"
            hasRipple={true}
            className="h-12 rounded-full bg-vanilla px-7 text-base font-semibold text-brown hover:bg-apricot"
            onClick={() => navigate("/")}
          >
            Go home
          </Button>
          {canGoBack && (
            <Button
              size="lg"
              variant="ghost"
              className="h-12 rounded-full px-7 text-base text-cream hover:bg-cream/15 hover:text-cream"
              onClick={() => navigate(-1)}
            >
              Go back
            </Button>
          )}
        </div>
      </main>
    </Backdrop>
  )
}
