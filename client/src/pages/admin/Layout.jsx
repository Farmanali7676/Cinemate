import { useCallback, useEffect, useState } from "react"
import { Outlet } from "react-router-dom"
import { useAuth, useClerk, useUser } from "@clerk/react"
import Loading from "../../components/Loading"
import AdminNavbar from "../../components/admin/AdminNavbar"
import AdminSidebar from "../../components/admin/AdminSidebar"
import { apiRequest } from "../../lib/api"

const Layout = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const { openSignIn } = useClerk()
  const { isLoaded: isUserLoaded, user } = useUser()
  const [authState, setAuthState] = useState({ loading: true, allowed: false, message: "" })

  const getFreshToken = useCallback(async () => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const token = await getToken({ skipCache: attempt > 0 })
      if (token) return token
      await new Promise((resolve) => setTimeout(resolve, 300))
    }

    throw new Error("Your login session is still loading. Please retry in a moment.")
  }, [getToken])

  const verifyAdminWithRetry = useCallback(async () => {
    let lastError

    for (let attempt = 0; attempt < 10; attempt += 1) {
      try {
        const token = await getFreshToken()
        await apiRequest("/api/admin/dashboard", { token })
        return
      } catch (error) {
        lastError = error

        if (error.message !== "Authentication required") {
          throw error
        }

        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }

    throw lastError
  }, [getFreshToken])

  const verifyAdmin = useCallback(async () => {
    if (!isLoaded || !isUserLoaded) return

    if (!isSignedIn) {
      setAuthState({
        loading: false,
        allowed: false,
        message: "Sign in with farmanbepari678@gmail.com to open the admin dashboard.",
      })
      return
    }

    try {
      setAuthState((prev) => ({ ...prev, loading: true }))
      await verifyAdminWithRetry()
      setAuthState({ loading: false, allowed: true, message: "" })
    } catch (error) {
      const email = user?.primaryEmailAddress?.emailAddress
      setAuthState({
        loading: false,
        allowed: false,
        message:
          error.message === "Authentication required"
            ? "Your Clerk session is still connecting to the API. Please retry admin access."
            : email
              ? `${email} is signed in, but this account is not authorized as an admin.`
              : error.message || "You are not authorized to access admin.",
      })
    }
  }, [isLoaded, isSignedIn, isUserLoaded, user, verifyAdminWithRetry])

  useEffect(() => {
    verifyAdmin()
  }, [verifyAdmin])

  if (authState.loading) {
    return <Loading />
  }

  if (!authState.allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-semibold">Admin access required</h1>
          <p className="mt-3 text-gray-400">{authState.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!isSignedIn && (
              <button
                onClick={() => openSignIn()}
                className="px-6 py-2 bg-primary rounded-full font-medium hover:bg-primary-dull transition"
              >
                Sign in
              </button>
            )}
            {isSignedIn && (
              <button
                onClick={verifyAdmin}
                className="px-6 py-2 bg-primary rounded-full font-medium hover:bg-primary-dull transition"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return(
    <>
      <AdminNavbar />
      <div className="flex" >
        <AdminSidebar />
        <div className="flex-1 px-4 py-10 md:px-10 
        h-[calc(100vh-64px)] overflow-y-auto" >
          <Outlet />
        </div>
      </div>
    </>
  )
}

export default Layout
